export interface ChordSegment {
  start: number;
  end: number;
  chord: string;
}

export interface ChordStreamMessage {
  chord: string | null;
}

export type CaptureState = 'idle' | 'recording' | 'error';
export type StreamState = 'connecting' | 'connected' | 'disconnected' | 'error';
