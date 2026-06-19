import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import {
  useDeleteServer,
  useServer,
  useServerMetricsHistory,
  useServerStatus,
} from '../../../src/api/servers';
import { useInventory } from '../../../src/api/inventory';
import { MetricCard } from '../../../src/components/MetricCard';
import { MetricChart } from '../../../src/components/MetricChart';
import { StatusBadge } from '../../../src/components/StatusBadge';
import { PasswordPrompt } from '../../../src/components/UnlockGate';
import { Skeleton } from '../../../src/components/States';
import { useToast } from '../../../src/components/Toast';
import { useHasVpsPassword } from '../../../src/lib/vpsPasswords';

function ActionButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} asChild>
      <Pressable className="flex-1 rounded-xl border border-border bg-surface px-3 py-3">
        <Text className="text-center font-medium text-text">{label}</Text>
      </Pressable>
    </Link>
  );
}

function SectionHeader({ title, href, action }: { title: string; href?: string; action?: string }) {
  return (
    <View className="mt-2 flex-row items-center justify-between">
      <Text className="text-xs uppercase tracking-wide text-muted">{title}</Text>
      {href && action ? (
        <Link href={href} asChild>
          <Pressable hitSlop={6}>
            <Text className="text-xs text-accent">{action} →</Text>
          </Pressable>
        </Link>
      ) : null}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <View className="flex-row items-center justify-between rounded-lg border border-border bg-surface px-3 py-2">
      <Text className="text-xs text-muted">{label}</Text>
      <Text className="ml-2 flex-1 text-right text-sm text-text" numberOfLines={1}>
        {value || '—'}
      </Text>
    </View>
  );
}

function StatPill({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} asChild>
      <Pressable className="flex-1 items-center rounded-xl border border-border bg-surface py-3">
        <Text className="text-xl font-semibold text-text">{value}</Text>
        <Text className="text-[11px] uppercase tracking-wide text-muted">{label}</Text>
      </Pressable>
    </Link>
  );
}

export default function ServerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  const { data: server } = useServer(serverId);
  const hasPassword = useHasVpsPassword(serverId);
  // Locked = password not stored and not yet supplied this session → pause the pulse.
  const needsUnlock = !!server && !server.rememberPassword && !hasPassword;
  const unlocked = !needsUnlock;
  const { data: metrics, isLoading, isError, error } = useServerStatus(serverId, unlocked);

  // Stored data (no SSH) — shows even while the live pulse is locked.
  const { data: history } = useServerMetricsHistory(serverId, '24h');
  const { data: inventory } = useInventory(serverId);

  const del = useDeleteServer();
  const toast = useToast();

  const points = history?.points ?? [];
  const pct = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);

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

  const sys = inventory?.system;

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerClassName="p-4 gap-4">
      {/* Header */}
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-xl font-semibold text-text">{server?.name ?? 'Server'}</Text>
          <Text className="text-sm text-muted">
            {server?.username}@{server?.host}:{server?.port}
          </Text>
          {server ? (
            <Text className="mt-0.5 text-xs text-muted">
              {server.environment}
              {sys?.os ? ` · ${sys.os}` : ''}
            </Text>
          ) : null}
        </View>
        {server ? <StatusBadge status={server.status} /> : null}
      </View>

      {/* Actions */}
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
        <ActionButton href={`/servers/${serverId}/metrics`} label="Graphs" />
        <ActionButton href={`/servers/${serverId}/inventory`} label="Inventory" />
      </View>
      <View className="flex-row gap-2">
        <ActionButton href={`/servers/${serverId}/notifications`} label="Notifications" />
        <ActionButton href={`/activity?serverId=${serverId}`} label="Activity" />
        <ActionButton href={`/servers/${serverId}/edit`} label="Edit" />
      </View>

      {/* Live metrics */}
      <SectionHeader title="Live Metrics" />
      {needsUnlock ? (
        <PasswordPrompt serverId={serverId} name={server?.name ?? 'this server'} compact />
      ) : isLoading ? (
        <View className="gap-3">
          <View className="flex-row gap-3">
            <Skeleton className="h-20 flex-1 rounded-xl" />
            <Skeleton className="h-20 flex-1 rounded-xl" />
          </View>
          <View className="flex-row gap-3">
            <Skeleton className="h-20 flex-1 rounded-xl" />
            <Skeleton className="h-20 flex-1 rounded-xl" />
          </View>
        </View>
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
          <View className="flex-row gap-3">
            <MetricCard
              label="Load"
              value={`${metrics.load1}`}
              sub={`${metrics.load5} / ${metrics.load15}`}
            />
            <MetricCard
              label="Network"
              value={`↓${metrics.netRxKbps}`}
              sub={`↑${metrics.netTxKbps} KB/s`}
            />
          </View>
        </View>
      ) : null}

      {/* Trend charts (last 24h, stored) */}
      <SectionHeader title="Trends · 24h" href={`/servers/${serverId}/metrics`} action="All graphs" />
      {points.length === 0 ? (
        <Text className="text-xs text-muted">No metric history recorded yet.</Text>
      ) : (
        <View className="gap-3">
          <MetricChart title="CPU" values={points.map((p) => p.cpu)} max={100} format={(v) => `${v}%`} color="#5e6ad2" />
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
            title="Net ↓"
            values={points.map((p) => p.netRxKbps)}
            format={(v) => `${v} KB/s`}
            color="#06b6d4"
          />
        </View>
      )}

      {/* System */}
      {sys ? (
        <>
          <SectionHeader title="System" href={`/servers/${serverId}/inventory`} action="Details" />
          <View className="gap-2">
            <InfoRow label="Hostname" value={sys.hostname} />
            <InfoRow label="OS" value={sys.os} />
            <InfoRow label="Kernel" value={sys.kernel} />
            <InfoRow label="Arch" value={sys.arch} />
            <InfoRow label="CPU" value={sys.cpuModel ? `${sys.cpuModel}${sys.cpuCores ? ` · ${sys.cpuCores} cores` : ''}` : null} />
            <InfoRow label="RAM" value={sys.ramTotalMb ? `${sys.ramTotalMb} MB` : null} />
          </View>
        </>
      ) : null}

      {/* Inventory overview */}
      {inventory ? (
        <>
          <SectionHeader title="Overview" href={`/servers/${serverId}/inventory`} action="Inventory" />
          <View className="flex-row gap-2">
            <StatPill label="Domains" value={inventory.domains.length} href={`/servers/${serverId}/inventory`} />
            <StatPill label="Services" value={inventory.services.length} href={`/servers/${serverId}/inventory`} />
            <StatPill label="Disks" value={inventory.mounts.length} href={`/servers/${serverId}/inventory`} />
            <StatPill label="Packages" value={inventory.packageCount} href={`/servers/${serverId}/inventory`} />
          </View>
          {inventory.collectedAt ? (
            <Text className="text-[11px] text-muted">
              Inventory collected {new Date(inventory.collectedAt).toLocaleString()}
            </Text>
          ) : (
            <Text className="text-[11px] text-muted">
              No inventory yet — open Inventory and tap Refresh.
            </Text>
          )}
        </>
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
