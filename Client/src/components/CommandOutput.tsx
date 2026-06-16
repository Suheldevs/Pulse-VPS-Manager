import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import type { ExecResult } from '../types/contract';

export function CommandOutput({
  visible,
  title,
  result,
  onClose,
}: {
  visible: boolean;
  title: string;
  result: ExecResult | null;
  onClose: () => void;
}) {
  const failed = result != null && result.code !== 0 && result.code !== null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View className="max-h-[75%] rounded-t-2xl border-t border-border bg-bg p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-base font-semibold text-text" numberOfLines={1}>
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text className="text-accent">Close</Text>
            </Pressable>
          </View>

          {result ? (
            <>
              <Text className={`mb-2 text-xs ${failed ? 'text-danger' : 'text-success'}`}>
                exit code: {result.code ?? 'n/a'}
              </Text>
              <ScrollView className="rounded-lg border border-border bg-surface p-3">
                {result.stdout ? (
                  <Text className="font-mono text-xs text-text" selectable>
                    {result.stdout}
                  </Text>
                ) : null}
                {result.stderr ? (
                  <Text className="mt-2 font-mono text-xs text-danger" selectable>
                    {result.stderr}
                  </Text>
                ) : null}
                {!result.stdout && !result.stderr ? (
                  <Text className="font-mono text-xs text-muted">(no output)</Text>
                ) : null}
              </ScrollView>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
