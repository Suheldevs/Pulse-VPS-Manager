import { FlatList, Pressable, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { useServers } from '../src/api/servers';
import { StatusBadge } from '../src/components/StatusBadge';
import { EmptyState, ErrorState, Loading } from '../src/components/States';

export default function ServersScreen() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useServers();

  if (isLoading) return <Loading label="Loading servers…" />;
  if (isError) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (data && data.length === 0) {
    return (
      <EmptyState
        icon="🖥️"
        title="No servers yet"
        hint="Tap “+ Add” to connect your first VPS."
      />
    );
  }

  return (
    <View className="flex-1 bg-bg">
      <FlatList
        data={data}
        keyExtractor={(s) => String(s.id)}
        contentContainerClassName="p-4 gap-3"
        onRefresh={refetch}
        refreshing={isRefetching}
        renderItem={({ item }) => (
          <Link href={`/servers/${item.id}`} asChild>
            <Pressable className="rounded-xl border border-border bg-surface p-4 active:opacity-80">
              <View className="flex-row items-center justify-between">
                <Text className="text-base font-semibold text-text">{item.name}</Text>
                <StatusBadge status={item.status} />
              </View>
              <Text className="mt-1 text-sm text-muted">
                {item.username}@{item.host}:{item.port}
              </Text>
              <Text className="mt-1 text-xs text-muted">{item.environment}</Text>
            </Pressable>
          </Link>
        )}
      />
    </View>
  );
}
