import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Photo } from '../../types/person';
import { createPhotoFromFile, base64ToUrl, isValidImageFile, formatFileSize } from '../../services/storage/mediaStorage';
import { Button } from './Button';

interface PhotoUploadProps {
  photos: Photo[];
  primaryPhotoId?: string;
  onPhotosChange: (photos: Photo[]) => void;
  onPrimaryChange?: (photoId: string) => void;
  maxPhotos?: number;
  maxSizeMB?: number;
}

export function PhotoUpload({
  photos,
  primaryPhotoId,
  onPhotosChange,
  onPrimaryChange,
  maxPhotos = 20,
  maxSizeMB = 5,
}: PhotoUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Map<string, string>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Generate URLs for photos with base64 data
  useEffect(() => {
    const newUrls = new Map<string, string>();
    photos.forEach((photo) => {
      if (photo.data && photo.mimeType) {
        newUrls.set(photo.id, base64ToUrl(photo.data, photo.mimeType));
      } else if (photo.url) {
        newUrls.set(photo.id, photo.url);
      }
    });
    setPhotoUrls(newUrls);

    // Cleanup URLs on unmount
    return () => {
      newUrls.forEach((url) => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, [photos]);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files) return;

      setError(null);
      const newPhotos: Photo[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        // Check if max photos reached
        if (photos.length + newPhotos.length >= maxPhotos) {
          setError(`Maximum ${maxPhotos} photos allowed`);
          break;
        }

        // Validate file type
        if (!isValidImageFile(file)) {
          setError(`${file.name} is not a valid image file`);
          continue;
        }

        // Check file size
        if (file.size > maxSizeMB * 1024 * 1024) {
          setError(`${file.name} is too large (max ${maxSizeMB}MB)`);
          continue;
        }

        try {
          const photo = await createPhotoFromFile(file);
          newPhotos.push(photo);
        } catch (err) {
          setError(`Failed to process ${file.name}`);
        }
      }

      if (newPhotos.length > 0) {
        const updatedPhotos = [...photos, ...newPhotos];
        onPhotosChange(updatedPhotos);

        // Set first photo as primary if none set
        if (!primaryPhotoId && onPrimaryChange && updatedPhotos.length > 0) {
          onPrimaryChange(updatedPhotos[0].id);
        }
      }
    },
    [photos, maxPhotos, maxSizeMB, primaryPhotoId, onPhotosChange, onPrimaryChange]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDelete = useCallback(
    (photoId: string) => {
      const updatedPhotos = photos.filter((p) => p.id !== photoId);
      onPhotosChange(updatedPhotos);

      // Update primary if deleted
      if (primaryPhotoId === photoId && onPrimaryChange && updatedPhotos.length > 0) {
        onPrimaryChange(updatedPhotos[0].id);
      }
    },
    [photos, primaryPhotoId, onPhotosChange, onPrimaryChange]
  );

  const handleSetPrimary = useCallback(
    (photoId: string) => {
      onPrimaryChange?.(photoId);
    },
    [onPrimaryChange]
  );

  const handleCaptionChange = useCallback(
    (photoId: string, caption: string) => {
      const updatedPhotos = photos.map((p) =>
        p.id === photoId ? { ...p, caption } : p
      );
      onPhotosChange(updatedPhotos);
    },
    [photos, onPhotosChange]
  );

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => fileInputRef.current?.click()}
        className={`
          border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
          ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'}
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <svg
          className="w-10 h-10 mx-auto text-gray-400 mb-2"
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
        <p className="text-sm text-gray-600">
          {isDragging ? 'Drop photos here' : 'Click or drag photos to upload'}
        </p>
        <p className="text-xs text-gray-500 mt-1">
          JPG, PNG, GIF up to {maxSizeMB}MB each (max {maxPhotos} photos)
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
          {error}
        </div>
      )}

      {/* Photo Grid */}
      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {photos.map((photo) => {
            const url = photoUrls.get(photo.id);
            const isPrimary = primaryPhotoId === photo.id;

            return (
              <div
                key={photo.id}
                className={`relative group rounded-lg overflow-hidden border-2 ${
                  isPrimary ? 'border-blue-500' : 'border-transparent'
                }`}
              >
                {url && (
                  <img
                    src={url}
                    alt={photo.caption || 'Photo'}
                    className="w-full h-32 object-cover"
                  />
                )}

                {/* Primary Badge */}
                {isPrimary && (
                  <div className="absolute top-1 left-1 bg-blue-500 text-white text-xs px-2 py-0.5 rounded">
                    Primary
                  </div>
                )}

                {/* Hover Actions */}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  {!isPrimary && onPrimaryChange && (
                    <button
                      onClick={() => handleSetPrimary(photo.id)}
                      className="p-1.5 bg-white rounded-full hover:bg-gray-100"
                      title="Set as primary"
                    >
                      <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(photo.id)}
                    className="p-1.5 bg-white rounded-full hover:bg-gray-100"
                    title="Delete"
                  >
                    <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>

                {/* Caption Input */}
                <input
                  type="text"
                  value={photo.caption || ''}
                  onChange={(e) => handleCaptionChange(photo.id, e.target.value)}
                  placeholder="Add caption..."
                  className="w-full px-2 py-1 text-xs border-t bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default PhotoUpload;
