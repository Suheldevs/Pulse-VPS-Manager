import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, Text, View } from 'react-native';

/** Shared full-screen loading / empty / error states for consistent UX. */

/**
 * A single pulsing placeholder block. Size/shape via Tailwind className
 * (e.g. `h-4 w-1/3 rounded-full`). Uses the native-driven opacity loop so it
 * stays cheap even with many blocks on screen.
 */
export function Skeleton({ className = '' }: { className?: string }) {
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={{ opacity }} className={`rounded-md bg-border ${className}`} />;
}

/** Skeleton placeholder for a scrollable list of cards (servers, activity, etc.). */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <View className="flex-1 gap-3 bg-bg p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} className="gap-2 rounded-xl border border-border bg-surface p-4">
          <View className="flex-row items-center justify-between">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </View>
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/4" />
        </View>
      ))}
    </View>
  );
}

/** Skeleton placeholder for a detail screen (header card + stat row + panel). */
export function DetailSkeleton() {
  return (
    <View className="flex-1 gap-4 bg-bg p-4">
      <View className="gap-3 rounded-xl border border-border bg-surface p-4">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/3" />
      </View>
      <View className="flex-row gap-3">
        <Skeleton className="h-20 flex-1 rounded-xl" />
        <Skeleton className="h-20 flex-1 rounded-xl" />
        <Skeleton className="h-20 flex-1 rounded-xl" />
      </View>
      <Skeleton className="h-40 w-full rounded-xl" />
    </View>
  );
}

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
