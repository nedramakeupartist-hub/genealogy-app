import React, { useState, useCallback, useRef } from 'react';
import { Button, Input } from '../common';

interface UnidentifiedPhotoUploadProps {
  onUpload: (data: {
    photoData: string;
    fileName: string;
    mimeType: string;
    contextHints: {
      estimatedYear?: number;
      possibleLocation?: string;
      notes?: string;
    };
  }) => void;
  isAnalyzing: boolean;
}

export function UnidentifiedPhotoUpload({ onUpload, isAnalyzing }: UnidentifiedPhotoUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [estimatedYear, setEstimatedYear] = useState<string>('');
  const [possibleLocation, setPossibleLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const data = e.target?.result as string;
      setPreview(data);
      setFileName(file.name);
      setMimeType(file.type);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  }, []);

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleSubmit = useCallback(() => {
    if (!preview) return;

    onUpload({
      photoData: preview,
      fileName,
      mimeType,
      contextHints: {
        estimatedYear: estimatedYear ? parseInt(estimatedYear) : undefined,
        possibleLocation: possibleLocation || undefined,
        notes: notes || undefined,
      },
    });
  }, [preview, fileName, mimeType, estimatedYear, possibleLocation, notes, onUpload]);

  const handleClear = useCallback(() => {
    setPreview(null);
    setFileName('');
    setMimeType('');
    setEstimatedYear('');
    setPossibleLocation('');
    setNotes('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  return (
    <div className="bg-white rounded-lg shadow-sm border p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload Unidentified Photo</h2>
      <p className="text-sm text-gray-600 mb-6">
        Upload a photo of an unidentified person to analyze potential family connections based on
        visual features and your family tree data.
      </p>

      {/* Drop Zone */}
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          dragActive
            ? 'border-blue-500 bg-blue-50'
            : preview
            ? 'border-green-500 bg-green-50'
            : 'border-gray-300 hover:border-gray-400'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        {preview ? (
          <div className="space-y-4">
            <img
              src={preview}
              alt="Preview"
              className="max-h-64 mx-auto rounded-lg shadow-md"
            />
            <p className="text-sm text-gray-600">{fileName}</p>
            <Button variant="ghost" size="sm" onClick={handleClear}>
              Remove and upload different photo
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <svg
              className="w-12 h-12 mx-auto text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <div>
              <p className="text-gray-600">Drag and drop a photo here, or</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2"
              >
                Browse Files
              </Button>
            </div>
            <p className="text-xs text-gray-500">Supports JPG, PNG, WebP</p>
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileInput}
          className="hidden"
        />
      </div>

      {/* Context Hints */}
      {preview && (
        <div className="mt-6 space-y-4">
          <h3 className="text-sm font-medium text-gray-700">
            Optional Context (helps improve analysis)
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">
                Estimated Year Photo Was Taken
              </label>
              <Input
                type="number"
                placeholder="e.g., 1985"
                value={estimatedYear}
                onChange={(e) => setEstimatedYear(e.target.value)}
                min={1800}
                max={new Date().getFullYear()}
              />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">
                Possible Location
              </label>
              <Input
                type="text"
                placeholder="e.g., Chicago, Illinois"
                value={possibleLocation}
                onChange={(e) => setPossibleLocation(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Additional Notes
            </label>
            <textarea
              placeholder="Any other information about where this photo was found or who might be in it..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              rows={3}
            />
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex gap-3">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <div className="text-sm text-amber-800">
                <p className="font-medium">Privacy Notice</p>
                <p className="mt-1">
                  This analysis extracts visual features only and does not perform facial recognition
                  for identity confirmation. All results are probabilistic suggestions, not definitive
                  identifications. Your photo data is processed locally and not stored on external servers.
                </p>
              </div>
            </div>
          </div>

          <Button
            onClick={handleSubmit}
            disabled={isAnalyzing}
            className="w-full"
          >
            {isAnalyzing ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Analyzing Photo...
              </>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                Analyze Photo
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

export default UnidentifiedPhotoUpload;
