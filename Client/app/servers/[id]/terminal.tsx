import { useEffect } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTerminal } from '../../../src/components/TerminalWebView';
import { KeyRow } from '../../../src/components/KeyRow';

export default function TerminalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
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
      <View className="flex-1" onLayout={refit}>
        {node}
      </View>
      <KeyRow onKey={sendKey} />
    </KeyboardAvoidingView>
  );
}
