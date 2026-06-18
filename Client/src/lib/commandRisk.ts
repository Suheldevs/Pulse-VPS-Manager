import type { CommandRisk } from '../types/contract';

/**
 * Mirror of the server's classifier (Server/src/utils/commandRisk.ts) for instant
 * UX — button colours, terminal warnings. The server's verdict is authoritative.
 */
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
  // Targeted (avoid flagging benign lines that merely contain the word "delete")
  /\bdelete\s+(from|database|table)\b/i,
  /\bterminate-instances?\b/,
];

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
  /\bnginx\s+-s\s+(reload|stop)\b/,
  /\btee\b/,
  />/,
];

export function classifyCommand(command: string): CommandRisk {
  const c = command.trim();
  if (DANGER.some((re) => re.test(c))) return 'danger';
  if (CAUTION.some((re) => re.test(c))) return 'caution';
  return 'safe';
}

export const isDangerous = (cmd: string): boolean => classifyCommand(cmd) === 'danger';

/** Tailwind-ish colors per risk for buttons. */
export const RISK_COLORS: Record<CommandRisk, { bg: string; border: string; label: string }> = {
  safe: { bg: '#16a34a', border: '#16a34a', label: 'Safe' },
  caution: { bg: '#d97706', border: '#d97706', label: 'Caution' },
  danger: { bg: '#dc2626', border: '#dc2626', label: 'Dangerous' },
};
