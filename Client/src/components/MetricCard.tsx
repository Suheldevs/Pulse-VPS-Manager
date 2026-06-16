import { Text, View } from 'react-native';

export function MetricCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <View className="flex-1 rounded-xl border border-border bg-surface p-4">
      <Text className="text-xs uppercase tracking-wide text-muted">{label}</Text>
      <Text className="mt-1 text-2xl font-semibold text-text">{value}</Text>
      {sub ? <Text className="mt-0.5 text-xs text-muted">{sub}</Text> : null}
    </View>
  );
}
