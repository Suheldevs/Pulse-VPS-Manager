import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, Text, View } from 'react-native';
import { onlineManager } from '@tanstack/react-query';
import { API_URL } from '../lib/env';

// We treat "can reach the Pulse backend" as online — that's what actually
// gates the app working. A failed reachable() means no internet OR the server
// is unreachable; either way the app can't function, so we surface the modal.
const PING_URL = `${API_URL.replace(/\/+$/, '')}/ping`;

type Ctx = { online: boolean; checking: boolean; recheck: () => void };
const ConnectivityContext = createContext<Ctx>({
  online: true,
  checking: false,
  recheck: () => {},
});

async function reachable(timeoutMs = 6000): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(PING_URL, { method: 'GET', signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * App-wide connectivity guard. Pings the backend on mount, on app-foreground,
 * and on an interval (faster while offline so reconnects recover quickly), and
 * shows a blocking modal whenever we can't reach it. Also mirrors the state to
 * React Query's onlineManager so queries pause offline and auto-refetch on
 * reconnect.
 */
export function ConnectivityProvider({ children }: { children: React.ReactNode }) {
  const [online, setOnline] = useState(true);
  const [checking, setChecking] = useState(false);
  const mounted = useRef(true);
  const inFlight = useRef(false);

  const check = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setChecking(true);
    const ok = await reachable();
    if (mounted.current) {
      setOnline(ok);
      onlineManager.setOnline(ok);
    }
    inFlight.current = false;
    if (mounted.current) setChecking(false);
  }, []);

  useEffect(() => {
    mounted.current = true;
    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => {
      mounted.current = false;
      sub.remove();
    };
  }, [check]);

  // Poll faster while offline (recover quickly), slower while healthy.
  useEffect(() => {
    const id = setInterval(() => void check(), online ? 20000 : 5000);
    return () => clearInterval(id);
  }, [online, check]);

  return (
    <ConnectivityContext.Provider value={{ online, checking, recheck: check }}>
      {children}
      <Modal visible={!online} transparent animationType="fade" onRequestClose={() => {}}>
        <View className="flex-1 items-center justify-center bg-black/70 p-8">
          <View className="w-full max-w-sm items-center gap-3 rounded-2xl border border-border bg-surface p-6">
            <Text className="text-4xl">📡</Text>
            <Text className="text-lg font-semibold text-text">No internet connection</Text>
            <Text className="text-center text-sm text-muted">
              Can&apos;t reach Pulse — check your Wi-Fi or mobile data. We&apos;ll reconnect
              automatically.
            </Text>
            <Pressable
              onPress={() => void check()}
              disabled={checking}
              className={`mt-2 w-full items-center rounded-xl px-5 py-3 ${
                checking ? 'bg-accent/50' : 'bg-accent'
              }`}
            >
              {checking ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="font-semibold text-white">Retry</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </ConnectivityContext.Provider>
  );
}

export function useConnectivity() {
  return useContext(ConnectivityContext);
}
