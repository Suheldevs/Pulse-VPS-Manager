import { useMemo } from 'react';
import { Text, View } from 'react-native';

export interface MetricChartProps {
  title: string;
  /** Series values in chronological order. */
  values: number[];
  /** Formats the latest value / axis label (e.g. (v) => `${v}%`). */
  format?: (v: number) => string;
  /** Optional fixed max for the y-axis (e.g. 100 for percentages). */
  max?: number;
  color?: string;
}

/**
 * Lightweight bar chart built from plain Views — no native chart dependency, so
 * it works in Expo Go without a rebuild. Renders up to the last 60 samples.
 */
export function MetricChart({ title, values, format = String, max, color = '#5e6ad2' }: MetricChartProps) {
  const { bars, peak, latest } = useMemo(() => {
    const recent = values.slice(-60);
    const top = max ?? Math.max(1, ...recent);
    return {
      bars: recent.map((v) => Math.max(0.02, Math.min(1, v / top))),
      peak: top,
      latest: recent.length ? recent[recent.length - 1] : 0,
    };
  }, [values, max]);

  return (
    <View className="gap-2 rounded-xl border border-border bg-surface p-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs uppercase tracking-wide text-muted">{title}</Text>
        <Text className="text-sm font-semibold text-text">{format(latest)}</Text>
      </View>

      {bars.length === 0 ? (
        <View className="h-20 items-center justify-center">
          <Text className="text-xs text-muted">No data yet</Text>
        </View>
      ) : (
        <View className="h-20 flex-row items-end gap-px">
          {bars.map((h, i) => (
            <View
              key={i}
              className="flex-1 rounded-t-sm"
              style={{ height: `${h * 100}%`, backgroundColor: color, opacity: 0.85 }}
            />
          ))}
        </View>
      )}

      <Text className="text-[10px] text-muted">peak {format(Number(peak.toFixed(2)))}</Text>
    </View>
  );
}
