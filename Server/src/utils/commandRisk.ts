import { HttpError } from '../middleware/errorHandler';

/**
 * Authoritative command-risk classification. Used both to colour the UI and as a
 * HARD guard: danger commands require an explicit `confirmed` flag to execute.
 *
 * The client has a mirror of this for instant UX, but the server's verdict wins.
 */
export type CommandRisk = 'safe' | 'caution' | 'danger';

// Destructive / irreversible / service-killing — always confirm.
const DANGER: RegExp[] = [
  /\brm\b/,
  /\bunlink\b/,
  /\bshred\b/,
  /\bdd\b/,
  /\bmkfs\b/,
  /\bwipefs\b/,
  /\bfdisk\b/,
  /\bparted\b/,
  /\b(shutdown|reboot|poweroff|halt)\b/,
  /\binit\s+[06]\b/,
  /\b(kill|killall|pkill)\b/,
  /systemctl\s+(stop|disable|mask|kill)\b/,
  /service\s+\S+\s+stop\b/,
  /\b(drop|truncate)\s+(database|table)\b/i,
  /\b(userdel|groupdel|deluser)\b/,
  /\biptables\s+-F\b/,
  /ufw\s+(disable|reset)\b/,
  /docker\s+(rm|rmi|kill|stop)\b/,
  /docker(-|\s+)compose\s+down\b/,
  /docker\s+system\s+prune\b/,
  /pm2\s+(delete|del|kill|stop)\b/,
  /crontab\s+-r\b/,
  /find\b[\s\S]*-delete\b/,
  /find\b[\s\S]*-exec\s+rm\b/,
  /\bchmod\s+-R\s+0{3,}/,
  />\s*\/dev\/sd/,
];

// State-changing but recoverable — caution (yellow). No hard confirm, but flagged.
const CAUTION: RegExp[] = [
  /systemctl\s+(restart|reload|start|enable)\b/,
  /service\s+\S+\s+(restart|reload|start)\b/,
  /pm2\s+(restart|reload|start|save)\b/,
  /docker\s+(restart|start|run|build)\b/,
  /docker(-|\s+)compose\s+(up|restart|build)\b/,
  /\bapt(-get)?\s+(install|update|upgrade|remove|purge|autoremove)\b/,
  /\b(yum|dnf)\s+(install|remove|update)\b/,
  /\bnpm\s+(install|i|ci|run|uninstall)\b/,
  /\b(mv|chmod|chown|ln)\b/,
  /git\s+(reset|checkout|clean|pull|merge|rebase)\b/,
  /\b(nginx)\s+-s\s+(reload|stop)\b/,
  /\btee\b/,
  />/, // redirection writes to a file
];

// Never executable, even with confirmation — catastrophic / irrecoverable.
const BLOCKLIST: RegExp[] = [
  /\brm\s+-[a-z]*r[a-z]*f?\s+\/(\s|$|\*)/, // rm -rf /  or  rm -rf /*
  /\brm\s+-[a-z]*f[a-z]*r?\s+\/(\s|$|\*)/,
  /\bmkfs\b[\s\S]*\/dev\/(sda|vda|nvme0n1)\b/,
  /\bdd\b[\s\S]*of=\/dev\/(sda|vda|nvme0n1)\b/,
  /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;/, // fork bomb
  /\bDROP\s+DATABASE\b/i,
  />\s*\/dev\/sda\b/,
];

export function isBlocked(command: string): boolean {
  return BLOCKLIST.some((re) => re.test(command.trim()));
}

export function classifyCommand(command: string): CommandRisk {
  const c = command.trim();
  if (DANGER.some((re) => re.test(c))) return 'danger';
  if (CAUTION.some((re) => re.test(c))) return 'caution';
  return 'safe';
}

export function requiresConfirmation(command: string): boolean {
  return classifyCommand(command) === 'danger';
}

/**
 * Central execution guard, shared by every command-running endpoint.
 * - danger commands require `confirmed: true` (HTTP 412 otherwise).
 * - shell metacharacters are allowed only for `trusted` (AI/template) commands;
 *   untrusted/ad-hoc commands stay restricted via `assertSafe`.
 * Returns the trimmed command to execute.
 */
export function guardCommand(
  raw: string,
  opts: { trusted?: boolean; confirmed?: boolean; role?: 'OWNER' | 'MEMBER' },
  assertSafe: (cmd: string) => string
): string {
  const command = raw.trim();
  if (!command) throw new HttpError(400, 'Empty command');

  // Hard blocklist — never runs, regardless of confirmation or role.
  if (isBlocked(command)) {
    throw new HttpError(403, 'This command is blocked for safety and cannot be run');
  }

  const risk = classifyCommand(command);

  // Role policy: members cannot run destructive commands at all.
  if (opts.role === 'MEMBER' && risk === 'danger') {
    throw new HttpError(403, 'Your role is not permitted to run destructive commands');
  }

  if (risk === 'danger' && !opts.confirmed) {
    throw new HttpError(412, 'This command is destructive and requires confirmation');
  }

  // Untrusted commands must be free of injection metacharacters.
  if (!opts.trusted) {
    try {
      return assertSafe(command);
    } catch (err) {
      throw new HttpError(400, err instanceof Error ? err.message : 'Invalid command');
    }
  }
  return command;
}
