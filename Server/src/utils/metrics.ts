import type { ParsedMetrics } from './parsers';
import type { MetricsDTO } from '../types/contract';

/** Previous stored sample needed to turn cumulative net counters into a rate. */
export interface PrevSample {
  netRxBytes: number;
  netTxBytes: number;
  recordedAt: Date;
}

export interface NetRates {
  netRxKbps: number;
  netTxKbps: number;
}

const round = (n: number): number => Number(n.toFixed(2));

/** Derive network throughput (KB/s) from the delta against the previous sample. */
export function netRates(parsed: ParsedMetrics, prev: PrevSample | null): NetRates {
  if (!prev) return { netRxKbps: 0, netTxKbps: 0 };
  const seconds = (Date.now() - prev.recordedAt.getTime()) / 1000;
  if (seconds <= 0) return { netRxKbps: 0, netTxKbps: 0 };
  // Counters can reset (reboot); clamp negatives to 0.
  const rx = Math.max(0, parsed.netRxBytes - prev.netRxBytes);
  const tx = Math.max(0, parsed.netTxBytes - prev.netTxBytes);
  return { netRxKbps: round(rx / seconds / 1024), netTxKbps: round(tx / seconds / 1024) };
}

/** Shape sent to clients for the current snapshot. */
export function toMetricsDTO(parsed: ParsedMetrics, rates: NetRates): MetricsDTO {
  return {
    cpu: parsed.cpu,
    ramUsed: parsed.ramUsed,
    ramTotal: parsed.ramTotal,
    diskUsed: parsed.diskUsed,
    diskTotal: parsed.diskTotal,
    uptime: parsed.uptime,
    load1: parsed.load1,
    load5: parsed.load5,
    load15: parsed.load15,
    swapUsed: parsed.swapUsed,
    swapTotal: parsed.swapTotal,
    processCount: parsed.processCount,
    netRxKbps: rates.netRxKbps,
    netTxKbps: rates.netTxKbps,
  };
}

/** Columns persisted to ServerMetric (cumulative counters + derived rates). */
export function toMetricRow(serverId: number, parsed: ParsedMetrics, rates: NetRates) {
  return {
    serverId,
    cpu: parsed.cpu,
    ramUsed: parsed.ramUsed,
    ramTotal: parsed.ramTotal,
    diskUsed: parsed.diskUsed,
    diskTotal: parsed.diskTotal,
    uptime: parsed.uptime,
    load1: parsed.load1,
    load5: parsed.load5,
    load15: parsed.load15,
    swapUsed: parsed.swapUsed,
    swapTotal: parsed.swapTotal,
    processCount: parsed.processCount,
    netRxBytes: parsed.netRxBytes,
    netTxBytes: parsed.netTxBytes,
    netRxKbps: rates.netRxKbps,
    netTxKbps: rates.netTxKbps,
  };
}
