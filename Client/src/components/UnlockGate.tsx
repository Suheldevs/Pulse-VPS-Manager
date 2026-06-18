import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { useServer } from '../api/servers';
import { setVpsPassword, useHasVpsPassword } from '../lib/vpsPasswords';

/**
 * Wraps a screen that needs an SSH connection. If the server's password isn't
 * remembered and hasn't been supplied this session, it renders a password prompt
 * instead of the children. Once unlocked, the password lives in memory for the
 * session and every SSH request/socket for this server picks it up.
 */
export function UnlockGate({ serverId, children }: { serverId: number; children: ReactNode }) {
  const { data: server, isLoading } = useServer(serverId);
  const hasPassword = useHasVpsPassword(serverId);

  if (isLoading || !server) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#5e6ad2" />
      </View>
    );
  }

  if (server.rememberPassword || hasPassword) return <>{children}</>;

  return <PasswordPrompt serverId={serverId} name={server.name} />;
}

/** Password entry form for a server whose password isn't stored. */
export function PasswordPrompt({
  serverId,
  name,
  compact,
}: {
  serverId: number;
  name: string;
  compact?: boolean;
}) {
  const [password, setPassword] = useState('');
  const unlock = () => {
    if (password) setVpsPassword(serverId, password);
  };

  return (
    <View
      className={
        compact
          ? 'gap-3 rounded-xl border border-border bg-surface p-4'
          : 'flex-1 items-center justify-center gap-4 bg-bg p-6'
      }
    >
      <Text className={compact ? 'text-sm font-semibold text-text' : 'text-lg font-semibold text-text'}>
        🔒 {compact ? 'Locked' : `Unlock “${name}”`}
      </Text>
      <Text className={`text-sm text-muted ${compact ? '' : 'text-center'}`}>
        This server's password isn't saved. Enter it for this session.
      </Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoFocus={!compact}
        placeholder="SSH password"
        placeholderTextColor="#737373"
        onSubmitEditing={unlock}
        className="w-full rounded-lg border border-border bg-bg px-3 py-3 text-text"
      />
      <Pressable
        disabled={!password}
        onPress={unlock}
        className={`w-full rounded-xl px-4 py-3 ${password ? 'bg-accent' : 'bg-accent/50'}`}
      >
        <Text className="text-center font-semibold text-white">Unlock</Text>
      </Pressable>
    </View>
  );
}
