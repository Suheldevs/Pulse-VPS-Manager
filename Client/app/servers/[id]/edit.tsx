import { ActivityIndicator, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useServer, useUpdateServer } from '../../../src/api/servers';
import { ServerForm, type ServerFormValues } from '../../../src/components/ServerForm';
import { useToast } from '../../../src/components/Toast';
import { clearVpsPassword, setVpsPassword } from '../../../src/lib/vpsPasswords';

export default function EditServerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  const { data: server, isLoading } = useServer(serverId);
  const update = useUpdateServer(serverId);
  const toast = useToast();

  if (isLoading || !server) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#5e6ad2" />
      </View>
    );
  }

  const onSubmit = (values: ServerFormValues) => {
    update.mutate(
      {
        name: values.name,
        host: values.host,
        port: Number(values.port),
        username: values.username,
        rememberPassword: values.rememberPassword,
        environment: values.environment,
        // only send password if the user typed a new one
        ...(values.password ? { password: values.password } : {}),
      },
      {
        onSuccess: () => {
          // Keep the session store consistent with the new "remember" choice.
          if (values.rememberPassword) {
            clearVpsPassword(serverId);
          } else if (values.password) {
            setVpsPassword(serverId, values.password);
          }
          toast('Server updated', 'success');
          router.back();
        },
        onError: (e) => toast((e as Error).message, 'error'),
      }
    );
  };

  return (
    <>
      <Text className="px-4 pt-3 text-xs text-muted">Editing “{server.name}”</Text>
      <ServerForm
        mode="edit"
        defaultValues={{
          name: server.name,
          host: server.host,
          port: String(server.port),
          username: server.username,
          rememberPassword: server.rememberPassword,
          environment: server.environment,
        }}
        submitting={update.isPending}
        errorMessage={update.isError ? (update.error as Error).message : undefined}
        onSubmit={onSubmit}
      />
    </>
  );
}
