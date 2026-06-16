import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAiChat, useAnalyzeServer } from '../../src/api/ai';
import { useExec } from '../../src/api/ssh';
import { useToast } from '../../src/components/Toast';
import type { AiAnalysis } from '../../src/types/contract';

interface ChatMsg {
  role: 'user' | 'ai';
  text: string;
}

export default function AiScreen() {
  const params = useLocalSearchParams<{ serverId?: string }>();
  const serverId = params.serverId ? Number(params.serverId) : undefined;

  const analyze = useAnalyzeServer();
  const chat = useAiChat();
  const exec = useExec();
  const toast = useToast();

  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');

  const runAnalyze = () => {
    if (!serverId) return toast('Open AI from a server to analyze', 'info');
    analyze.mutate(serverId, {
      onSuccess: (a) => setAnalysis(a),
      onError: (e) => toast((e as Error).message, 'error'),
    });
  };

  // Never auto-execute: always confirm first.
  const confirmExecute = (command: string) => {
    if (!serverId) return toast('No server selected', 'info');
    Alert.alert('Run command?', command, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Run',
        style: 'destructive',
        onPress: () =>
          exec.mutate(
            { serverId, command },
            {
              onSuccess: (r) =>
                toast(r.code === 0 ? 'Command ran successfully' : `Exited ${r.code}`,
                  r.code === 0 ? 'success' : 'error'),
              onError: (e) => toast((e as Error).message, 'error'),
            }
          ),
      },
    ]);
  };

  const send = () => {
    const text = input.trim();
    if (!text) return;
    setMessages((m) => [...m, { role: 'user', text }]);
    setInput('');
    chat.mutate(
      { message: text, serverId },
      {
        onSuccess: (r) => setMessages((m) => [...m, { role: 'ai', text: r.reply }]),
        onError: (e) => toast((e as Error).message, 'error'),
      }
    );
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
        {/* Analyze */}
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
              <View>
                <Text className="text-xs uppercase tracking-wide text-muted">
                  Recommended command
                </Text>
                <Text className="mt-1 font-mono text-xs text-text" selectable>
                  {analysis.command}
                </Text>
                <Pressable
                  onPress={() => confirmExecute(analysis.command!)}
                  disabled={exec.isPending}
                  className="mt-2 self-start rounded-lg border border-warn/50 bg-warn/10 px-4 py-2"
                >
                  <Text className="text-sm font-medium text-warn">
                    {exec.isPending ? 'Running…' : 'Execute (confirm first)'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Chat */}
        <Text className="mt-2 text-xs uppercase tracking-wide text-muted">Chat</Text>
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
