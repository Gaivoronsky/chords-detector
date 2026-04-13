import { useCallback, useEffect, useRef, useState } from 'react';
import type { CaptureState } from '../types/audio';

interface UseAudioCaptureReturn {
  state: CaptureState;
  error: string | null;
  start: () => Promise<void>;
  stop: () => void;
  analyserNode: AnalyserNode | null;
  mediaStream: MediaStream | null;
}

export function useAudioCapture(
  onChunk: (pcmBuffer: ArrayBuffer) => void
): UseAudioCaptureReturn {
  const [state, setState] = useState<CaptureState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const onChunkRef = useRef(onChunk);

  // Keep callback ref fresh without causing re-renders
  useEffect(() => {
    onChunkRef.current = onChunk;
  }, [onChunk]);

  const stop = useCallback(() => {
    if (workletNodeRef.current) {
      workletNodeRef.current.disconnect();
      workletNodeRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      setMediaStream(null);
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setAnalyserNode(null);
    setState('idle');
  }, []);

  const start = useCallback(async () => {
    try {
      setError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Доступ к микрофону требует безопасного соединения. Откройте приложение через https:// или http://localhost'
        );
      }

      setState('recording');

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setMediaStream(stream);

      const ctx = new AudioContext({ sampleRate: 44100 });
      audioContextRef.current = ctx;

      await ctx.audioWorklet.addModule('/pcm-processor.js');

      const source = ctx.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(ctx, 'pcm-processor');
      workletNodeRef.current = worklet;

      worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        onChunkRef.current(event.data);
      };

      // AnalyserNode for waveform visualization
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      setAnalyserNode(analyser);

      source.connect(analyser);
      source.connect(worklet);
      // Worklet doesn't produce output audio, but connect to keep the graph alive
      worklet.connect(ctx.destination);
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Доступ к микрофону запрещён. Разрешите доступ и попробуйте снова.'
          : `Не удалось начать захват аудио: ${err}`;
      setError(message);
      setState('error');
      stop();
    }
  }, [stop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return { state, error, start, stop, analyserNode, mediaStream };
}
