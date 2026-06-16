import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useDeleteServer, useServer, useServerStatus } from '../../../src/api/servers';
import { MetricCard } from '../../../src/components/MetricCard';
import { StatusBadge } from '../../../src/components/StatusBadge';
import { useToast } from '../../../src/components/Toast';

function ActionButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} asChild>
      <Pressable className="flex-1 rounded-xl border border-border bg-surface px-3 py-3">
        <Text className="text-center font-medium text-text">{label}</Text>
      </Pressable>
    </Link>
  );
}

export default function ServerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  const { data: server } = useServer(serverId);
  const { data: metrics, isLoading, isError, error } = useServerStatus(serverId);
  const del = useDeleteServer();
  const toast = useToast();

  const confirmDelete = () => {
    Alert.alert('Delete server', `Delete “${server?.name}”? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          del.mutate(serverId, {
            onSuccess: () => {
              toast('Server deleted', 'success');
              router.back();
            },
            onError: (e) => toast((e as Error).message, 'error'),
          }),
      },
    ]);
  };

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerClassName="p-4 gap-4">
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-xl font-semibold text-text">{server?.name ?? 'Server'}</Text>
          <Text className="text-sm text-muted">
            {server?.username}@{server?.host}:{server?.port}
          </Text>
        </View>
        {server ? <StatusBadge status={server.status} /> : null}
      </View>

      <View className="flex-row gap-2">
        <ActionButton href={`/servers/${serverId}/terminal`} label="Terminal" />
        <ActionButton href={`/servers/${serverId}/logs`} label="Logs" />
      </View>
      <View className="flex-row gap-2">
        <ActionButton href={`/servers/${serverId}/deploy`} label="Deploy" />
        <ActionButton href={`/files?id=${serverId}`} label="Files" />
      </View>
      <View className="flex-row gap-2">
        <ActionButton href={`/commands?serverId=${serverId}`} label="Commands" />
        <ActionButton href={`/ai?serverId=${serverId}`} label="AI Assist" />
      </View>
      <View className="flex-row gap-2">
        <ActionButton href={`/activity?serverId=${serverId}`} label="Activity" />
        <ActionButton href={`/servers/${serverId}/edit`} label="Edit" />
      </View>

      <Text className="mt-2 text-xs uppercase tracking-wide text-muted">Live Metrics</Text>
      {isLoading ? (
        <ActivityIndicator color="#5e6ad2" />
      ) : isError ? (
        <Text className="text-danger">{(error as Error).message}</Text>
      ) : metrics ? (
        <View className="gap-3">
          <View className="flex-row gap-3">
            <MetricCard label="CPU" value={`${metrics.cpu}%`} />
            <MetricCard label="RAM" value={`${metrics.ramUsed}MB`} sub={`of ${metrics.ramTotal}MB`} />
          </View>
          <View className="flex-row gap-3">
            <MetricCard label="Disk" value={`${metrics.diskUsed}GB`} sub={`of ${metrics.diskTotal}GB`} />
            <MetricCard label="Uptime" value={metrics.uptime} />
          </View>
        </View>
      ) : null}

      <Pressable
        onPress={confirmDelete}
        disabled={del.isPending}
        className="mt-4 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3"
      >
        <Text className="text-center font-medium text-danger">
          {del.isPending ? 'Deleting…' : 'Delete Server'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}
