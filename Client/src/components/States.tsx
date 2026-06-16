import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

/** Shared full-screen loading / empty / error states for consistent UX. */

export function Loading({ label }: { label?: string }) {
  return (
    <View className="flex-1 items-center justify-center bg-bg">
      <ActivityIndicator color="#5e6ad2" />
      {label ? <Text className="mt-3 text-sm text-muted">{label}</Text> : null}
    </View>
  );
}

export function EmptyState({
  title,
  hint,
  icon = '∅',
}: {
  title: string;
  hint?: string;
  icon?: string;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-bg p-8">
      <Text className="text-3xl text-muted">{icon}</Text>
      <Text className="text-center text-base text-text">{title}</Text>
      {hint ? <Text className="text-center text-sm text-muted">{hint}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-bg p-8">
      <Text className="text-3xl">⚠️</Text>
      <Text className="text-center text-danger">{message}</Text>
      {onRetry ? (
        <Pressable className="rounded-lg border border-border bg-surface px-4 py-2" onPress={onRetry}>
          <Text className="text-text">Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Renders the right state for a TanStack Query-like result.
 * Keeps screens declarative: <QueryBoundary query={q}>{(data) => ...}</QueryBoundary>
 */
export function QueryBoundary<T>({
  query,
  emptyTitle,
  isEmpty,
  children,
}: {
  query: {
    data: T | undefined;
    isLoading: boolean;
    isError: boolean;
    error: unknown;
    refetch?: () => void;
  };
  emptyTitle?: string;
  isEmpty?: (data: T) => boolean;
  children: (data: T) => React.ReactNode;
}) {
  if (query.isLoading) return <Loading />;
  if (query.isError) {
    return <ErrorState message={(query.error as Error)?.message ?? 'Something went wrong'} onRetry={query.refetch} />;
  }
  if (query.data === undefined) return <Loading />;
  if (emptyTitle && isEmpty?.(query.data)) return <EmptyState title={emptyTitle} />;
  return <>{children(query.data)}</>;
}
