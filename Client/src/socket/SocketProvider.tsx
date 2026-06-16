import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from '../lib/env';
import type { ClientToServerEvents, ServerToClientEvents } from '../types/contract';

export type PulseSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const SocketContext = createContext<PulseSocket | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const socket = useMemo<PulseSocket>(
    () => io(SOCKET_URL, { autoConnect: true, transports: ['websocket'] }),
    []
  );

  useEffect(() => {
    return () => {
      socket.disconnect();
    };
  }, [socket]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

export function useSocket(): PulseSocket {
  const socket = useContext(SocketContext);
  if (!socket) throw new Error('useSocket must be used within <SocketProvider>');
  return socket;
}
