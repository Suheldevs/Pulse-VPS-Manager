import { useEffect, useRef } from 'react';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { useSocket } from '../socket/SocketProvider';
import { getVpsPassword } from '../lib/vpsPasswords';
import { classifyCommand } from '../lib/commandRisk';
import { useCommandRunner } from './CommandRunner';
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
  const runner = useCommandRunner();
  const webRef = useRef<WebView>(null);
  // Best-effort line buffer to catch destructive commands typed at the prompt.
  const lineBuf = useRef('');
  const dirty = useRef(false); // set when cursor-movement/escape sequences make the buffer unreliable

  /**
   * Forward keystrokes to the PTY, but if a full line looks destructive, hold the
   * Enter and ask for confirmation first. Editing via arrows/history marks the
   * buffer "dirty" so we don't act on an inaccurate line (the on-screen banner is
   * the backstop). NOTE: this is a heuristic, not a guarantee.
   */
  const sendInput = (data: string) => {
    // Emit everything to the PTY EXCEPT a withheld Enter on a destructive line.
    // We accumulate non-Enter chars (incl. any preceding a newline in a paste) and
    // flush them before deciding on the Enter, so pasted commands aren't lost.
    let emit = '';
    const flush = () => {
      if (emit) {
        socket.emit('terminal:input', { serverId, data: emit });
        emit = '';
      }
    };

    for (const ch of data) {
      if (ch === '\r' || ch === '\n') {
        const line = lineBuf.current.trim();
        if (!dirty.current && line && classifyCommand(line) === 'danger') {
          flush(); // make sure the typed command text reaches the PTY first
          lineBuf.current = '';
          dirty.current = false;
          runner.confirm(line, () => socket.emit('terminal:input', { serverId, data: '\r' }));
          continue; // withhold this newline
        }
        lineBuf.current = '';
        dirty.current = false;
        emit += ch;
      } else if (ch === '\x7f' || ch === '\b') {
        lineBuf.current = lineBuf.current.slice(0, -1);
        emit += ch;
      } else if (ch === '\x1b' || ch === '\t') {
        dirty.current = true; // escape sequence / completion → buffer no longer trustworthy
        emit += ch;
      } else {
        if (ch >= ' ') lineBuf.current += ch;
        emit += ch;
      }
    }
    flush();
  };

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
    // Include the session password for servers whose password isn't stored.
    socket.emit('terminal:open', { serverId, password: getVpsPassword(serverId) });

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
        sendInput(msg.data);
      } else if (msg.type === 'resize') {
        socket.emit('terminal:resize', { serverId, cols: msg.cols, rows: msg.rows });
      }
    } catch {
      /* ignore malformed bridge messages */
    }
  };

  /** Inject a raw key sequence (used by the accessory key row). */
  const sendKey = (seq: string) => sendInput(seq);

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
