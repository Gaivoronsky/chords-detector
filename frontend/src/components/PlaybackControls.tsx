interface PlaybackControlsProps {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function PlaybackControls({
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
}: PlaybackControlsProps) {
  return (
    <div className="playback-controls">
      <button
        className={`btn-transport btn-play ${isPlaying ? 'btn-playing' : ''}`}
        onClick={onTogglePlay}
        aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
      >
        {isPlaying ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="6,4 20,12 6,20" />
          </svg>
        )}
      </button>

      <div className="time-display">
        <span className="time-current">{formatTime(currentTime)}</span>
        <span className="time-separator">/</span>
        <span className="time-total">{formatTime(duration)}</span>
      </div>
    </div>
  );
}
