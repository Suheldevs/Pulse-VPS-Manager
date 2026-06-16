import { Pressable, ScrollView, Text } from 'react-native';

/** Keys Android soft keyboards lack — sends raw escape sequences to the PTY. */
const KEYS: { label: string; seq: string }[] = [
  { label: 'Esc', seq: '\x1b' },
  { label: 'Tab', seq: '\t' },
  { label: 'Ctrl+C', seq: '\x03' },
  { label: 'Ctrl+D', seq: '\x04' },
  { label: 'Ctrl+L', seq: '\x0c' },
  { label: '↑', seq: '\x1b[A' },
  { label: '↓', seq: '\x1b[B' },
  { label: '←', seq: '\x1b[D' },
  { label: '→', seq: '\x1b[C' },
  { label: '/', seq: '/' },
  { label: '~', seq: '~' },
  { label: '|', seq: '|' },
];

export function KeyRow({ onKey }: { onKey: (seq: string) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="max-h-12 border-t border-border bg-surface"
      contentContainerClassName="items-center gap-2 px-2 py-2"
    >
      {KEYS.map((k) => (
        <Pressable
          key={k.label}
          onPress={() => onKey(k.seq)}
          className="rounded-md border border-border bg-bg px-3 py-1.5"
        >
          <Text className="text-sm text-text">{k.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
