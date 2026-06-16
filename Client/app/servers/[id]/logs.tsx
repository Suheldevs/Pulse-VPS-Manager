import { useLocalSearchParams } from 'expo-router';
import { LogViewer } from '../../../src/components/LogViewer';

export default function LogsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LogViewer serverId={Number(id)} />;
}
