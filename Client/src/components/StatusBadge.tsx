import { Text, View } from 'react-native';
import type { ServerStatus } from '../types/contract';

const MAP: Record<ServerStatus, { label: string; cls: string }> = {
  ONLINE: { label: 'Online', cls: 'bg-success/20 text-success' },
  OFFLINE: { label: 'Offline', cls: 'bg-danger/20 text-danger' },
  UNKNOWN: { label: 'Unknown', cls: 'bg-muted/20 text-muted' },
};

export function StatusBadge({ status }: { status: ServerStatus }) {
  const { label, cls } = MAP[status];
  return (
    <View className={`rounded-full px-2 py-0.5 ${cls}`}>
      <Text className={`text-xs font-medium ${cls}`}>{label}</Text>
    </View>
  );
}
