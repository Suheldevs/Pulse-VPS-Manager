import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useCreateServer } from '../../src/api/servers';
import { api } from '../../src/api/client';
import { ServerForm, type ServerFormValues } from '../../src/components/ServerForm';
import { useToast } from '../../src/components/Toast';
import { setVpsPassword } from '../../src/lib/vpsPasswords';
import { requestAndRegister } from '../../src/notifications/push';

export default function NewServerScreen() {
  const create = useCreateServer();
  const toast = useToast();

  // Ask to enable notifications for the freshly connected server.
  const promptNotifications = (serverId: number) => {
    Alert.alert(
      'Enable notifications?',
      'Get alerts when this server goes offline, hits high CPU/RAM/disk, or finishes a deploy.',
      [
        { text: 'Not now', style: 'cancel', onPress: () => router.back() },
        {
          text: 'Enable',
          onPress: async () => {
            try {
              const ok = await requestAndRegister();
              if (ok) await api.put(`/notifications/subscription/${serverId}`, { enabled: true });
            } catch {
              /* non-fatal */
            }
            router.back();
          },
        },
      ]
    );
  };

  const onSubmit = (values: ServerFormValues) => {
    create.mutate(
      {
        name: values.name,
        host: values.host,
        port: Number(values.port),
        username: values.username,
        password: values.password,
        rememberPassword: values.rememberPassword,
        environment: values.environment,
      },
      {
        onSuccess: (server) => {
          // Not remembered: keep the just-entered password for this session so the
          // user isn't immediately asked again.
          if (!values.rememberPassword) setVpsPassword(server.id, values.password);
          toast('Server added', 'success');
          promptNotifications(server.id);
        },
        onError: (e) => toast((e as Error).message, 'error'),
      }
    );
  };

  return (
    <ServerForm
      mode="create"
      submitting={create.isPending}
      errorMessage={create.isError ? (create.error as Error).message : undefined}
      onSubmit={onSubmit}
    />
  );
}
