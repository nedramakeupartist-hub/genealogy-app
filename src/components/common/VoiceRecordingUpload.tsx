import React, { useState, useRef, useCallback, useEffect } from 'react';
import { VoiceRecording } from '../../types/person';
import { createVoiceRecordingFromFile, base64ToUrl, isValidAudioFile, formatFileSize } from '../../services/storage/mediaStorage';
import { Button } from './Button';

interface VoiceRecordingUploadProps {
  recordings: VoiceRecording[];
  onRecordingsChange: (recordings: VoiceRecording[]) => void;
  maxRecordings?: number;
  maxSizeMB?: number;
}

export function VoiceRecordingUpload({
  recordings,
  onRecordingsChange,
  maxRecordings = 10,
  maxSizeMB = 50,
}: VoiceRecordingUploadProps) {
  const [error, setError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioUrls, setAudioUrls] = useState<Map<string, string>>(new Map());
  const [playingId, setPlayingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Generate URLs for recordings with base64 data
  useEffect(() => {
    const newUrls = new Map<string, string>();
    recordings.forEach((recording) => {
      if (recording.data && recording.mimeType) {
        newUrls.set(recording.id, base64ToUrl(recording.data, recording.mimeType));
      } else if (recording.url) {
        newUrls.set(recording.id, recording.url);
      }
    });
    setAudioUrls(newUrls);

    return () => {
      newUrls.forEach((url) => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, [recordings]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleFileUpload = useCallback(
    async (files: FileList | null) => {
      if (!files) return;

      setError(null);
      const newRecordings: VoiceRecording[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        if (recordings.length + newRecordings.length >= maxRecordings) {
          setError(`Maximum ${maxRecordings} recordings allowed`);
          break;
        }

        if (!isValidAudioFile(file)) {
          setError(`${file.name} is not a valid audio file`);
          continue;
        }

        if (file.size > maxSizeMB * 1024 * 1024) {
          setError(`${file.name} is too large (max ${maxSizeMB}MB)`);
          continue;
        }

        try {
          const recording = await createVoiceRecordingFromFile(file);
          newRecordings.push(recording);
        } catch (err) {
          setError(`Failed to process ${file.name}`);
        }
      }

      if (newRecordings.length > 0) {
        onRecordingsChange([...recordings, ...newRecordings]);
      }
    },
    [recordings, maxRecordings, maxSizeMB, onRecordingsChange]
  );

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([audioBlob], `recording-${Date.now()}.webm`, { type: 'audio/webm' });

        try {
          const recording = await createVoiceRecordingFromFile(file, `Recording ${recordings.length + 1}`);
          recording.duration = recordingTime;
          onRecordingsChange([...recordings, recording]);
        } catch (err) {
          setError('Failed to save recording');
        }

        stream.getTracks().forEach(track => track.stop());
        setRecordingTime(0);
      };

      mediaRecorder.start();
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      setError('Could not access microphone. Please grant permission.');
    }
  }, [recordings, recordingTime, onRecordingsChange]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, []);

  const handleDelete = useCallback(
    (recordingId: string) => {
      if (playingId === recordingId) {
        audioRef.current?.pause();
        setPlayingId(null);
      }
      onRecordingsChange(recordings.filter((r) => r.id !== recordingId));
    },
    [recordings, playingId, onRecordingsChange]
  );

  const handlePlay = useCallback((recordingId: string) => {
    const url = audioUrls.get(recordingId);
    if (!url) return;

    if (playingId === recordingId) {
      audioRef.current?.pause();
      setPlayingId(null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.play();
      setPlayingId(recordingId);
    }
  }, [audioUrls, playingId]);

  const handleTitleChange = useCallback(
    (recordingId: string, title: string) => {
      onRecordingsChange(
        recordings.map((r) => (r.id === recordingId ? { ...r, title } : r))
      );
    },
    [recordings, onRecordingsChange]
  );

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      {/* Upload and Record Section */}
      <div className="flex flex-wrap gap-3">
        {/* File Upload */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            onChange={(e) => handleFileUpload(e.target.files)}
            className="hidden"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={recordings.length >= maxRecordings}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Upload Audio
          </Button>
        </div>

        {/* Record Button */}
        <Button
          type="button"
          variant={isRecording ? 'danger' : 'secondary'}
          onClick={isRecording ? stopRecording : startRecording}
          disabled={recordings.length >= maxRecordings && !isRecording}
        >
          {isRecording ? (
            <>
              <span className="w-3 h-3 bg-white rounded-full mr-2 animate-pulse" />
              Stop ({formatTime(recordingTime)})
            </>
          ) : (
            <>
              <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1 1.93c-3.94-.49-7-3.85-7-7.93h2c0 3.31 2.69 6 6 6s6-2.69 6-6h2c0 4.08-3.06 7.44-7 7.93V19h-2v-3.07z" />
              </svg>
              Record
            </>
          )}
        </Button>
      </div>

      <p className="text-xs text-gray-500">
        MP3, WAV, M4A up to {maxSizeMB}MB each (max {maxRecordings} recordings)
      </p>

      {/* Error Message */}
      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
          {error}
        </div>
      )}

      {/* Recordings List */}
      {recordings.length > 0 && (
        <div className="space-y-2">
          {recordings.map((recording) => {
            const url = audioUrls.get(recording.id);
            const isPlaying = playingId === recording.id;

            return (
              <div
                key={recording.id}
                className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
              >
                {/* Play/Pause Button */}
                <button
                  onClick={() => handlePlay(recording.id)}
                  disabled={!url}
                  className="w-10 h-10 flex items-center justify-center bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:opacity-50"
                >
                  {isPlaying ? (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={recording.title || ''}
                    onChange={(e) => handleTitleChange(recording.id, e.target.value)}
                    placeholder="Recording title..."
                    className="w-full text-sm font-medium bg-transparent border-none focus:outline-none focus:ring-0"
                  />
                  <p className="text-xs text-gray-500">
                    {recording.duration ? formatTime(recording.duration) : 'Unknown duration'}
                    {recording.fileName && ` • ${recording.fileName}`}
                  </p>
                </div>

                {/* Delete Button */}
                <button
                  onClick={() => handleDelete(recording.id)}
                  className="p-2 text-gray-400 hover:text-red-600"
                  title="Delete"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default VoiceRecordingUpload;
