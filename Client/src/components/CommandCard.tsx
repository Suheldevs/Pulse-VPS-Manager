import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import type { CommandTemplateDTO } from '../types/contract';

export function CommandCard({
  command,
  running,
  disabled,
  onRun,
}: {
  command: CommandTemplateDTO;
  running?: boolean;
  disabled?: boolean;
  onRun: () => void;
}) {
  return (
    <View className="rounded-xl border border-border bg-surface p-4">
      <Text className="text-base font-semibold text-text">{command.name}</Text>
      <Text className="mt-1 font-mono text-xs text-muted" numberOfLines={1}>
        {command.command}
      </Text>
      <Pressable
        onPress={onRun}
        disabled={disabled || running}
        className={`mt-3 self-start rounded-lg px-4 py-2 ${
          disabled || running ? 'bg-accent/50' : 'bg-accent'
        }`}
      >
        {running ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text className="text-sm font-medium text-white">Run</Text>
        )}
      </Pressable>
    </View>
  );
}
