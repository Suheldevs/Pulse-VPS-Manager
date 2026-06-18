import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from './AuthProvider';
import { useToast } from '../components/Toast';

export function LoginScreen() {
  const { login, register } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return toast('Enter email and password', 'info');
    setBusy(true);
    try {
      if (mode === 'login') await login(email.trim(), password);
      else await register(email.trim(), password);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="flex-1 justify-center gap-4 p-6">
        <Text className="text-center text-3xl font-bold text-text">Pulse</Text>
        <Text className="text-center text-sm text-muted">
          {mode === 'login' ? 'Sign in to manage your servers' : 'Create your account'}
        </Text>

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor="#737373"
          autoCapitalize="none"
          keyboardType="email-address"
          className="rounded-lg border border-border bg-surface px-3 py-3 text-text"
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password (min 8 chars)"
          placeholderTextColor="#737373"
          secureTextEntry
          autoCapitalize="none"
          onSubmitEditing={submit}
          className="rounded-lg border border-border bg-surface px-3 py-3 text-text"
        />

        <Pressable
          disabled={busy}
          onPress={submit}
          className={`rounded-xl px-4 py-3 ${busy ? 'bg-accent/50' : 'bg-accent'}`}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-center font-semibold text-white">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </Text>
          )}
        </Pressable>

        <Pressable onPress={() => setMode(mode === 'login' ? 'register' : 'login')}>
          <Text className="text-center text-sm text-muted">
            {mode === 'login'
              ? "No account? Register (first user becomes owner)"
              : 'Have an account? Sign in'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
