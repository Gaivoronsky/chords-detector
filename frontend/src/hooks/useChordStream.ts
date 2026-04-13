import { useCallback, useEffect, useRef, useState } from 'react';
import { wsUrl } from '../config';
import type { ChordStreamMessage, StreamState } from '../types/audio';

interface UseChordStreamReturn {
  state: StreamState;
  currentChord: string | null;
  send: (pcmBuffer: ArrayBuffer) => void;
  connect: () => void;
  disconnect: () => void;
}

const INITIAL_BACKOFF = 1000;
const MAX_BACKOFF = 30000;

export function useChordStream(
  onChord?: (chord: string | null) => void,
): UseChordStreamReturn {
  const [state, setState] = useState<StreamState>('disconnected');
  const [currentChord, setCurrentChord] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const backoffRef = useRef(INITIAL_BACKOFF);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionalCloseRef = useRef(false);
  const onChordRef = useRef(onChord);
  onChordRef.current = onChord;

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    clearReconnectTimer();
    intentionalCloseRef.current = false;

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setState('connecting');
    const url = wsUrl('/ws/stream');
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    wsRef.current = ws;

    ws.onopen = () => {
      setState('connected');
      backoffRef.current = INITIAL_BACKOFF;
    };

    ws.onmessage = (event) => {
      try {
        const msg: ChordStreamMessage = JSON.parse(event.data);
        setCurrentChord(msg.chord);
        onChordRef.current?.(msg.chord);
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      if (!intentionalCloseRef.current) {
        setState('disconnected');
        reconnectTimerRef.current = setTimeout(() => {
          backoffRef.current = Math.min(backoffRef.current * 2, MAX_BACKOFF);
          connect();
        }, backoffRef.current);
      } else {
        setState('disconnected');
      }
    };

    ws.onerror = () => {
      setState('error');
    };
  }, [clearReconnectTimer]);

  const disconnect = useCallback(() => {
    intentionalCloseRef.current = true;
    clearReconnectTimer();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setState('disconnected');
    setCurrentChord(null);
  }, [clearReconnectTimer]);

  const send = useCallback((pcmBuffer: ArrayBuffer) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(pcmBuffer);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
      clearReconnectTimer();
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [clearReconnectTimer]);

  return { state, currentChord, send, connect, disconnect };
}
