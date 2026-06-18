/**
 * Strip secrets before any config/log text is stored in the DB or sent to the
 * embedding API. Best-effort and deliberately aggressive — we'd rather over-redact
 * than persist a credential.
 */
const PATTERNS: { re: RegExp; replace: string }[] = [
  // key=value / key: value where the key looks sensitive
  {
    re: /\b([A-Z0-9_]*(?:PASS(?:WORD)?|SECRET|TOKEN|API[_-]?KEY|PRIVATE[_-]?KEY|ACCESS[_-]?KEY|CLIENT[_-]?SECRET|AUTH|CREDENTIAL)[A-Z0-9_]*)\s*([:=])\s*("[^"]*"|'[^']*'|\S+)/gi,
    replace: '$1$2 [REDACTED]',
  },
  // connection strings with inline credentials (postgres://user:pass@host)
  { re: /(\b[a-z]+:\/\/[^:@\s]+:)[^@\s]+(@)/gi, replace: '$1[REDACTED]$2' },
  // PEM private key blocks
  {
    re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    replace: '[REDACTED PRIVATE KEY]',
  },
  // Authorization: Bearer <token>
  { re: /(Authorization:\s*Bearer\s+)\S+/gi, replace: '$1[REDACTED]' },
];

export function redactSecrets(text: string): string {
  let out = text;
  for (const { re, replace } of PATTERNS) out = out.replace(re, replace);
  return out;
}
