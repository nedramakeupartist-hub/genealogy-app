import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from './database';
import { Photo, VoiceRecording, UnidentifiedMedia } from '../../types/person';

// Convert file to base64
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data URL prefix to get just the base64 data
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Convert base64 to blob URL for display
export function base64ToUrl(base64: string, mimeType: string): string {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: mimeType });
  return URL.createObjectURL(blob);
}

// Create a photo object from a file
export async function createPhotoFromFile(file: File, caption?: string): Promise<Photo> {
  const base64 = await fileToBase64(file);
  return {
    id: uuidv4(),
    data: base64,
    fileName: file.name,
    mimeType: file.type,
    caption,
    url: '', // Will be set dynamically when displaying
  };
}

// Create a voice recording object from a file
export async function createVoiceRecordingFromFile(
  file: File,
  title?: string,
  description?: string
): Promise<VoiceRecording> {
  const base64 = await fileToBase64(file);
  return {
    id: uuidv4(),
    data: base64,
    fileName: file.name,
    mimeType: file.type,
    title: title || file.name,
    description,
  };
}

// Unidentified Media operations
export async function createUnidentifiedMedia(
  file: File,
  type: 'photo' | 'voice',
  metadata?: {
    caption?: string;
    description?: string;
    notes?: string;
  }
): Promise<UnidentifiedMedia> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const base64 = await fileToBase64(file);

  const media: UnidentifiedMedia = {
    id: uuidv4(),
    type,
    data: base64,
    fileName: file.name,
    mimeType: file.type,
    caption: metadata?.caption,
    description: metadata?.description,
    notes: metadata?.notes,
    createdAt: now,
    updatedAt: now,
  };

  await db.put('unidentifiedMedia', media);
  return media;
}

export async function getUnidentifiedMedia(id: string): Promise<UnidentifiedMedia | undefined> {
  const db = await getDatabase();
  return db.get('unidentifiedMedia', id);
}

export async function getAllUnidentifiedMedia(): Promise<UnidentifiedMedia[]> {
  const db = await getDatabase();
  return db.getAll('unidentifiedMedia');
}

export async function getUnidentifiedMediaByType(type: 'photo' | 'voice'): Promise<UnidentifiedMedia[]> {
  const db = await getDatabase();
  return db.getAllFromIndex('unidentifiedMedia', 'by-type', type);
}

export async function updateUnidentifiedMedia(
  id: string,
  updates: Partial<Omit<UnidentifiedMedia, 'id' | 'createdAt'>>
): Promise<UnidentifiedMedia | undefined> {
  const db = await getDatabase();
  const existing = await db.get('unidentifiedMedia', id);

  if (!existing) {
    return undefined;
  }

  const updated: UnidentifiedMedia = {
    ...existing,
    ...updates,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  await db.put('unidentifiedMedia', updated);
  return updated;
}

export async function deleteUnidentifiedMedia(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('unidentifiedMedia', id);

  if (!existing) {
    return false;
  }

  await db.delete('unidentifiedMedia', id);
  return true;
}

// Link unidentified media to a person (converts to Photo or VoiceRecording)
export async function linkMediaToPerson(
  mediaId: string,
  personId: string,
  updatePerson: (id: string, updates: any) => Promise<void>,
  getPerson: (id: string) => Promise<any>
): Promise<boolean> {
  const media = await getUnidentifiedMedia(mediaId);
  if (!media) return false;

  const person = await getPerson(personId);
  if (!person) return false;

  if (media.type === 'photo') {
    const photo: Photo = {
      id: media.id,
      data: media.data,
      fileName: media.fileName,
      mimeType: media.mimeType,
      caption: media.caption,
      date: media.date,
      url: '',
    };

    const photos = [...(person.photos || []), photo];
    await updatePerson(personId, { photos });
  } else {
    const recording: VoiceRecording = {
      id: media.id,
      data: media.data,
      fileName: media.fileName,
      mimeType: media.mimeType,
      title: media.caption,
      description: media.description,
      date: media.date,
    };

    const voiceRecordings = [...(person.voiceRecordings || []), recording];
    await updatePerson(personId, { voiceRecordings });
  }

  // Remove from unidentified media
  await deleteUnidentifiedMedia(mediaId);
  return true;
}

// Validate file type
export function isValidImageFile(file: File): boolean {
  const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  return validTypes.includes(file.type);
}

export function isValidAudioFile(file: File): boolean {
  const validTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/m4a'];
  return validTypes.includes(file.type) || file.name.endsWith('.m4a');
}

// Get file size in human readable format
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
