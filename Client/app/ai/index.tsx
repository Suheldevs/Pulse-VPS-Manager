import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAiChat, useAnalyzeServer, useChatHistory, useClearChatHistory } from '../../src/api/ai';
import { useToast } from '../../src/components/Toast';
import { CommandButton } from '../../src/components/CommandButton';
import { useCommandRunner } from '../../src/components/CommandRunner';
import type { AiAnalysis, AiCommand, ExecResult } from '../../src/types/contract';

interface ChatMsg {
  role: 'user' | 'ai';
  text: string;
}

export default function AiScreen() {
  const params = useLocalSearchParams<{ serverId?: string }>();
  const serverId = params.serverId ? Number(params.serverId) : undefined;

  const analyze = useAnalyzeServer();
  const chat = useAiChat(serverId);
  const { data: history } = useChatHistory(serverId);
  const clearHistory = useClearChatHistory(serverId ?? -1);
  const runner = useCommandRunner();
  const toast = useToast();

  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  // Commands attached to the most recent AI reply (not persisted to history).
  const [commands, setCommands] = useState<AiCommand[]>([]);
  const [input, setInput] = useState('');

  // Seed/refresh the conversation from persisted history (server's source of truth).
  useEffect(() => {
    if (history) setMessages(history.map((m) => ({ role: m.role, text: m.content })));
  }, [history]);

  const sendMessage = (text: string) => {
    // Optimistically show the user's message; both branches reconcile after.
    setMessages((m) => [...m, { role: 'user', text }]);
    setCommands([]);
    chat.mutate(
      { message: text },
      {
        onSuccess: (r) => {
          setCommands(r.commands ?? []);
          // Server chat persists the turn → history refetch reseeds messages.
          // No-server chat isn't persisted, so append the reply locally.
          if (!serverId) setMessages((m) => [...m, { role: 'ai', text: r.reply }]);
        },
        onError: (e) => {
          // Roll back the optimistic user bubble.
          setMessages((m) => m.slice(0, -1));
          toast((e as Error).message, 'error');
        },
      }
    );
  };

  const send = () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    sendMessage(text);
  };

  const runAnalyze = () => {
    if (!serverId) return toast('Open AI from a server to analyze', 'info');
    analyze.mutate(serverId, {
      onSuccess: (a) => setAnalysis(a),
      onError: (e) => toast((e as Error).message, 'error'),
    });
  };

  // Run a suggested command; feed the result back so the AI proposes the next step.
  const runCommand = (cmd: string) => {
    if (!serverId) return;
    setCommands([]); // clear current suggestions; the follow-up reply brings new ones
    runner.run(serverId, cmd, {
      onResult: (command: string, result: ExecResult) => {
        const out = `${result.stdout}${result.stderr ? `\n${result.stderr}` : ''}`.slice(0, 2000);
        sendMessage(
          `I ran \`${command}\` (exit ${result.code}). Output:\n${out || '(no output)'}\n\nWhat's the next step?`
        );
      },
    });
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
        <Pressable
          onPress={runAnalyze}
          disabled={analyze.isPending}
          className={`rounded-xl px-4 py-3 ${analyze.isPending ? 'bg-accent/50' : 'bg-accent'}`}
        >
          {analyze.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-center font-semibold text-white">Analyze Server Health</Text>
          )}
        </Pressable>

        {analysis ? (
          <View className="gap-3 rounded-xl border border-border bg-surface p-4">
            <View>
              <Text className="text-xs uppercase tracking-wide text-muted">Issue</Text>
              <Text className="mt-1 text-text">{analysis.issue}</Text>
            </View>
            <View>
              <Text className="text-xs uppercase tracking-wide text-muted">Suggestion</Text>
              <Text className="mt-1 text-text">{analysis.suggestion}</Text>
            </View>
            {analysis.command ? (
              <CommandButton
                command={analysis.command}
                risk={analysis.risk}
                description="Recommended fix"
                onRun={runCommand}
                disabled={!serverId}
              />
            ) : null}
          </View>
        ) : null}

        {/* Chat */}
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="text-xs uppercase tracking-wide text-muted">Chat</Text>
          {serverId && messages.length ? (
            <Pressable onPress={() => clearHistory.mutate()}>
              <Text className="text-xs text-muted">Clear</Text>
            </Pressable>
          ) : null}
        </View>

        {messages.map((m, i) => (
          <View
            key={i}
            className={`max-w-[85%] rounded-xl px-3 py-2 ${
              m.role === 'user' ? 'self-end bg-accent' : 'self-start border border-border bg-surface'
            }`}
          >
            <Text className={m.role === 'user' ? 'text-white' : 'text-text'}>{m.text}</Text>
          </View>
        ))}

        {chat.isPending ? <ActivityIndicator color="#5e6ad2" /> : null}

        {/* Suggested command buttons from the latest reply */}
        {commands.map((c, i) => (
          <CommandButton
            key={`${c.cmd}-${i}`}
            command={c.cmd}
            description={c.description}
            risk={c.risk}
            onRun={runCommand}
            disabled={!serverId}
          />
        ))}
      </ScrollView>

      <View className="flex-row items-center gap-2 border-t border-border bg-bg p-3">
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask about this server…"
          placeholderTextColor="#737373"
          className="flex-1 rounded-lg border border-border bg-surface px-3 py-2.5 text-text"
          onSubmitEditing={send}
        />
        <Pressable onPress={send} className="rounded-lg bg-accent px-4 py-2.5">
          <Text className="font-medium text-white">Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
