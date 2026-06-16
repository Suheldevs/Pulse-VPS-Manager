import { router } from 'expo-router';
import { useCreateServer } from '../../src/api/servers';
import { ServerForm, type ServerFormValues } from '../../src/components/ServerForm';
import { useToast } from '../../src/components/Toast';

export default function NewServerScreen() {
  const create = useCreateServer();
  const toast = useToast();

  const onSubmit = (values: ServerFormValues) => {
    create.mutate(
      {
        name: values.name,
        host: values.host,
        port: Number(values.port),
        username: values.username,
        password: values.password,
        environment: values.environment,
      },
      {
        onSuccess: () => {
          toast('Server added', 'success');
          router.back(); // back to list; useCreateServer invalidates the query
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
