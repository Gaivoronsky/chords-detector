import { useCallback, useRef, useState } from 'react';
import { API_BASE } from '../config';
import type { ChordSegment } from '../types/audio';

interface FileUploadProps {
  onResult: (chords: ChordSegment[], file: File) => void;
  onError: (message: string) => void;
}

const ALLOWED_EXTENSIONS = ['.wav', '.mp3', '.ogg'];

export function FileUpload({ onResult, onError }: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = useCallback(
    (file: File) => {
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        onError(`Неподдерживаемый формат. Допустимые: ${ALLOWED_EXTENSIONS.join(', ')}`);
        return;
      }

      setUploading(true);
      setProgress(0);

      const formData = new FormData();
      formData.append('file', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/analyze`);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          setProgress(Math.round((e.loaded / e.total) * 100));
        }
      };

      xhr.onload = () => {
        setUploading(false);
        if (xhr.status === 200) {
          try {
            const data = JSON.parse(xhr.responseText);
            onResult(data.chords, file);
          } catch {
            onError('Не удалось обработать ответ сервера.');
          }
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            onError(err.detail || `Ошибка сервера (${xhr.status})`);
          } catch {
            onError(`Ошибка сервера (${xhr.status})`);
          }
        }
      };

      xhr.onerror = () => {
        setUploading(false);
        onError('Ошибка сети. Проверьте подключение.');
      };

      xhr.send(formData);
    },
    [onResult, onError]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) upload(file);
    },
    [upload]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) upload(file);
    },
    [upload]
  );

  return (
    <div
      className={`file-upload ${dragOver ? 'file-upload-active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      aria-label="Загрузите аудиофайл. Нажмите или перетащите."
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".wav,.mp3,.ogg"
        onChange={handleFileInput}
        style={{ display: 'none' }}
      />

      {uploading ? (
        <div className="upload-progress">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <span>{progress}%</span>
        </div>
      ) : (
        <div className="upload-prompt">
          <div className="upload-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          </div>
          <p>Перетащите аудиофайл сюда или нажмите для выбора</p>
          <p className="upload-hint">WAV, MP3, OGG</p>
        </div>
      )}
    </div>
  );
}
