import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSubscription, useSetSubscription } from '../../../src/api/notifications';
import { requestAndRegister } from '../../../src/notifications/push';
import { useToast } from '../../../src/components/Toast';
import type { SubscriptionDTO } from '../../../src/types/contract';

function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="flex-row items-center justify-between rounded-xl border border-border bg-surface px-4 py-3">
      <View className="flex-1 pr-3">
        <Text className="text-sm font-medium text-text">{label}</Text>
        {hint ? <Text className="mt-0.5 text-xs text-muted">{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

export default function NotificationsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  const { data: sub, isLoading } = useSubscription(serverId);
  const setSub = useSetSubscription(serverId);
  const toast = useToast();

  const update = (prefs: Partial<Omit<SubscriptionDTO, 'serverId'>>) =>
    setSub.mutate(prefs, { onError: (e) => toast((e as Error).message, 'error') });

  // Enabling anything requires OS permission + a registered device token.
  const ensurePermission = async (): Promise<boolean> => {
    const ok = await requestAndRegister();
    if (!ok) toast('Notification permission denied', 'error');
    return ok;
  };

  if (isLoading || !sub) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#5e6ad2" />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerClassName="p-4 gap-3">
      <ToggleRow
        label="Enable notifications"
        hint="Master switch for this server."
        value={sub.enabled}
        onChange={async (v) => {
          if (v && !(await ensurePermission())) return;
          update({ enabled: v });
        }}
      />

      <Text className="mt-2 text-xs uppercase tracking-wide text-muted">Events</Text>
      <ToggleRow
        label="Status changes"
        hint="When the server goes offline or comes back."
        value={sub.notifyStatus}
        onChange={(v) => update({ notifyStatus: v })}
      />
      <ToggleRow
        label="Threshold alerts"
        hint={`CPU/RAM/Disk over ${sub.cpuThreshold}%.`}
        value={sub.notifyThreshold}
        onChange={(v) => update({ notifyThreshold: v })}
      />
      <ToggleRow
        label="Deploy results"
        hint="Deploy succeeded or failed."
        value={sub.notifyDeploy}
        onChange={(v) => update({ notifyDeploy: v })}
      />

      <Text className="mt-2 text-xs uppercase tracking-wide text-muted">Live metrics (Android)</Text>
      <ToggleRow
        label="Ongoing live metrics"
        hint="A persistent notification showing CPU/RAM/Disk, updated every few minutes."
        value={sub.liveMetrics}
        onChange={async (v) => {
          if (v && !(await ensurePermission())) return;
          update({ liveMetrics: v });
        }}
      />

      <Text className="mt-3 text-xs text-muted">
        Thresholds default to {sub.cpuThreshold}% (CPU), {sub.ramThreshold}% (RAM),{' '}
        {sub.diskThreshold}% (Disk). Background alerts require a stored password on the server.
      </Text>
    </ScrollView>
  );
}
