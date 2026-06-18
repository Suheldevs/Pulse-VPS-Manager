import { parseMetrics } from '../utils/parsers';
import { netRates } from '../utils/metrics';

const SAMPLE = [
  '##CPU##',
  '%Cpu(s):  2.0 us,  1.0 sy,  0.0 ni, 95.0 id,  2.0 wa',
  '##MEM##',
  'Mem:   2000  1400  600',
  '##DISK##',
  'total  40G  10G  30G  25%  -',
  '##UPTIME##',
  'up 3 days',
  '##LOAD##',
  '0.50 0.40 0.30 2/180 12345',
  '##SWAP##',
  'Swap:  2048  256  1792',
  '##NET##',
  'Inter-|   Receive                    |  Transmit',
  ' face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets',
  '    lo: 1000 10 0 0 0 0 0 0 1000 10 0 0 0 0 0 0',
  '  eth0: 5000 50 0 0 0 0 0 0 7000 70 0 0 0 0 0 0',
].join('\n');

describe('parseMetrics', () => {
  it('parses the full metric set', () => {
    const m = parseMetrics(SAMPLE);
    expect(m.cpu).toBeCloseTo(5); // 100 - 95 idle
    expect(m.ramTotal).toBe(2000);
    expect(m.ramUsed).toBe(1400);
    expect(m.diskTotal).toBe(40);
    expect(m.diskUsed).toBe(10);
    expect(m.uptime).toContain('3 days');
    expect(m.load1).toBe(0.5);
    expect(m.load5).toBe(0.4);
    expect(m.load15).toBe(0.3);
    expect(m.processCount).toBe(180); // total from "2/180"
    expect(m.swapTotal).toBe(2048);
    expect(m.swapUsed).toBe(256);
    // loopback excluded: only eth0 counts
    expect(m.netRxBytes).toBe(5000);
    expect(m.netTxBytes).toBe(7000);
  });
});

describe('netRates', () => {
  it('returns zero without a previous sample', () => {
    const m = parseMetrics(SAMPLE);
    expect(netRates(m, null)).toEqual({ netRxKbps: 0, netTxKbps: 0 });
  });

  it('derives KB/s from the delta over time', () => {
    const m = parseMetrics(SAMPLE); // rx 5000, tx 7000 bytes
    const prev = {
      netRxBytes: 5000 - 1024 * 10, // 10 KB ago
      netTxBytes: 7000 - 1024 * 20, // 20 KB ago
      recordedAt: new Date(Date.now() - 10_000), // 10s ago
    };
    const r = netRates(m, prev);
    expect(r.netRxKbps).toBeCloseTo(1); // 10KB / 10s
    expect(r.netTxKbps).toBeCloseTo(2); // 20KB / 10s
  });

  it('clamps counter resets to zero', () => {
    const m = parseMetrics(SAMPLE);
    const prev = { netRxBytes: 9_999_999, netTxBytes: 9_999_999, recordedAt: new Date(Date.now() - 5000) };
    const r = netRates(m, prev);
    expect(r.netRxKbps).toBe(0);
    expect(r.netTxKbps).toBe(0);
  });
});
