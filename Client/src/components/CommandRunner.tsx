import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { api } from '../api/client';
import { classifyCommand } from '../lib/commandRisk';
import { ConfirmCommandModal } from './ConfirmCommandModal';
import { useToast } from './Toast';
import type { ExecResult } from '../types/contract';

interface RunOptions {
  /** Called with the result after a successful run — used for step-by-step AI follow-up. */
  onResult?: (command: string, result: ExecResult) => void;
  /** Suppress the built-in result modal (caller renders output itself). */
  silent?: boolean;
}

interface CommandRunner {
  /** Classify → (confirm if danger) → execute on the server with trusted+confirmed flags. */
  run: (serverId: number, command: string, opts?: RunOptions) => void;
  /** Standalone destructive confirmation (e.g. the terminal) — no execution. */
  confirm: (command: string, onConfirm: () => void) => void;
  busy: boolean;
}

const Ctx = createContext<CommandRunner | null>(null);

export function CommandRunnerProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [pending, setPending] = useState<{ command: string; proceed: () => void } | null>(null);
  const [result, setResult] = useState<{ command: string; result: ExecResult } | null>(null);
  const [busy, setBusy] = useState(false);

  const execute = useCallback(
    async (serverId: number, command: string, confirmed: boolean, opts?: RunOptions) => {
      setBusy(true);
      try {
        const r = await api.post<ExecResult>(
          `/ssh/${serverId}/exec`,
          { command, trusted: true, confirmed },
          serverId
        );
        if (!opts?.silent) setResult({ command, result: r });
        opts?.onResult?.(command, r);
        if (r.code === 0) toast('Command ran', 'success');
        else toast(`Exited ${r.code}`, 'error');
      } catch (e) {
        toast((e as Error).message, 'error');
      } finally {
        setBusy(false);
      }
    },
    [toast]
  );

  const run = useCallback(
    (serverId: number, command: string, opts?: RunOptions) => {
      if (classifyCommand(command) === 'danger') {
        setPending({
          command,
          proceed: () => {
            setPending(null);
            void execute(serverId, command, true, opts);
          },
        });
      } else {
        void execute(serverId, command, false, opts);
      }
    },
    [execute]
  );

  const confirm = useCallback((command: string, onConfirm: () => void) => {
    setPending({
      command,
      proceed: () => {
        setPending(null);
        onConfirm();
      },
    });
  }, []);

  const value = useMemo<CommandRunner>(() => ({ run, confirm, busy }), [run, confirm, busy]);

  return (
    <Ctx.Provider value={value}>
      {children}

      <ConfirmCommandModal
        visible={!!pending}
        command={pending?.command ?? ''}
        onCancel={() => setPending(null)}
        onConfirm={() => pending?.proceed()}
      />

      {/* Result viewer */}
      <Modal visible={!!result} transparent animationType="slide" onRequestClose={() => setResult(null)}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="max-h-[70%] gap-3 rounded-t-2xl border-t border-border bg-surface p-4">
            <Text className="font-mono text-xs text-muted" numberOfLines={1}>
              $ {result?.command}
            </Text>
            <ScrollView className="rounded-lg border border-border bg-bg p-3">
              <Text className="font-mono text-xs text-text" selectable>
                {result?.result.stdout || '(no output)'}
                {result?.result.stderr ? `\n${result.result.stderr}` : ''}
              </Text>
            </ScrollView>
            <Text className="text-xs text-muted">Exit code: {result?.result.code ?? '?'}</Text>
            <Pressable onPress={() => setResult(null)} className="rounded-xl bg-accent px-4 py-3">
              <Text className="text-center font-semibold text-white">Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {busy ? (
        <View className="absolute bottom-6 self-center rounded-full bg-black/70 px-4 py-2">
          <View className="flex-row items-center gap-2">
            <ActivityIndicator color="#fff" size="small" />
            <Text className="text-xs text-white">Running…</Text>
          </View>
        </View>
      ) : null}
    </Ctx.Provider>
  );
}

export function useCommandRunner(): CommandRunner {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCommandRunner must be used within <CommandRunnerProvider>');
  return ctx;
}
