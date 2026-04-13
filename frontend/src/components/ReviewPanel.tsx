import type { ChordSegment } from '../types/audio';
import { useAudioPlayback } from '../hooks/useAudioPlayback';
import { CurrentChord } from './CurrentChord';
import { PlaybackTimeline } from './PlaybackTimeline';
import { PlaybackControls } from './PlaybackControls';

interface InlinePlayerProps {
  audioSource: Blob | File;
  chords: ChordSegment[];
  duration: number;
}

export function InlinePlayer({ audioSource, chords, duration }: InlinePlayerProps) {
  const {
    currentTime,
    duration: audioDuration,
    isPlaying,
    activeChord,
    togglePlay,
    seek,
    currentTimeRef,
  } = useAudioPlayback(audioSource, chords, duration);

  return (
    <div className="inline-player">
      <CurrentChord chord={activeChord} />

      <PlaybackTimeline
        chords={chords}
        currentTime={currentTime}
        duration={audioDuration}
        onSeek={seek}
        currentTimeRef={currentTimeRef}
      />

      <PlaybackControls
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={audioDuration}
        onTogglePlay={togglePlay}
      />
    </div>
  );
}
