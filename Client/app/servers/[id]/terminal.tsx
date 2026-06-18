import { useEffect } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTerminal } from '../../../src/components/TerminalWebView';
import { KeyRow } from '../../../src/components/KeyRow';
import { UnlockGate } from '../../../src/components/UnlockGate';

export default function TerminalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);

  return (
    <UnlockGate serverId={serverId}>
      <TerminalView serverId={serverId} />
    </UnlockGate>
  );
}

function TerminalView({ serverId }: { serverId: number }) {
  const { node, sendKey, refit } = useTerminal(serverId);

  // Re-fit xterm when the Android soft keyboard shows/hides.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', refit);
    const hide = Keyboard.addListener('keyboardDidHide', refit);
    return () => {
      show.remove();
      hide.remove();
    };
  }, [refit]);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="border-b border-warn/40 bg-warn/10 px-3 py-1.5">
        <Text className="text-[11px] text-warn">
          ⚠️ Live shell — commands run immediately. Destructive ones are confirmed best-effort only.
        </Text>
      </View>
      <View className="flex-1" onLayout={refit}>
        {node}
      </View>
      <KeyRow onKey={sendKey} />
    </KeyboardAvoidingView>
  );
}
