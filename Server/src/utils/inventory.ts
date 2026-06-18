/**
 * One-shot inventory command + parser. Emits fenced sections (like METRICS_COMMAND)
 * and tolerates missing tools/sections — every parser is best-effort.
 */
export const INVENTORY_COMMAND = [
  'echo "##HOSTNAME##"; hostname 2>/dev/null',
  'echo "##OS##"; (. /etc/os-release 2>/dev/null; echo "$PRETTY_NAME")',
  'echo "##KERNEL##"; uname -r 2>/dev/null',
  'echo "##ARCH##"; uname -m 2>/dev/null',
  'echo "##CPUMODEL##"; (lscpu 2>/dev/null | grep -m1 "Model name" | cut -d: -f2 | sed "s/^ *//" || grep -m1 "model name" /proc/cpuinfo 2>/dev/null | cut -d: -f2 | sed "s/^ *//")',
  'echo "##CPUCORES##"; nproc 2>/dev/null',
  'echo "##RAMTOTAL##"; free -m 2>/dev/null | awk "/Mem:/{print \\$2}"',
  'echo "##MOUNTS##"; df -BG -x tmpfs -x devtmpfs -x overlay --output=target,fstype,size,used 2>/dev/null | tail -n +2',
  'echo "##SYSTEMD##"; systemctl list-units --type=service --all --no-legend --no-pager 2>/dev/null | head -300',
  'echo "##SYSTEMDENABLED##"; systemctl list-unit-files --type=service --state=enabled --no-legend --no-pager 2>/dev/null',
  'echo "##PM2##"; pm2 jlist 2>/dev/null || true',
  'echo "##PORTS##"; ss -tlnpH 2>/dev/null || true',
  "echo \"##PACKAGES##\"; dpkg-query -W -f='${Package}\\t${Version}\\n' 2>/dev/null | head -3000 || true",
  'echo "##CRON##"; (crontab -l 2>/dev/null; cat /etc/crontab 2>/dev/null) | grep -vE "^[[:space:]]*#" | grep -vE "^[[:space:]]*$"',
  'echo "##NGINX##"; nginx -T 2>/dev/null || true',
  'echo "##CERTS##"; certbot certificates 2>/dev/null || true',
].join('\n');

export interface InvSystem {
  hostname?: string;
  os?: string;
  kernel?: string;
  arch?: string;
  cpuModel?: string;
  cpuCores?: number;
  ramTotalMb?: number;
}
export interface InvMount {
  mountPoint: string;
  fsType?: string;
  totalGb?: number;
  usedGb?: number;
}
export interface InvService {
  name: string;
  type: 'systemd' | 'pm2' | 'port';
  status?: string;
  enabledAtBoot: boolean;
  port?: number;
}
export interface InvPackage {
  name: string;
  version?: string;
}
export interface InvCron {
  owner?: string;
  schedule?: string;
  command: string;
}
export interface InvDomain {
  domain: string;
  port?: number;
  root?: string;
  proxyTarget?: string;
  sslIssuer?: string;
  sslExpiry?: Date;
  configPath?: string;
}
export interface InventorySnapshot {
  system: InvSystem;
  mounts: InvMount[];
  services: InvService[];
  packages: InvPackage[];
  cronJobs: InvCron[];
  domains: InvDomain[];
}

function section(raw: string, name: string): string {
  const re = new RegExp(`##${name}##\\s*([\\s\\S]*?)(?=\\n##[A-Z]|$)`);
  return raw.match(re)?.[1]?.trim() ?? '';
}
const lines = (s: string): string[] => s.split('\n').map((l) => l.trim()).filter(Boolean);
const num = (s: string | undefined): number | undefined => {
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};
const gb = (s: string | undefined): number | undefined => num((s ?? '').replace(/G$/i, ''));

function parseMounts(raw: string): InvMount[] {
  return lines(raw).map((l) => {
    const [mountPoint, fsType, size, used] = l.split(/\s+/);
    return { mountPoint, fsType, totalGb: gb(size), usedGb: gb(used) };
  }).filter((m) => m.mountPoint);
}

function parseServices(raw: string, enabled: Set<string>, pm2: string, ports: { port: number; proc: string }[]): InvService[] {
  const out: InvService[] = [];

  // systemd units: "name.service loaded active running Description..."
  for (const l of lines(section(raw, 'SYSTEMD'))) {
    const parts = l.replace(/^●\s*/, '').split(/\s+/);
    const name = parts[0];
    if (!name || !name.endsWith('.service')) continue;
    out.push({
      name,
      type: 'systemd',
      status: parts[3], // running | exited | dead | failed
      enabledAtBoot: enabled.has(name),
    });
  }

  // pm2 jlist (JSON)
  try {
    const arr = JSON.parse(pm2);
    if (Array.isArray(arr)) {
      for (const p of arr) {
        out.push({
          name: String(p.name ?? 'pm2-app'),
          type: 'pm2',
          status: p?.pm2_env?.status ? String(p.pm2_env.status) : undefined,
          enabledAtBoot: false,
          port: num(p?.pm2_env?.PORT),
        });
      }
    }
  } catch {
    /* pm2 not installed / not JSON */
  }

  // Attach listening ports to a matching service, else surface as type 'port'.
  for (const { port, proc } of ports) {
    const match = out.find((s) => proc && s.name.toLowerCase().includes(proc.toLowerCase()));
    if (match) {
      if (!match.port) match.port = port;
    } else {
      out.push({ name: proc || `:${port}`, type: 'port', enabledAtBoot: false, port });
    }
  }
  return out;
}

function parsePorts(raw: string): { port: number; proc: string }[] {
  const out: { port: number; proc: string }[] = [];
  for (const l of lines(raw)) {
    const parts = l.split(/\s+/);
    // ss -tlnpH: State Recv-Q Send-Q Local:Port Peer users:(("proc",pid=..))
    const local = parts[3] ?? '';
    const portStr = local.split(':').pop();
    const port = num(portStr);
    if (port === undefined) continue;
    const procMatch = l.match(/users:\(\("([^"]+)"/);
    out.push({ port, proc: procMatch?.[1] ?? '' });
  }
  return out;
}

function parsePackages(raw: string): InvPackage[] {
  return lines(raw).map((l) => {
    const [name, version] = l.split('\t');
    return { name, version };
  }).filter((p) => p.name);
}

function parseCron(raw: string): InvCron[] {
  return lines(raw).map((l) => {
    if (l.startsWith('@')) {
      const [schedule, ...rest] = l.split(/\s+/);
      return { schedule, command: rest.join(' ') };
    }
    const parts = l.split(/\s+/);
    if (parts.length < 6) return { command: l };
    return { schedule: parts.slice(0, 5).join(' '), command: parts.slice(5).join(' ') };
  }).filter((c) => c.command);
}

/** Extract `server { ... }` blocks from `nginx -T` output, tracking the source file. */
function parseNginx(raw: string): InvDomain[] {
  const domains: InvDomain[] = [];
  let currentFile: string | undefined;
  let i = 0;
  const text = raw;

  while (i < text.length) {
    // advance currentFile marker if the next one is before the next server block
    const idx = text.indexOf('server', i);
    if (idx === -1) break;
    // update the current source-file marker up to idx
    let lastFile: string | undefined;
    for (const mm of text.slice(0, idx).matchAll(/# configuration file ([^:]+):/g)) lastFile = mm[1];
    currentFile = lastFile ?? currentFile;

    // confirm it's a "server {" (allow whitespace)
    const after = text.slice(idx + 6).match(/^\s*\{/);
    if (!after) {
      i = idx + 6;
      continue;
    }
    // brace-match the block
    let depth = 0;
    let j = idx + 6 + after[0].length - 1; // at the '{'
    let start = j + 1;
    for (; j < text.length; j++) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}') {
        depth--;
        if (depth === 0) break;
      }
    }
    const block = text.slice(start, j);
    i = j + 1;

    const names = block.match(/server_name\s+([^;]+);/)?.[1]?.trim().split(/\s+/) ?? [];
    const listen = block.match(/listen\s+([^;]+);/)?.[1] ?? '';
    const portMatch = listen.match(/(\d+)/);
    const port = num(portMatch?.[1]);
    const root = block.match(/root\s+([^;]+);/)?.[1]?.trim();
    const proxyTarget = block.match(/proxy_pass\s+([^;]+);/)?.[1]?.trim();

    for (const domain of names) {
      if (!domain || domain === '_') continue;
      domains.push({ domain, port, root, proxyTarget, configPath: currentFile });
    }
  }
  return domains;
}

/** Parse `certbot certificates` to map domains -> expiry. */
function parseCerts(raw: string): Map<string, Date> {
  const map = new Map<string, Date>();
  const blocks = raw.split(/Certificate Name:/).slice(1);
  for (const b of blocks) {
    const domainLine = b.match(/Domains:\s*([^\n]+)/)?.[1] ?? '';
    const expiryRaw = b.match(/Expiry Date:\s*([0-9-]+\s[0-9:]+)/)?.[1];
    const expiry = expiryRaw ? new Date(expiryRaw.replace(' ', 'T')) : undefined;
    if (!expiry || Number.isNaN(expiry.getTime())) continue;
    for (const d of domainLine.trim().split(/\s+/)) map.set(d, expiry);
  }
  return map;
}

export function parseInventory(raw: string): InventorySnapshot {
  const system: InvSystem = {
    hostname: section(raw, 'HOSTNAME') || undefined,
    os: section(raw, 'OS') || undefined,
    kernel: section(raw, 'KERNEL') || undefined,
    arch: section(raw, 'ARCH') || undefined,
    cpuModel: section(raw, 'CPUMODEL') || undefined,
    cpuCores: num(section(raw, 'CPUCORES')),
    ramTotalMb: num(section(raw, 'RAMTOTAL')),
  };

  const enabled = new Set(
    lines(section(raw, 'SYSTEMDENABLED')).map((l) => l.split(/\s+/)[0]).filter(Boolean)
  );
  const ports = parsePorts(section(raw, 'PORTS'));
  const services = parseServices(raw, enabled, section(raw, 'PM2'), ports);

  const domains = parseNginx(section(raw, 'NGINX'));
  const certs = parseCerts(section(raw, 'CERTS'));
  for (const d of domains) {
    const expiry = certs.get(d.domain);
    if (expiry) {
      d.sslExpiry = expiry;
      d.sslIssuer = "Let's Encrypt";
    }
  }

  return {
    system,
    mounts: parseMounts(section(raw, 'MOUNTS')),
    services,
    packages: parsePackages(section(raw, 'PACKAGES')),
    cronJobs: parseCron(section(raw, 'CRON')),
    domains,
  };
}
