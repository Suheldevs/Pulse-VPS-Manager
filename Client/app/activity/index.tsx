import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuditLog, useCommandHistory } from '../../src/api/activity';
import { EmptyState, ErrorState, ListSkeleton } from '../../src/components/States';
import type { AuditLogDTO, CommandHistoryDTO } from '../../src/types/contract';

type Tab = 'audit' | 'history';

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export default function ActivityScreen() {
  const params = useLocalSearchParams<{ serverId?: string }>();
  const serverId = params.serverId ? Number(params.serverId) : undefined;
  // When opened for a specific server, command history is the more useful default.
  const [tab, setTab] = useState<Tab>(serverId ? 'history' : 'audit');

  return (
    <View className="flex-1 bg-bg">
      <View className="flex-row gap-2 border-b border-border bg-bg px-3 py-2">
        {(['audit', 'history'] as Tab[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            className={`rounded-md border px-3 py-1.5 ${
              tab === t ? 'border-accent bg-accent/20' : 'border-border bg-surface'
            }`}
          >
            <Text className={`text-xs uppercase ${tab === t ? 'text-text' : 'text-muted'}`}>
              {t === 'audit' ? 'Audit Log' : 'Command History'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'audit' ? <AuditTab /> : <HistoryTab serverId={serverId} />}
    </View>
  );
}

function AuditTab() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useAuditLog();
  if (isLoading) return <ListSkeleton />;
  if (isError) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data?.length) return <EmptyState icon="🧾" title="No audit entries yet" />;

  return (
    <FlatList
      data={data}
      keyExtractor={(a) => String(a.id)}
      onRefresh={refetch}
      refreshing={isRefetching}
      contentContainerClassName="p-3 gap-2"
      renderItem={({ item }: { item: AuditLogDTO }) => (
        <View className="rounded-lg border border-border bg-surface p-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-medium text-text">{item.action}</Text>
            <Text className="text-xs text-muted">{when(item.createdAt)}</Text>
          </View>
          {item.target ? <Text className="mt-1 text-xs text-muted">{item.target}</Text> : null}
          {item.detail ? <Text className="mt-0.5 text-xs text-muted">{item.detail}</Text> : null}
        </View>
      )}
    />
  );
}

function HistoryTab({ serverId }: { serverId?: number }) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useCommandHistory(serverId);
  if (isLoading) return <ListSkeleton />;
  if (isError) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data?.length) return <EmptyState icon="⌘" title="No command history yet" />;

  return (
    <FlatList
      data={data}
      keyExtractor={(c) => String(c.id)}
      onRefresh={refetch}
      refreshing={isRefetching}
      contentContainerClassName="p-3 gap-2"
      renderItem={({ item }: { item: CommandHistoryDTO }) => {
        const ok = item.exitCode === 0 || item.exitCode === null;
        return (
          <View className="rounded-lg border border-border bg-surface p-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs uppercase text-muted">{item.source}</Text>
              <Text className={`text-xs ${ok ? 'text-success' : 'text-danger'}`}>
                exit {item.exitCode ?? 'n/a'}
              </Text>
            </View>
            <Text className="mt-1 font-mono text-xs text-text" numberOfLines={2}>
              {item.command}
            </Text>
            <Text className="mt-1 text-[10px] text-muted">{when(item.createdAt)}</Text>
          </View>
        );
      }}
    />
  );
}
