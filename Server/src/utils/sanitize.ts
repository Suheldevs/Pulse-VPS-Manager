/**
 * Reject commands containing shell metacharacters that enable injection.
 * Phase 1 policy: refuse rather than silently strip, so the caller knows.
 * Templates that legitimately need pipes/&& should be marked trusted elsewhere.
 */
const DANGEROUS = /[;&|`$<>(){}\\]|\|\||&&/;

export function isSafeCommand(command: string): boolean {
  return !DANGEROUS.test(command);
}

export function assertSafeCommand(command: string): string {
  const trimmed = command.trim();
  if (!trimmed) throw new Error('Empty command');
  if (!isSafeCommand(trimmed)) {
    throw new Error('Command contains disallowed shell metacharacters');
  }
  return trimmed;
}

/** Escape a value to be embedded inside single quotes in a shell command. */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
