import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useInventory, usePackages, useRefreshInventory } from '../../../src/api/inventory';
import { useToast } from '../../../src/components/Toast';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-xs uppercase tracking-wide text-muted">{title}</Text>
      {children}
    </View>
  );
}

function Row({ left, right }: { left: string; right?: string }) {
  return (
    <View className="flex-row items-center justify-between rounded-lg border border-border bg-surface px-3 py-2">
      <Text className="flex-1 text-sm text-text" numberOfLines={1}>
        {left}
      </Text>
      {right ? <Text className="ml-2 text-xs text-muted">{right}</Text> : null}
    </View>
  );
}

export default function InventoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  const { data, isLoading, isError, error } = useInventory(serverId);
  const refresh = useRefreshInventory(serverId);
  const toast = useToast();

  const [pkgQuery, setPkgQuery] = useState('');
  const { data: packages } = usePackages(serverId, pkgQuery);

  const onRefresh = () =>
    refresh.mutate(undefined, {
      onSuccess: () => toast('Inventory refreshed', 'success'),
      onError: (e) => toast((e as Error).message, 'error'),
    });

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#5e6ad2" />
      </View>
    );
  }
  if (isError) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="text-danger">{(error as Error).message}</Text>
      </View>
    );
  }

  const inv = data!;
  const sys = inv.system;

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerClassName="p-4 gap-5">
      <Pressable
        onPress={onRefresh}
        disabled={refresh.isPending}
        className={`rounded-xl px-4 py-3 ${refresh.isPending ? 'bg-accent/50' : 'bg-accent'}`}
      >
        {refresh.isPending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text className="text-center font-semibold text-white">Refresh (live SSH)</Text>
        )}
      </Pressable>

      {inv.collectedAt ? (
        <Text className="text-xs text-muted">
          Last collected {new Date(inv.collectedAt).toLocaleString()}
          {inv.lastRun?.status === 'error' ? `  ·  last run failed: ${inv.lastRun.detail}` : ''}
        </Text>
      ) : (
        <Text className="text-xs text-muted">
          No inventory yet — tap Refresh to collect it now.
        </Text>
      )}

      {sys ? (
        <Section title="System">
          <Row left={`Host: ${sys.hostname ?? '?'}`} right={sys.arch ?? undefined} />
          <Row left={`OS: ${sys.os ?? '?'}`} />
          <Row left={`Kernel: ${sys.kernel ?? '?'}`} />
          <Row
            left={`CPU: ${sys.cpuModel ?? '?'}`}
            right={sys.cpuCores ? `${sys.cpuCores} cores` : undefined}
          />
          <Row left={`RAM: ${sys.ramTotalMb ?? '?'} MB`} />
        </Section>
      ) : null}

      {inv.domains.length ? (
        <Section title={`Domains (${inv.domains.length})`}>
          {inv.domains.map((d) => (
            <Row
              key={d.id}
              left={`${d.domain}${d.port ? `:${d.port}` : ''}`}
              right={
                d.sslExpiry
                  ? `SSL ${new Date(d.sslExpiry).toLocaleDateString()}`
                  : d.proxyTarget
                  ? '→ proxy'
                  : undefined
              }
            />
          ))}
        </Section>
      ) : null}

      {inv.services.length ? (
        <Section title={`Services (${inv.services.length})`}>
          {inv.services.slice(0, 50).map((s) => (
            <Row
              key={s.id}
              left={`${s.name} [${s.type}]`}
              right={`${s.status ?? ''}${s.port ? ` :${s.port}` : ''}`.trim() || undefined}
            />
          ))}
        </Section>
      ) : null}

      {inv.mounts.length ? (
        <Section title="Disks">
          {inv.mounts.map((m) => (
            <Row
              key={m.id}
              left={`${m.mountPoint} (${m.fsType ?? '?'})`}
              right={`${m.usedGb ?? '?'}/${m.totalGb ?? '?'} GB`}
            />
          ))}
        </Section>
      ) : null}

      {inv.cronJobs.length ? (
        <Section title={`Cron (${inv.cronJobs.length})`}>
          {inv.cronJobs.map((c) => (
            <Row key={c.id} left={c.command} right={c.schedule ?? undefined} />
          ))}
        </Section>
      ) : null}

      <Section title={`Packages (${inv.packageCount})`}>
        <TextInput
          value={pkgQuery}
          onChangeText={setPkgQuery}
          autoCapitalize="none"
          placeholder="Search packages…"
          placeholderTextColor="#737373"
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-text"
        />
        {(packages ?? []).slice(0, 50).map((p) => (
          <Row key={p.id} left={p.name} right={p.version ?? undefined} />
        ))}
      </Section>
    </ScrollView>
  );
}
