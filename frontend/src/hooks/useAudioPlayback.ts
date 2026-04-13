import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChordSegment } from '../types/audio';
import { findActiveChord } from '../utils/chords';

interface UseAudioPlaybackReturn {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  activeChord: string | null;
  togglePlay: () => void;
  seek: (time: number) => void;
  currentTimeRef: React.RefObject<number>;
}

export function useAudioPlayback(
  audioSource: Blob | File,
  chords: ChordSegment[],
  fallbackDuration: number,
): UseAudioPlaybackReturn {
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(fallbackDuration);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeChord, setActiveChord] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const rafRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(0);
  const lastStateUpdate = useRef(0);

  // Create audio element on mount / source change
  useEffect(() => {
    const url = URL.createObjectURL(audioSource);
    urlRef.current = url;

    const audio = new Audio(url);
    audioRef.current = audio;

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    });

    audio.addEventListener('ended', () => {
      setIsPlaying(false);
    });

    return () => {
      cancelAnimationFrame(rafRef.current);
      audio.pause();
      audio.src = '';
      URL.revokeObjectURL(url);
      audioRef.current = null;
      urlRef.current = null;
    };
  }, [audioSource]);

  // Animation frame loop for playhead tracking
  useEffect(() => {
    const tick = () => {
      const audio = audioRef.current;
      if (!audio) return;

      const t = audio.currentTime;
      currentTimeRef.current = t;

      // Throttle React state updates to ~4Hz
      const now = performance.now();
      if (now - lastStateUpdate.current > 250) {
        lastStateUpdate.current = now;
        setCurrentTime(t);
        setActiveChord(findActiveChord(chords, t));
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    if (isPlaying) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafRef.current);
    }

    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying, chords]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play();
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
      // Sync state immediately on pause
      setCurrentTime(audio.currentTime);
      setActiveChord(findActiveChord(chords, audio.currentTime));
    }
  }, [chords]);

  const seek = useCallback(
    (time: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = time;
      currentTimeRef.current = time;
      setCurrentTime(time);
      setActiveChord(findActiveChord(chords, time));
    },
    [chords],
  );

  return { currentTime, duration, isPlaying, activeChord, togglePlay, seek, currentTimeRef };
}
