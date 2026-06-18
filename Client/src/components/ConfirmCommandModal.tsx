import { Modal, Pressable, Text, View } from 'react-native';

export interface ConfirmCommandModalProps {
  visible: boolean;
  command: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Blocking confirmation for destructive (🔴) commands. */
export function ConfirmCommandModal({ visible, command, onCancel, onConfirm }: ConfirmCommandModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View className="flex-1 items-center justify-center bg-black/60 p-6">
        <View className="w-full gap-3 rounded-2xl border border-danger/40 bg-surface p-5">
          <Text className="text-lg font-semibold text-danger">⚠️ Dangerous Action</Text>
          <Text className="text-sm text-muted">You are about to execute:</Text>
          <View className="rounded-lg border border-border bg-bg p-3">
            <Text className="font-mono text-xs text-text" selectable>
              {command}
            </Text>
          </View>
          <Text className="text-sm text-danger">This action may be irreversible.</Text>
          <View className="mt-2 flex-row gap-3">
            <Pressable
              onPress={onCancel}
              className="flex-1 rounded-xl border border-border bg-bg px-4 py-3"
            >
              <Text className="text-center font-medium text-text">Cancel</Text>
            </Pressable>
            <Pressable onPress={onConfirm} className="flex-1 rounded-xl bg-danger px-4 py-3">
              <Text className="text-center font-semibold text-white">Confirm</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
