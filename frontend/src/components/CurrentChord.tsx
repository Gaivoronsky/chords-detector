import { useEffect, useRef, useState } from 'react';
import { getChordColor, parseChord } from '../utils/chords';

interface CurrentChordProps {
  chord: string | null;
}

export function CurrentChord({ chord }: CurrentChordProps) {
  const [displayChord, setDisplayChord] = useState(chord);
  const [animating, setAnimating] = useState(false);
  const prevChordRef = useRef(chord);

  useEffect(() => {
    if (chord !== prevChordRef.current) {
      setAnimating(true);
      const timer = setTimeout(() => {
        setDisplayChord(chord);
        setAnimating(false);
      }, 150);
      prevChordRef.current = chord;
      return () => clearTimeout(timer);
    }
  }, [chord]);

  const isNoChord = !displayChord;
  const { note, quality } = displayChord ? parseChord(displayChord) : { note: '', quality: '' };
  const color = displayChord ? getChordColor(displayChord) : undefined;
  const glowStyle = color
    ? { textShadow: `0 0 40px ${color}66, 0 0 80px ${color}22` }
    : undefined;

  return (
    <div
      className="current-chord"
      aria-live="polite"
      aria-label={`Текущий аккорд: ${displayChord ?? 'нет'}`}
    >
      <div
        className={`chord-display ${animating ? 'chord-fade' : ''} ${isNoChord ? 'chord-muted' : ''}`}
      >
        {isNoChord ? (
          <span className="chord-note">Слушаю...</span>
        ) : (
          <>
            <span className="chord-note" style={glowStyle}>{note}</span>
            {quality && <span className="chord-quality">{quality}</span>}
          </>
        )}
      </div>
    </div>
  );
}
