import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTriggerDeploy } from '../../../src/api/deploy';
import { useSocket } from '../../../src/socket/SocketProvider';
import { useToast } from '../../../src/components/Toast';
import { UnlockGate } from '../../../src/components/UnlockGate';

// The fixed deploy pipeline (matches Server/src/modules/deploy/service.ts).
const STEPS = ['git pull', 'npm install', 'npm run build', 'pm2 restart all'] as const;
type StepState = 'pending' | 'running' | 'done' | 'error';

export default function DeployScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  return (
    <UnlockGate serverId={serverId}>
      <DeployView serverId={serverId} />
    </UnlockGate>
  );
}

function DeployView({ serverId }: { serverId: number }) {
  const socket = useSocket();
  const trigger = useTriggerDeploy();
  const toast = useToast();

  const [branch, setBranch] = useState('main');
  const [dir, setDir] = useState('');
  const [states, setStates] = useState<Record<string, StepState>>({});
  const [logs, setLogs] = useState<{ step: string; output: string }[]>([]);
  const [active, setActive] = useState(false);
  const stepIdx = useRef(0);

  useEffect(() => {
    const onLog = (p: { serverId: number; step: string; output: string; done: boolean }) => {
      if (p.serverId !== serverId) return;
      setStates((s) => {
        const next = { ...s, [p.step]: 'done' as StepState };
        const i = STEPS.indexOf(p.step as (typeof STEPS)[number]);
        if (i >= 0 && i + 1 < STEPS.length) next[STEPS[i + 1]] = 'running';
        stepIdx.current = i + 1;
        return next;
      });
      setLogs((l) => [...l, { step: p.step, output: p.output }]);
      if (p.done) {
        setActive(false);
        toast('Deployment complete', 'success');
      }
    };
    const onError = (p: { serverId: number; message: string }) => {
      if (p.serverId !== serverId) return;
      setStates((s) => ({ ...s, [STEPS[stepIdx.current] ?? STEPS[0]]: 'error' }));
      setActive(false);
      toast(p.message, 'error');
    };

    socket.on('deploy:log', onLog);
    socket.on('deploy:error', onError);
    return () => {
      socket.off('deploy:log', onLog);
      socket.off('deploy:error', onError);
    };
  }, [serverId, socket, toast]);

  const start = () => {
    setStates({ [STEPS[0]]: 'running' });
    setLogs([]);
    stepIdx.current = 0;
    setActive(true);
    trigger.mutate(
      { serverId, branch: branch.trim() || undefined, dir: dir.trim() || undefined },
      { onError: (e) => { setActive(false); toast((e as Error).message, 'error'); } }
    );
  };

  const icon = (st?: StepState) =>
    st === 'done' ? '✓' : st === 'error' ? '✗' : st === 'running' ? '⏳' : '○';
  const color = (st?: StepState) =>
    st === 'done' ? 'text-success' : st === 'error' ? 'text-danger'
      : st === 'running' ? 'text-warn' : 'text-muted';

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerClassName="p-4 gap-4">
      <View className="gap-1.5">
        <Text className="text-sm font-medium text-text">Branch</Text>
        <TextInput
          value={branch}
          onChangeText={setBranch}
          autoCapitalize="none"
          placeholder="main"
          placeholderTextColor="#737373"
          className="rounded-lg border border-border bg-surface px-3 py-3 text-text"
        />
      </View>
      <View className="gap-1.5">
        <Text className="text-sm font-medium text-text">Directory (optional)</Text>
        <TextInput
          value={dir}
          onChangeText={setDir}
          autoCapitalize="none"
          placeholder="/var/www/myapp"
          placeholderTextColor="#737373"
          className="rounded-lg border border-border bg-surface px-3 py-3 text-text"
        />
      </View>

      <Pressable
        onPress={start}
        disabled={active}
        className={`rounded-xl px-4 py-3 ${active ? 'bg-accent/50' : 'bg-accent'}`}
      >
        <Text className="text-center font-semibold text-white">
          {active ? 'Deploying…' : 'Deploy'}
        </Text>
      </Pressable>

      <Text className="mt-2 text-xs uppercase tracking-wide text-muted">Pipeline</Text>
      <View className="gap-3">
        {STEPS.map((step) => (
          <View key={step} className="flex-row items-center gap-3">
            <Text className={`w-5 text-center text-lg ${color(states[step])}`}>
              {icon(states[step])}
            </Text>
            <Text className={`${color(states[step])}`}>{step}</Text>
          </View>
        ))}
      </View>

      {logs.length ? (
        <View className="mt-2 gap-2">
          <Text className="text-xs uppercase tracking-wide text-muted">Output</Text>
          {logs.map((l, i) => (
            <View key={`${l.step}-${i}`} className="rounded-lg border border-border bg-surface p-3">
              <Text className="mb-1 text-xs font-semibold text-text">{l.step}</Text>
              <Text className="font-mono text-xs text-muted" selectable>
                {l.output || '(no output)'}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
