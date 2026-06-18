import { Pressable, Text, View } from 'react-native';
import { classifyCommand, RISK_COLORS } from '../lib/commandRisk';
import type { CommandRisk } from '../types/contract';

interface Props {
  command: string;
  description?: string;
  /** Server-provided risk; falls back to the local classifier. */
  risk?: CommandRisk;
  onRun: (command: string) => void;
  disabled?: boolean;
}

/**
 * A suggested command rendered as a tappable card. Colour reflects risk
 * (🟢 safe / 🟡 caution / 🔴 danger). The runner handles confirmation on tap.
 */
export function CommandButton({ command, description, risk, onRun, disabled }: Props) {
  const level = risk ?? classifyCommand(command);
  const c = RISK_COLORS[level];

  return (
    <View className="gap-2 rounded-xl border border-border bg-surface p-3">
      {description ? <Text className="text-sm text-text">{description}</Text> : null}
      <View className="rounded-lg border border-border bg-bg px-3 py-2">
        <Text className="font-mono text-xs text-text" selectable>
          {command}
        </Text>
      </View>
      <View className="flex-row items-center justify-between">
        <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${c.bg}22` }}>
          <Text className="text-[10px] font-semibold" style={{ color: c.bg }}>
            {c.label.toUpperCase()}
          </Text>
        </View>
        <Pressable
          disabled={disabled}
          onPress={() => onRun(command)}
          className="rounded-lg px-4 py-2"
          style={{ backgroundColor: disabled ? `${c.bg}80` : c.bg }}
        >
          <Text className="text-sm font-semibold text-white">Run Command</Text>
        </Pressable>
      </View>
    </View>
  );
}
