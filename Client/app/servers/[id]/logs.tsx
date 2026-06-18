import { useLocalSearchParams } from 'expo-router';
import { LogViewer } from '../../../src/components/LogViewer';
import { UnlockGate } from '../../../src/components/UnlockGate';

export default function LogsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  return (
    <UnlockGate serverId={serverId}>
      <LogViewer serverId={serverId} />
    </UnlockGate>
  );
}
