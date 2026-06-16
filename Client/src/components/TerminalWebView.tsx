import { useEffect, useRef } from 'react';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { useSocket } from '../socket/SocketProvider';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const terminalHtml = require('../../assets/terminal.html');

/**
 * Interactive SSH terminal: xterm.js inside a WebView bridged to the backend PTY.
 * Android-first (see architecture.md §8.1).
 *
 * Pipeline:
 *   keyboard -> xterm onData -> postMessage -> here -> socket 'terminal:input'
 *   socket 'terminal:output' -> here -> injectJavaScript(term.write)
 *
 * Returns the WebView node plus helpers for the on-screen accessory key row
 * and re-fitting on Android keyboard show/hide.
 */
export function useTerminal(serverId: number) {
  const socket = useSocket();
  const webRef = useRef<WebView>(null);

  // Backend -> xterm
  useEffect(() => {
    const onOutput = (p: { serverId: number; data: string }) => {
      if (p.serverId !== serverId) return;
      webRef.current?.injectJavaScript(`window.__write(${JSON.stringify(p.data)}); true;`);
    };
    const onClosed = (p: { serverId: number }) => {
      if (p.serverId !== serverId) return;
      webRef.current?.injectJavaScript(
        `window.__write("\\r\\n[pulse] session closed\\r\\n"); true;`
      );
    };

    socket.on('terminal:output', onOutput);
    socket.on('terminal:closed', onClosed);
    socket.emit('terminal:open', { serverId });

    return () => {
      socket.off('terminal:output', onOutput);
      socket.off('terminal:closed', onClosed);
      socket.emit('terminal:close', { serverId });
    };
  }, [serverId, socket]);

  // xterm -> backend
  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as
        | { type: 'input'; data: string }
        | { type: 'resize'; cols: number; rows: number }
        | { type: 'ready' };

      if (msg.type === 'input') {
        socket.emit('terminal:input', { serverId, data: msg.data });
      } else if (msg.type === 'resize') {
        socket.emit('terminal:resize', { serverId, cols: msg.cols, rows: msg.rows });
      }
    } catch {
      /* ignore malformed bridge messages */
    }
  };

  /** Inject a raw key sequence (used by the accessory key row). */
  const sendKey = (seq: string) => socket.emit('terminal:input', { serverId, data: seq });

  /** Re-fit on layout changes (Android keyboard show/hide). */
  const refit = () => webRef.current?.injectJavaScript('window.__fit && window.__fit(); true;');

  const node = (
    <WebView
      ref={webRef}
      originWhitelist={['*']}
      source={terminalHtml}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled
      allowFileAccess
      allowFileAccessFromFileURLs
      allowUniversalAccessFromFileURLs
      keyboardDisplayRequiresUserAction={false}
      style={{ backgroundColor: '#0a0a0a' }}
    />
  );

  return { node, sendKey, refit };
}
