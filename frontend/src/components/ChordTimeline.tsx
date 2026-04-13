import type { ChordSegment } from '../types/audio';
import { getChordColor } from '../utils/chords';

interface ChordTimelineProps {
  chords: ChordSegment[];
}

export function ChordTimeline({ chords }: ChordTimelineProps) {
  if (chords.length === 0) return null;

  const totalDuration = chords[chords.length - 1].end;
  const pxPerSecond = 80;
  const totalWidth = totalDuration * pxPerSecond;

  return (
    <div className="chord-timeline-wrapper">
      <div className="chord-timeline" style={{ width: totalWidth }}>
        {chords.map((seg, i) => {
          const width = (seg.end - seg.start) * pxPerSecond;
          const left = seg.start * pxPerSecond;

          return (
            <div
              key={i}
              className="chord-segment"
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
