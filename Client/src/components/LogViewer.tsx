import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSocket } from '../socket/SocketProvider';
import { getVpsPassword } from '../lib/vpsPasswords';
import type { LogType } from '../types/contract';

const LOG_TYPES: LogType[] = ['pm2', 'nginx', 'system'];
const MAX_LINES = 1000;

interface LogLine {
  key: string;
  line: string;
}

/**
 * Reusable realtime log stream. Subscribes via Socket.IO logs:* events,
 * switches log type, auto-scrolls, and can clear. Does not change the contract.
 */
export function LogViewer({ serverId }: { serverId: number }) {
  const socket = useSocket();
  const [logType, setLogType] = useState<LogType>('pm2');
  const [lines, setLines] = useState<LogLine[]>([]);
  const [connected, setConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const listRef = useRef<FlatList<LogLine>>(null);
  const seq = useRef(0);

  // (Re)subscribe whenever the selected log type changes.
  useEffect(() => {
    setLines([]);
    setConnected(false);
    seq.current = 0;

    const onData = (p: { serverId: number; logType: LogType; line: string }) => {
      if (p.serverId !== serverId || p.logType !== logType) return;
      setConnected(true);
      setLines((prev) => {
        const next = [...prev, { key: `${seq.current++}`, line: p.line }];
        return next.length > MAX_LINES ? next.slice(next.length - MAX_LINES) : next;
      });
    };

    socket.on('logs:data', onData);
    socket.emit('logs:subscribe', { serverId, logType, password: getVpsPassword(serverId) });

    return () => {
      socket.off('logs:data', onData);
      socket.emit('logs:unsubscribe', { serverId });
    };
  }, [serverId, logType, socket]);

  useEffect(() => {
    if (autoScroll && lines.length) listRef.current?.scrollToEnd({ animated: false });
  }, [lines, autoScroll]);

  return (
    <View className="flex-1 bg-bg">
      {/* type selector */}
      <View className="flex-row gap-2 border-b border-border bg-bg px-3 py-2">
        {LOG_TYPES.map((t) => (
          <Pressable
            key={t}
            onPress={() => setLogType(t)}
            className={`rounded-md border px-3 py-1.5 ${
              logType === t ? 'border-accent bg-accent/20' : 'border-border bg-surface'
            }`}
          >
            <Text className={`text-xs uppercase ${logType === t ? 'text-text' : 'text-muted'}`}>
              {t}
            </Text>
          </Pressable>
        ))}
        <View className="flex-1" />
        <Pressable
          onPress={() => setLines([])}
          className="rounded-md border border-border bg-surface px-3 py-1.5"
        >
          <Text className="text-xs text-muted">Clear</Text>
        </Pressable>
      </View>

      {lines.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <Text className="text-muted">{connected ? 'Waiting for logs…' : 'Connecting…'}</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={lines}
          keyExtractor={(l) => l.key}
          contentContainerClassName="p-3"
          onScrollBeginDrag={() => setAutoScroll(false)}
          renderItem={({ item }) => (
            <Text className="font-mono text-xs leading-5 text-text" selectable>
              {item.line}
            </Text>
          )}
        />
      )}

      {!autoScroll ? (
        <Pressable
          onPress={() => {
            setAutoScroll(true);
            listRef.current?.scrollToEnd({ animated: true });
          }}
          className="absolute bottom-4 self-center rounded-full bg-accent px-4 py-2"
        >
          <Text className="text-xs font-medium text-white">↓ Resume autoscroll</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
