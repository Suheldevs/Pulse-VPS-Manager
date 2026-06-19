import '../global.css';
import '../src/notifications/background'; // registers FCM background handler at load
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Link, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '../src/lib/queryClient';
import { SocketProvider } from '../src/socket/SocketProvider';
import { ToastProvider } from '../src/components/Toast';
import { ConnectivityProvider } from '../src/components/ConnectivityProvider';
import { AuthProvider, useAuth } from '../src/auth/AuthProvider';
import { AuthGate } from '../src/auth/AuthGate';
import { CommandRunnerProvider } from '../src/components/CommandRunner';
import { createChannels, setupForegroundHandler } from '../src/notifications/push';

function HeaderLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} asChild>
      <Pressable hitSlop={8}>
        <Text className="text-accent text-base">{label}</Text>
      </Pressable>
    </Link>
  );
}

function LogoutButton() {
  const { logout } = useAuth();
  return (
    <Pressable hitSlop={8} onPress={() => void logout()}>
      <Text className="text-base text-muted">Logout</Text>
    </Pressable>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <ConnectivityProvider>
              <StatusBar style="light" />
              <AuthGate>
                <SocketProvider>
                  <CommandRunnerProvider>
                    <AppStack />
                  </CommandRunnerProvider>
                </SocketProvider>
              </AuthGate>
            </ConnectivityProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function AppStack() {
  // Channels + foreground live-update handling once the authed app mounts.
  useEffect(() => {
    void createChannels();
    const unsub = setupForegroundHandler();
    return unsub;
  }, []);

  return (
    <Stack
              screenOptions={{
                headerStyle: { backgroundColor: '#0a0a0a' },
                headerTitleStyle: { color: '#ededed' },
                headerTintColor: '#5e6ad2',
                contentStyle: { backgroundColor: '#0a0a0a' },
              }}
            >
              <Stack.Screen
                name="index"
                options={{
                  title: 'Pulse · Servers',
                  headerLeft: () => <LogoutButton />,
                  headerRight: () => (
                    <View className="flex-row items-center gap-4">
                      <HeaderLink href="/activity" label="Activity" />
                      <HeaderLink href="/servers/new" label="+ Add" />
                    </View>
                  ),
                }}
              />
              <Stack.Screen name="servers/new" options={{ title: 'Add Server', presentation: 'modal' }} />
              <Stack.Screen name="servers/[id]/index" options={{ title: 'Server' }} />
              <Stack.Screen name="servers/[id]/edit" options={{ title: 'Edit Server', presentation: 'modal' }} />
              <Stack.Screen name="servers/[id]/terminal" options={{ title: 'Terminal' }} />
              <Stack.Screen name="servers/[id]/logs" options={{ title: 'Logs' }} />
              <Stack.Screen name="servers/[id]/deploy" options={{ title: 'Deploy' }} />
              <Stack.Screen name="servers/[id]/metrics" options={{ title: 'Graphs' }} />
              <Stack.Screen name="servers/[id]/inventory" options={{ title: 'Inventory' }} />
              <Stack.Screen name="servers/[id]/notifications" options={{ title: 'Notifications' }} />
              <Stack.Screen name="files/index" options={{ title: 'Files' }} />
              <Stack.Screen name="commands/index" options={{ title: 'Commands' }} />
              <Stack.Screen name="ai/index" options={{ title: 'AI Assistant' }} />
              <Stack.Screen name="activity/index" options={{ title: 'Activity' }} />
    </Stack>
  );
}
