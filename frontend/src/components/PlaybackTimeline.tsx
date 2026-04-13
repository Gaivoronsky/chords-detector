import { useCallback, useEffect, useRef } from 'react';
import type { ChordSegment } from '../types/audio';
import { getChordColor } from '../utils/chords';

interface PlaybackTimelineProps {
  chords: ChordSegment[];
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  currentTimeRef: React.RefObject<number>;
}

const PX_PER_SECOND = 80;

export function PlaybackTimeline({
  chords,
  currentTime,
  duration,
  onSeek,
  currentTimeRef,
}: PlaybackTimelineProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  const totalWidth = duration * PX_PER_SECOND;

  // Smooth playhead movement via RAF (no React re-renders)
  useEffect(() => {
    const tick = () => {
      const playhead = playheadRef.current;
      const wrapper = wrapperRef.current;
      if (!playhead || !wrapper) return;

      const t = currentTimeRef.current;
      const px = t * PX_PER_SECOND;
      playhead.style.transform = `translateX(${px}px)`;

      // Auto-scroll to keep playhead visible
      const wrapperWidth = wrapper.clientWidth;
      const scrollLeft = wrapper.scrollLeft;
      if (px < scrollLeft + 60 || px > scrollLeft + wrapperWidth - 60) {
        wrapper.scrollLeft = px - wrapperWidth / 3;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [currentTimeRef]);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const timeline = e.currentTarget;
      const rect = timeline.getBoundingClientRect();
      const wrapper = wrapperRef.current;
      const scrollLeft = wrapper ? wrapper.scrollLeft : 0;
      const clickX = e.clientX - rect.left + scrollLeft;
      const time = Math.max(0, Math.min(clickX / PX_PER_SECOND, duration));
      onSeek(time);
    },
    [duration, onSeek],
  );

  if (chords.length === 0) return null;

  return (
    <div className="playback-timeline-wrapper" ref={wrapperRef}>
      <div
        className="playback-timeline"
        style={{ width: totalWidth }}
        onClick={handleClick}
      >
        {/* Playhead */}
        <div className="playhead" ref={playheadRef} />

        {/* Chord segments */}
        {chords.map((seg, i) => {
          const width = (seg.end - seg.start) * PX_PER_SECOND;
          const left = seg.start * PX_PER_SECOND;
          const isActive =
            currentTime >= seg.start && currentTime < seg.end;

          return (
            <div
              key={i}
              className={`chord-segment ${isActive ? 'chord-segment-active' : ''}`}
              style={{
                left,
                width,
                backgroundColor: getChordColor(seg.chord),
              }}
              title={`${seg.chord} (${seg.start.toFixed(1)}с — ${seg.end.toFixed(1)}с)`}
            >
              <span className="chord-segment-label">{seg.chord}</span>
              <span className="chord-segment-time">
                {seg.start.toFixed(1)}с
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
