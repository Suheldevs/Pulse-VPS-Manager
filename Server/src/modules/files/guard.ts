import { HttpError } from '../../middleware/errorHandler';

/**
 * Paths that must never be read or written through the file manager.
 * Protects credentials, keys, and auth-critical system files.
 */
const SENSITIVE_PATTERNS: RegExp[] = [
  /(^|\/)\.ssh(\/|$)/i, // ssh dirs / authorized_keys
  /(^|\/)id_rsa(\.|$)|(^|\/)id_ed25519(\.|$)/i, // private keys
  /\.pem$|\.key$|\.p12$|\.pfx$/i, // key/cert files
  /(^|\/)etc\/(shadow|gshadow|sudoers)(\/|$)/i, // auth-critical
  /(^|\/)etc\/ssh\/ssh_host_/i, // host keys
];

/** Writes additionally blocked from clobbering core system directories. */
const WRITE_BLOCKED_PREFIXES = ['/proc', '/sys', '/dev', '/boot'];

export function assertReadable(path: string): void {
  if (SENSITIVE_PATTERNS.some((re) => re.test(path))) {
    throw new HttpError(403, 'Access to this path is blocked');
  }
}

export function assertWritable(path: string): void {
  assertReadable(path);
  if (WRITE_BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    throw new HttpError(403, 'Writing to this path is blocked');
  }
}
