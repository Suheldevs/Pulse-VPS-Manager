import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { FormField } from './FormField';
import type { Environment } from '../types/contract';

export interface ServerFormValues {
  name: string;
  host: string;
  port: string; // kept as string in the form, coerced on submit
  username: string;
  password: string;
  rememberPassword: boolean;
  environment: Environment;
}

const ENVIRONMENTS: Environment[] = ['PRODUCTION', 'STAGING', 'DEVELOPMENT'];

interface Props {
  mode: 'create' | 'edit';
  defaultValues?: Partial<ServerFormValues>;
  submitting?: boolean;
  errorMessage?: string;
  onSubmit: (values: ServerFormValues) => void;
}

export function ServerForm({ mode, defaultValues, submitting, errorMessage, onSubmit }: Props) {
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ServerFormValues>({
    defaultValues: {
      name: '',
      host: '',
      port: '22',
      username: '',
      password: '',
      rememberPassword: true,
      environment: 'PRODUCTION',
      ...defaultValues,
    },
  });

  const env = watch('environment');
  const rememberPassword = watch('rememberPassword');

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerClassName="p-4 gap-4">
      <FormField
        control={control}
        name="name"
        label="Name"
        placeholder="My VPS"
        autoCapitalize="none"
        rules={{ required: 'Name is required' }}
        error={errors.name?.message}
      />
      <FormField
        control={control}
        name="host"
        label="Host"
        placeholder="203.0.113.5 or example.com"
        autoCapitalize="none"
        keyboardType="url"
        rules={{ required: 'Host is required' }}
        error={errors.host?.message}
      />
      <FormField
        control={control}
        name="port"
        label="Port"
        placeholder="22"
        keyboardType="number-pad"
        rules={{
          required: 'Port is required',
          validate: (v: string) => {
            const n = Number(v);
            return (Number.isInteger(n) && n >= 1 && n <= 65535) || 'Port must be 1–65535';
          },
        }}
        error={errors.port?.message}
      />
      <FormField
        control={control}
        name="username"
        label="Username"
        placeholder="root"
        autoCapitalize="none"
        rules={{ required: 'Username is required' }}
        error={errors.username?.message}
      />
      <FormField
        control={control}
        name="password"
        label={mode === 'edit' ? 'Password (leave blank to keep)' : 'Password'}
        placeholder="••••••••"
        secureTextEntry
        autoCapitalize="none"
        rules={mode === 'create' ? { required: 'Password is required' } : undefined}
        error={errors.password?.message}
      />

      <Pressable
        onPress={() => setValue('rememberPassword', !rememberPassword)}
        className="flex-row items-center gap-3 rounded-lg border border-border bg-surface px-3 py-3"
      >
        <View
          className={`h-5 w-5 items-center justify-center rounded border ${
            rememberPassword ? 'border-accent bg-accent' : 'border-border bg-bg'
          }`}
        >
          {rememberPassword ? <Text className="text-xs font-bold text-white">✓</Text> : null}
        </View>
        <View className="flex-1">
          <Text className="text-sm font-medium text-text">Remember password</Text>
          <Text className="text-xs text-muted">
            {rememberPassword
              ? 'Stored securely so you stay connected.'
              : "Not saved — you'll be asked for it each session."}
          </Text>
        </View>
      </Pressable>

      <View className="gap-1.5">
        <Text className="text-sm font-medium text-text">Environment</Text>
        <View className="flex-row gap-2">
          {ENVIRONMENTS.map((e) => (
            <Pressable
              key={e}
              onPress={() => setValue('environment', e)}
              className={`flex-1 rounded-lg border px-2 py-2 ${
                env === e ? 'border-accent bg-accent/20' : 'border-border bg-surface'
              }`}
            >
              <Text
                className={`text-center text-xs ${env === e ? 'text-text' : 'text-muted'}`}
              >
                {e}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {errorMessage ? <Text className="text-sm text-danger">{errorMessage}</Text> : null}

      <Pressable
        disabled={submitting}
        onPress={handleSubmit(onSubmit)}
        className={`mt-2 rounded-xl px-4 py-3 ${submitting ? 'bg-accent/50' : 'bg-accent'}`}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text className="text-center font-semibold text-white">
            {mode === 'create' ? 'Add Server' : 'Save Changes'}
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}
