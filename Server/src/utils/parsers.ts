import type { MetricsDTO } from '../types/contract';

/**
 * One-shot metrics command. Outputs four fenced sections we can parse.
 * Designed to work on typical Debian/Ubuntu VPS hosts.
 */
export const METRICS_COMMAND = [
  'echo "##CPU##"',
  // top: grab the idle %, we convert to used below
  "top -bn1 | grep '%Cpu' | head -1",
  'echo "##MEM##"',
  'free -m | grep -i mem',
  'echo "##DISK##"',
  "df -BG --total | grep -i total",
  'echo "##UPTIME##"',
  'uptime -p',
].join(' ; ');

function section(raw: string, name: string): string {
  const re = new RegExp(`##${name}##\\s*([\\s\\S]*?)(?=##|$)`);
  return raw.match(re)?.[1]?.trim() ?? '';
}

export function parseMetrics(raw: string): MetricsDTO {
  // CPU: "...  3.2 id, ..." -> used = 100 - idle
  const cpuLine = section(raw, 'CPU');
  const idleMatch = cpuLine.match(/([\d.]+)\s*id/);
  const idle = idleMatch ? parseFloat(idleMatch[1]) : 100;
  const cpu = Math.max(0, Math.min(100, Number((100 - idle).toFixed(1))));

  // MEM: "Mem:  total used free ..." (in MB)
  const memParts = section(raw, 'MEM').split(/\s+/);
  const ramTotal = Number(memParts[1] ?? 0);
  const ramUsed = Number(memParts[2] ?? 0);

  // DISK: "total  <total>G  <used>G  <avail>G  <use%>  -"
  const diskParts = section(raw, 'DISK').split(/\s+/);
  const diskTotal = parseInt(diskParts[1] ?? '0', 10);
  const diskUsed = parseInt(diskParts[2] ?? '0', 10);

  const uptime = section(raw, 'UPTIME') || 'unknown';

  return { cpu, ramUsed, ramTotal, diskUsed, diskTotal, uptime };
}
