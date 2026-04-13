import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CurrentChord } from './components/CurrentChord';
import { FileUpload } from './components/FileUpload';
import { InlinePlayer } from './components/ReviewPanel';
import { Waveform } from './components/Waveform';
import { useAudioCapture } from './hooks/useAudioCapture';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { useChordStream } from './hooks/useChordStream';
import type { ChordSegment } from './types/audio';
import { mergeConsecutiveChords } from './utils/chords';

type Mode = 'realtime' | 'upload';

const STREAM_STATE_LABELS: Record<string, string> = {
  connected: 'подключено',
  disconnected: 'отключено',
  connecting: 'подключение...',
  error: 'ошибка',
};

function App() {
  const [mode, setMode] = useState<Mode>('realtime');
  const [fileChords, setFileChords] = useState<ChordSegment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [realtimeChords, setRealtimeChords] = useState<ChordSegment[]>([]);

  const chunkIndexRef = useRef(0);
  const recordingStartRef = useRef(0);
  const isRecordingRef = useRef(false);

  const handleChordReceived = useCallback((chord: string | null) => {
    if (!isRecordingRef.current) return;
    const idx = chunkIndexRef.current;
    if (chord !== null) {
      setRealtimeChords((prev) => [
        ...prev,
        { start: idx * 2, end: (idx + 1) * 2, chord },
      ]);
    }
    chunkIndexRef.current += 1;
  }, []);

  const { state: streamState, currentChord, send, connect, disconnect } =
    useChordStream(handleChordReceived);
  const { startRecording, stopRecording, recordedBlob } = useAudioRecorder();

  const onChunk = useCallback(
    (pcmBuffer: ArrayBuffer) => {
      send(pcmBuffer);
    },
    [send],
  );

  const { state: captureState, error: captureError, start, stop, analyserNode, mediaStream } =
    useAudioCapture(onChunk);

  const isRecording = captureState === 'recording';
  isRecordingRef.current = isRecording;

  const mergedRealtimeChords = useMemo(
    () => mergeConsecutiveChords(realtimeChords),
    [realtimeChords],
  );

  const realtimeDuration = useMemo(() => {
    if (mergedRealtimeChords.length > 0) {
      return mergedRealtimeChords[mergedRealtimeChords.length - 1].end;
    }
    return (Date.now() - recordingStartRef.current) / 1000;
  }, [mergedRealtimeChords]);

  const hasRealtimePlayback = !isRecording && !!recordedBlob && mergedRealtimeChords.length > 0;
  const hasUploadPlayback = fileChords.length > 0 && !!uploadedFile;

  // Start MediaRecorder when mic stream becomes available
  useEffect(() => {
    if (mediaStream && isRecording) {
      startRecording(mediaStream);
      recordingStartRef.current = Date.now();
    }
  }, [mediaStream, isRecording, startRecording]);

  const handleStartStop = useCallback(() => {
    if (isRecording) {
      stop();
      disconnect();
      stopRecording();
    } else {
      setRealtimeChords([]);
      chunkIndexRef.current = 0;
      connect();
      start();
    }
  }, [isRecording, start, stop, connect, disconnect, stopRecording]);

  const handleFileResult = useCallback((chords: ChordSegment[], file: File) => {
    setFileChords(chords);
    setUploadedFile(file);
    setUploadError(null);
  }, []);

  const handleFileError = useCallback((message: string) => {
    setUploadError(message);
    setFileChords([]);
    setUploadedFile(null);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Распознавание аккордов</h1>
        <p className="app-subtitle">ai-powered chord detection</p>
        <nav className="mode-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={mode === 'realtime'}
            className={`tab ${mode === 'realtime' ? 'tab-active' : ''}`}
            onClick={() => setMode('realtime')}
          >
            В реальном времени
          </button>
          <button
            role="tab"
            aria-selected={mode === 'upload'}
            className={`tab ${mode === 'upload' ? 'tab-active' : ''}`}
            onClick={() => setMode('upload')}
          >
            Загрузка файла
          </button>
        </nav>
      </header>

      <main className="app-main">
        {mode === 'realtime' ? (
          <div className="realtime-panel">
            {hasRealtimePlayback ? (
              <InlinePlayer
                audioSource={recordedBlob}
                chords={mergedRealtimeChords}
                duration={realtimeDuration}
              />
            ) : (
              <div className="chord-section">
                <div className="ambient-glow" />
                <CurrentChord chord={currentChord} />
                <Waveform analyserNode={analyserNode} />
              </div>
            )}

            <div className="controls">
              <button
                className={`btn-record ${isRecording ? 'btn-recording' : ''}`}
                onClick={handleStartStop}
                aria-label={isRecording ? 'Остановить запись' : 'Начать запись'}
              >
                {isRecording ? 'Стоп' : hasRealtimePlayback ? 'Новая запись' : 'Старт'}
              </button>

              <span className="status-badge" data-state={streamState}>
                {STREAM_STATE_LABELS[streamState] ?? streamState}
              </span>
            </div>

            {captureError && <p className="error-message">{captureError}</p>}
          </div>
        ) : (
          <div className="upload-panel">
            <FileUpload onResult={handleFileResult} onError={handleFileError} />

            {uploadError && <p className="error-message">{uploadError}</p>}

            {hasUploadPlayback && (
              <InlinePlayer
                audioSource={uploadedFile}
                chords={fileChords}
                duration={fileChords[fileChords.length - 1].end}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
