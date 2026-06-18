import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useDirListing, useFileContent, useWriteFile } from '../../src/api/files';
import { useToast } from '../../src/components/Toast';
import { UnlockGate } from '../../src/components/UnlockGate';
import type { FileEntryDTO } from '../../src/types/contract';

export default function FilesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serverId = Number(id);
  return (
    <UnlockGate serverId={serverId}>
      <FilesView serverId={serverId} />
    </UnlockGate>
  );
}

function FilesView({ serverId }: { serverId: number }) {
  const [path, setPath] = useState('.');
  const [openPath, setOpenPath] = useState<string | null>(null);

  if (openPath) {
    return (
      <FileEditor
        serverId={serverId}
        path={openPath}
        onClose={() => setOpenPath(null)}
      />
    );
  }
  return (
    <DirectoryBrowser
      serverId={serverId}
      path={path}
      onNavigate={setPath}
      onOpenFile={setOpenPath}
    />
  );
}

/* ---------------- Directory browser ---------------- */

function DirectoryBrowser({
  serverId,
  path,
  onNavigate,
  onOpenFile,
}: {
  serverId: number;
  path: string;
  onNavigate: (p: string) => void;
  onOpenFile: (p: string) => void;
}) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useDirListing(serverId, path);

  return (
    <View className="flex-1 bg-bg">
      {/* breadcrumb + up */}
      <View className="flex-row items-center gap-2 border-b border-border bg-bg px-3 py-2">
        <Pressable
          onPress={() => onNavigate(`${data?.path ?? path}/..`)}
          className="rounded-md border border-border bg-surface px-3 py-1.5"
        >
          <Text className="text-xs text-text">↑ Up</Text>
        </Pressable>
        <Text className="flex-1 font-mono text-xs text-muted" numberOfLines={1}>
          {data?.path ?? path}
        </Text>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#5e6ad2" />
        </View>
      ) : isError ? (
        <View className="flex-1 items-center justify-center gap-3 p-6">
          <Text className="text-center text-danger">{(error as Error).message}</Text>
          <Pressable className="rounded-lg bg-surface px-4 py-2" onPress={() => refetch()}>
            <Text className="text-text">Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={data?.entries ?? []}
          keyExtractor={(e) => e.path}
          onRefresh={refetch}
          refreshing={isRefetching}
          contentContainerClassName="p-2"
          ListEmptyComponent={
            <Text className="mt-20 text-center text-muted">Empty directory</Text>
          }
          renderItem={({ item }) => (
            <EntryRow
              entry={item}
              onPress={() =>
                item.type === 'dir' ? onNavigate(item.path) : onOpenFile(item.path)
              }
            />
          )}
        />
      )}
    </View>
  );
}

function EntryRow({ entry, onPress }: { entry: FileEntryDTO; onPress: () => void }) {
  const icon = entry.type === 'dir' ? '📁' : entry.type === 'file' ? '📄' : '🔗';
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-lg px-3 py-3 active:bg-surface"
    >
      <Text className="text-base">{icon}</Text>
      <Text className="flex-1 text-text" numberOfLines={1}>
        {entry.name}
      </Text>
      {entry.type === 'file' ? (
        <Text className="text-xs text-muted">{formatSize(entry.size)}</Text>
      ) : (
        <Text className="text-muted">›</Text>
      )}
    </Pressable>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/* ---------------- File editor ---------------- */

function FileEditor({
  serverId,
  path,
  onClose,
}: {
  serverId: number;
  path: string;
  onClose: () => void;
}) {
  const { data, isLoading, isError, error } = useFileContent(serverId, path);
  const write = useWriteFile(serverId);
  const toast = useToast();
  const [content, setContent] = useState('');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data) {
      setContent(data.content);
      setDirty(false);
    }
  }, [data]);

  const save = () => {
    write.mutate(
      { path, content },
      {
        onSuccess: (res) => {
          setDirty(false);
          toast(res.backedUpTo ? 'Saved (backup created)' : 'Saved', 'success');
        },
        onError: (e) => toast((e as Error).message, 'error'),
      }
    );
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="flex-row items-center gap-2 border-b border-border bg-bg px-3 py-2">
        <Pressable onPress={onClose} hitSlop={8}>
          <Text className="text-accent">‹ Back</Text>
        </Pressable>
        <Text className="flex-1 font-mono text-xs text-muted" numberOfLines={1}>
          {path.split('/').pop()}
          {dirty ? ' •' : ''}
        </Text>
        <Pressable
          onPress={save}
          disabled={isLoading || write.isPending || !dirty}
          className={`rounded-md px-4 py-1.5 ${
            isLoading || write.isPending || !dirty ? 'bg-accent/40' : 'bg-accent'
          }`}
        >
          <Text className="text-sm font-medium text-white">
            {write.isPending ? 'Saving…' : 'Save'}
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#5e6ad2" />
        </View>
      ) : isError ? (
        <View className="flex-1 items-center justify-center p-6">
          <Text className="text-center text-danger">{(error as Error).message}</Text>
        </View>
      ) : (
        <TextInput
          value={content}
          onChangeText={(t) => {
            setContent(t);
            setDirty(true);
          }}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          className="flex-1 p-3 font-mono text-xs text-text"
          style={{ textAlignVertical: 'top' }}
        />
      )}
    </KeyboardAvoidingView>
  );
}
