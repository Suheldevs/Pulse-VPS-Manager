import { useMemo, useState } from 'react';
import { SectionList, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useCommands, useRunCommand } from '../../src/api/commands';
import { CommandCard } from '../../src/components/CommandCard';
import { CommandOutput } from '../../src/components/CommandOutput';
import { EmptyState, ErrorState, Loading } from '../../src/components/States';
import { useToast } from '../../src/components/Toast';
import { useCommandRunner } from '../../src/components/CommandRunner';
import { classifyCommand } from '../../src/lib/commandRisk';
import type { CommandTemplateDTO, ExecResult } from '../../src/types/contract';

export default function CommandsScreen() {
  const params = useLocalSearchParams<{ serverId?: string }>();
  const serverId = params.serverId ? Number(params.serverId) : undefined;

  const { data, isLoading, isError, error } = useCommands(serverId);
  const run = useRunCommand();
  const runner = useCommandRunner();
  const toast = useToast();

  const [runningId, setRunningId] = useState<number | null>(null);
  const [output, setOutput] = useState<{ title: string; result: ExecResult } | null>(null);

  const sections = useMemo(() => {
    const byCat = new Map<string, CommandTemplateDTO[]>();
    for (const c of data ?? []) {
      const list = byCat.get(c.category) ?? [];
      list.push(c);
      byCat.set(c.category, list);
    }
    return [...byCat.entries()].map(([title, items]) => ({ title, data: items }));
  }, [data]);

  const execTemplate = (cmd: CommandTemplateDTO, confirmed: boolean) => {
    setRunningId(cmd.id);
    run.mutate(
      { id: cmd.id, serverId: serverId!, confirmed },
      {
        onSuccess: (result) => {
          setOutput({ title: cmd.name, result });
          toast(
            result.code === 0 ? 'Command finished' : `Exited ${result.code}`,
            result.code === 0 ? 'success' : 'error'
          );
        },
        onError: (e) => toast((e as Error).message, 'error'),
        onSettled: () => setRunningId(null),
      }
    );
  };

  const onRun = (cmd: CommandTemplateDTO) => {
    if (!serverId) {
      toast('Open Commands from a server to run', 'info');
      return;
    }
    // Destructive templates require confirmation before running.
    if (classifyCommand(cmd.command) === 'danger') {
      runner.confirm(cmd.command, () => execTemplate(cmd, true));
    } else {
      execTemplate(cmd, false);
    }
  };

  if (isLoading) return <Loading label="Loading commands…" />;
  if (isError) return <ErrorState message={(error as Error).message} />;
  if (data && data.length === 0) {
    return <EmptyState icon="⌘" title="No command templates" hint="Seed defaults or create one." />;
  }

  return (
    <View className="flex-1 bg-bg">
      {!serverId ? (
        <Text className="px-4 pt-3 text-xs text-warn">
          Viewing templates only. Open Commands from a server to run them.
        </Text>
      ) : null}
      <SectionList
        sections={sections}
        keyExtractor={(c) => String(c.id)}
        contentContainerClassName="p-4 gap-3"
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text className="mb-1 mt-2 text-xs uppercase tracking-wide text-muted">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <CommandCard
            command={item}
            running={runningId === item.id}
            disabled={!serverId || (runningId !== null && runningId !== item.id)}
            onRun={() => onRun(item)}
          />
        )}
        ListEmptyComponent={
          <Text className="mt-20 text-center text-muted">No command templates yet.</Text>
        }
      />

      <CommandOutput
        visible={output !== null}
        title={output?.title ?? ''}
        result={output?.result ?? null}
        onClose={() => setOutput(null)}
      />
    </View>
  );
}
