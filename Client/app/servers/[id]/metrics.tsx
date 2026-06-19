import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useServerMetricsHistory } from '../../../src/api/servers';
import { MetricChart } from '../../../src/components/MetricChart';
import { ErrorState, Skeleton } from '../../../src/components/States';
import type { MetricsRange } from '../../../src/types/contract';

const RANGES: MetricsRange[] = ['1h', '6h', '24h', '7d'];

export default function MetricsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  const [range, setRange] = useState<MetricsRange>('24h');
  const { data, isLoading, isError, error, refetch } = useServerMetricsHistory(serverId, range);

  const points = data?.points ?? [];
  const pct = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerClassName="p-4 gap-4">
      <View className="flex-row gap-2">
        {RANGES.map((r) => (
          <Pressable
            key={r}
            onPress={() => setRange(r)}
            className={`flex-1 rounded-lg border px-2 py-2 ${
              range === r ? 'border-accent bg-accent/20' : 'border-border bg-surface'
            }`}
          >
            <Text className={`text-center text-xs ${range === r ? 'text-text' : 'text-muted'}`}>
              {r}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <View className="gap-3">
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </View>
      ) : isError ? (
        <ErrorState message={(error as Error).message} onRetry={refetch} />
      ) : points.length === 0 ? (
        <View className="items-center justify-center py-12">
          <Text className="text-muted">No metrics recorded for this range yet.</Text>
        </View>
      ) : (
        <View className="gap-3">
          <MetricChart
            title="CPU"
            values={points.map((p) => p.cpu)}
            max={100}
            format={(v) => `${v}%`}
            color="#5e6ad2"
          />
          <MetricChart
            title="RAM"
            values={points.map((p) => pct(p.ramUsed, p.ramTotal))}
            max={100}
            format={(v) => `${Math.round(v)}%`}
            color="#22c55e"
          />
          <MetricChart
            title="Disk"
            values={points.map((p) => pct(p.diskUsed, p.diskTotal))}
            max={100}
            format={(v) => `${Math.round(v)}%`}
            color="#f59e0b"
          />
          <MetricChart
            title="Load (1m)"
            values={points.map((p) => p.load1)}
            format={(v) => v.toFixed(2)}
            color="#a855f7"
          />
          <MetricChart
            title="Net ↓"
            values={points.map((p) => p.netRxKbps)}
            format={(v) => `${v} KB/s`}
            color="#06b6d4"
          />
          <MetricChart
            title="Net ↑"
            values={points.map((p) => p.netTxKbps)}
            format={(v) => `${v} KB/s`}
            color="#ec4899"
          />
        </View>
      )}
    </ScrollView>
  );
}
