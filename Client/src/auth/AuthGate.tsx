import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from './AuthProvider';
import { LoginScreen } from './LoginScreen';

/** Renders the app only when authenticated; otherwise the login screen. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#5e6ad2" />
      </View>
    );
  }
  if (!user) return <LoginScreen />;
  return <>{children}</>;
}
