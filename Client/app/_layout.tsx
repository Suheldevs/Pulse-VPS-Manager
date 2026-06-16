import '../global.css';
import { Pressable, Text, View } from 'react-native';
import { Link, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '../src/lib/queryClient';
import { SocketProvider } from '../src/socket/SocketProvider';
import { ToastProvider } from '../src/components/Toast';

function HeaderLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} asChild>
      <Pressable hitSlop={8}>
        <Text className="text-accent text-base">{label}</Text>
      </Pressable>
    </Link>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SocketProvider>
          <ToastProvider>
            <StatusBar style="light" />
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
              <Stack.Screen name="files/index" options={{ title: 'Files' }} />
              <Stack.Screen name="commands/index" options={{ title: 'Commands' }} />
              <Stack.Screen name="ai/index" options={{ title: 'AI Assistant' }} />
              <Stack.Screen name="activity/index" options={{ title: 'Activity' }} />
            </Stack>
          </ToastProvider>
        </SocketProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
