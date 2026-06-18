/**
 * One-shot metrics command. Outputs fenced sections we can parse.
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
  'echo "##LOAD##"',
  // "0.00 0.01 0.05 1/234 5678" -> load1/5/15 + running/total procs
  'cat /proc/loadavg',
  'echo "##SWAP##"',
  'free -m | grep -i swap',
  'echo "##NET##"',
  // cumulative rx/tx bytes per interface; we sum all but loopback
  'cat /proc/net/dev',
].join(' ; ');

/** Richer parsed metrics. Network counters are cumulative; rates are derived elsewhere. */
export interface ParsedMetrics {
  cpu: number; // percent 0-100
  ramUsed: number; // MB
  ramTotal: number; // MB
  diskUsed: number; // GB
  diskTotal: number; // GB
  uptime: string;
  load1: number;
  load5: number;
  load15: number;
  swapUsed: number; // MB
  swapTotal: number; // MB
  processCount: number;
  netRxBytes: number; // cumulative bytes since boot
  netTxBytes: number; // cumulative bytes since boot
}

function section(raw: string, name: string): string {
  const re = new RegExp(`##${name}##\\s*([\\s\\S]*?)(?=##|$)`);
  return raw.match(re)?.[1]?.trim() ?? '';
}

/** Sum rx/tx bytes across all interfaces except loopback (from /proc/net/dev). */
function parseNet(raw: string): { rx: number; tx: number } {
  let rx = 0;
  let tx = 0;
  for (const line of raw.split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const iface = line.slice(0, idx).trim();
    if (!iface || iface === 'lo') continue;
    const nums = line.slice(idx + 1).trim().split(/\s+/).map(Number);
    // /proc/net/dev: [0]=rx bytes, [8]=tx bytes
    if (Number.isFinite(nums[0])) rx += nums[0];
    if (Number.isFinite(nums[8])) tx += nums[8];
  }
  return { rx, tx };
}

export function parseMetrics(raw: string): ParsedMetrics {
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

  // LOAD: "0.00 0.01 0.05 1/234 5678"
  const loadParts = section(raw, 'LOAD').split(/\s+/);
  const load1 = Number(loadParts[0] ?? 0) || 0;
  const load5 = Number(loadParts[1] ?? 0) || 0;
  const load15 = Number(loadParts[2] ?? 0) || 0;
  const processCount = parseInt((loadParts[3] ?? '0/0').split('/')[1] ?? '0', 10) || 0;

  // SWAP: "Swap:  total used free"
  const swapParts = section(raw, 'SWAP').split(/\s+/);
  const swapTotal = Number(swapParts[1] ?? 0) || 0;
  const swapUsed = Number(swapParts[2] ?? 0) || 0;

  const { rx: netRxBytes, tx: netTxBytes } = parseNet(section(raw, 'NET'));

  return {
    cpu,
    ramUsed,
    ramTotal,
    diskUsed,
    diskTotal,
    uptime,
    load1,
    load5,
    load15,
    swapUsed,
    swapTotal,
    processCount,
    netRxBytes,
    netTxBytes,
  };
}
