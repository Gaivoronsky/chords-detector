import type { ChordSegment } from '../types/audio';

export const CHORD_COLORS: Record<string, string> = {
  'C:maj': '#ef4444', 'D:maj': '#f97316', 'E:maj': '#eab308',
  'F:maj': '#22c55e', 'G:maj': '#14b8a6', 'A:maj': '#3b82f6',
  'B:maj': '#a855f7', 'F#:maj': '#ec4899', 'C#:maj': '#fb923c',
  'G#:maj': '#06b6d4', 'D#:maj': '#84cc16', 'A#:maj': '#f59e0b',
  'C:min': '#b91c1c', 'D:min': '#c2410c', 'E:min': '#a16207',
  'F:min': '#15803d', 'G:min': '#0f766e', 'A:min': '#1d4ed8',
  'B:min': '#7e22ce', 'F#:min': '#be185d', 'C#:min': '#c2410c',
  'G#:min': '#0e7490', 'D#:min': '#4d7c0f', 'A#:min': '#b45309',
  'N': '#57534e',
};

export function parseChord(chord: string): { note: string; quality: string } {
  const idx = chord.indexOf(':');
  if (idx === -1) return { note: chord, quality: '' };
  return { note: chord.slice(0, idx), quality: chord.slice(idx + 1) };
}

export function getChordColor(chord: string): string {
  return CHORD_COLORS[chord] ?? '#777';
}

export function mergeConsecutiveChords(chords: ChordSegment[]): ChordSegment[] {
  if (chords.length === 0) return [];
  const merged: ChordSegment[] = [{ ...chords[0] }];
  for (let i = 1; i < chords.length; i++) {
    const last = merged[merged.length - 1];
    if (chords[i].chord === last.chord) {
      last.end = chords[i].end;
    } else {
      merged.push({ ...chords[i] });
    }
  }
  return merged;
}

export function findActiveChord(chords: ChordSegment[], time: number): string | null {
  let lo = 0;
  let hi = chords.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const seg = chords[mid];
    if (time < seg.start) {
      hi = mid - 1;
    } else if (time >= seg.end) {
      lo = mid + 1;
    } else {
      return seg.chord;
    }
  }
  return null;
}
