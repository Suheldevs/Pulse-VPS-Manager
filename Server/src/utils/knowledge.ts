/**
 * Gathers config + log file bodies for the RAG knowledge base. Each file is
 * emitted as a "##FILE:<path>##" section followed by its content.
 */
export const KNOWLEDGE_COMMAND = [
  'for f in /etc/nginx/nginx.conf /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf; do [ -f "$f" ] && { echo "##FILE:$f##"; cat "$f"; }; done',
  'find /root /home /var/www /opt /srv -maxdepth 3 \\( -name "docker-compose.y*ml" -o -name ".env" \\) 2>/dev/null | head -30 | while read f; do echo "##FILE:$f##"; cat "$f"; done',
  'echo "##FILE:/var/log/nginx/error.log##"; tail -n 200 /var/log/nginx/error.log 2>/dev/null',
  'echo "##FILE:/var/log/syslog##"; tail -n 200 /var/log/syslog 2>/dev/null',
].join('\n');

export interface KnowledgeFile {
  path: string;
  kind: 'config' | 'log';
  content: string;
}

/** Split the fenced output into per-file documents. */
export function parseKnowledgeFiles(raw: string): KnowledgeFile[] {
  const out: KnowledgeFile[] = [];
  const re = /^##FILE:(.+?)##$/gm;
  const matches = [...raw.matchAll(re)];
  for (let i = 0; i < matches.length; i++) {
    const path = matches[i][1].trim();
    const start = matches[i].index! + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index! : raw.length;
    const content = raw.slice(start, end).trim();
    if (!content) continue;
    out.push({ path, kind: path.startsWith('/var/log') ? 'log' : 'config', content });
  }
  return out;
}

/** Split text into chunks of roughly `size` chars on line boundaries. */
export function chunkText(text: string, size = 1500): string[] {
  const chunks: string[] = [];
  let buf = '';
  for (const line of text.split('\n')) {
    if (buf.length + line.length + 1 > size && buf) {
      chunks.push(buf);
      buf = '';
    }
    buf += (buf ? '\n' : '') + line;
  }
  if (buf.trim()) chunks.push(buf);
  return chunks;
}

/** pgvector literal: [0.1,0.2,...] */
export function toVectorLiteral(v: number[]): string {
  return `[${v.join(',')}]`;
}
