import type { SFTPWrapper, Stats } from 'ssh2';
import { withSftp } from '../../utils/ssh-pool';
import { HttpError } from '../../middleware/errorHandler';
import { recordAudit } from '../../utils/audit';
import { assertReadable, assertWritable } from './guard';
import type { DirListing, FileContent, FileEntryDTO, WriteResult } from '../../types/contract';

const MAX_READ_BYTES = 1_000_000; // 1 MB — refuse to load huge/binary files into the editor

// --- small promise wrappers around the callback-based SFTP API ---
function realpath(sftp: SFTPWrapper, p: string): Promise<string> {
  return new Promise((resolve, reject) =>
    sftp.realpath(p, (err, abs) => (err ? reject(new HttpError(400, err.message)) : resolve(abs)))
  );
}
function readdir(sftp: SFTPWrapper, p: string) {
  return new Promise<{ filename: string; attrs: Stats }[]>((resolve, reject) =>
    sftp.readdir(p, (err, list) =>
      err ? reject(new HttpError(400, err.message)) : resolve(list as never)
    )
  );
}
function stat(sftp: SFTPWrapper, p: string): Promise<Stats | null> {
  return new Promise((resolve, reject) =>
    sftp.stat(p, (err, attrs) => {
      if (err) return (err as NodeJS.ErrnoException).code === 'ENOENT' ? resolve(null) : reject(new HttpError(400, err.message));
      resolve(attrs);
    })
  );
}
function readFile(sftp: SFTPWrapper, p: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    sftp.readFile(p, (err, data) => (err ? reject(new HttpError(400, err.message)) : resolve(data)))
  );
}
function writeFile(sftp: SFTPWrapper, p: string, data: Buffer | string): Promise<void> {
  return new Promise((resolve, reject) =>
    sftp.writeFile(p, data, (err) => (err ? reject(new HttpError(400, err.message)) : resolve()))
  );
}

function entryType(mode: number): FileEntryDTO['type'] {
  const fmt = mode & 0o170000;
  if (fmt === 0o040000) return 'dir';
  if (fmt === 0o100000) return 'file';
  return 'other';
}

export async function listDir(serverId: number, requestedPath: string): Promise<DirListing> {
  return withSftp(serverId, async (sftp) => {
    const abs = await realpath(sftp, requestedPath || '.');
    assertReadable(abs);
    const list = await readdir(sftp, abs);
    const entries: FileEntryDTO[] = list
      .filter((e) => e.filename !== '.' && e.filename !== '..')
      .map((e) => ({
        name: e.filename,
        path: `${abs.replace(/\/$/, '')}/${e.filename}`,
        type: entryType(e.attrs.mode),
        size: e.attrs.size,
        mtime: e.attrs.mtime,
      }))
      .sort((a, b) =>
        a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1
      );
    return { path: abs, entries };
  });
}

export async function readFileContent(serverId: number, requestedPath: string): Promise<FileContent> {
  return withSftp(serverId, async (sftp) => {
    const abs = await realpath(sftp, requestedPath);
    assertReadable(abs);
    const st = await stat(sftp, abs);
    if (!st) throw new HttpError(404, 'File not found');
    if ((st.mode & 0o170000) === 0o040000) throw new HttpError(400, 'Path is a directory');
    if (st.size > MAX_READ_BYTES) {
      throw new HttpError(413, `File too large to open (${st.size} bytes, max ${MAX_READ_BYTES})`);
    }
    const buf = await readFile(sftp, abs);
    return { path: abs, content: buf.toString('utf8'), size: st.size, truncated: false };
  });
}

export async function writeFileContent(
  serverId: number,
  requestedPath: string,
  content: string
): Promise<WriteResult> {
  return withSftp(serverId, async (sftp) => {
    const abs = await realpath(sftp, requestedPath).catch(() => requestedPath); // may not exist yet
    assertWritable(abs);

    // Backup the existing file before overwriting.
    let backedUpTo: string | null = null;
    const existing = await stat(sftp, abs);
    if (existing) {
      if ((existing.mode & 0o170000) === 0o040000) throw new HttpError(400, 'Path is a directory');
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      backedUpTo = `${abs}.${ts}.bak`;
      const prev = await readFile(sftp, abs);
      await writeFile(sftp, backedUpTo, prev);
    }

    await writeFile(sftp, abs, content);
    recordAudit('FILE_WRITE', `server:${serverId}`, backedUpTo ? `${abs} (backup ${backedUpTo})` : abs);
    return { path: abs, backedUpTo, bytesWritten: Buffer.byteLength(content, 'utf8') };
  });
}
