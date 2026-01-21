export interface Location {
  city?: string;
  state?: string;
  country?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
}

export interface DateInfo {
  date?: string; // ISO date string YYYY-MM-DD
  year?: number;
  month?: number;
  day?: number;
  approximate?: boolean;
  beforeDate?: string;
  afterDate?: string;
}

export interface LifeEvent {
  id: string;
  type: 'birth' | 'death' | 'marriage' | 'divorce' | 'immigration' | 'military' | 'education' | 'occupation' | 'residence' | 'other';
  date?: DateInfo;
  location?: Location;
  description?: string;
}

export interface Person {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  maidenName?: string;
  nickname?: string;
  aliases?: string[]; // Alternative names, historical spellings (e.g., "Smythe" for "Smith")
  suffix?: string;
  gender: 'male' | 'female' | 'other' | 'unknown';

  // Dates
  birthDate?: DateInfo;
  deathDate?: DateInfo;
  isLiving?: boolean;

  // Locations
  birthPlace?: Location;
  deathPlace?: Location;

  // Characteristics for discovery search
  occupation?: string[];
  ethnicity?: string[];
  religion?: string;
  nationality?: string;

  // Media
  photos?: Photo[];
  primaryPhotoId?: string;
  voiceRecordings?: VoiceRecording[];

  // Contact & Social
  email?: string;
  phone?: string;
  socialMedia?: SocialMediaLinks;

  // Life events timeline
  events?: LifeEvent[];

  // Notes and sources
  notes?: string;
  sources?: Source[];

  // Metadata
  createdAt: string;
  updatedAt: string;
}

export interface Photo {
  id: string;
  url: string;
  data?: string; // Base64 encoded image data for local storage
  fileName?: string;
  mimeType?: string;
  caption?: string;
  date?: DateInfo;
  location?: Location;
  isPrimary?: boolean;
  taggedPersonIds?: string[]; // People identified in this photo
  unidentifiedFaces?: number; // Count of unidentified faces
}

export interface VoiceRecording {
  id: string;
  url?: string;
  data?: string; // Base64 encoded audio data
  fileName?: string;
  mimeType?: string;
  title?: string;
  description?: string;
  date?: DateInfo;
  duration?: number; // Duration in seconds
  transcript?: string; // Optional transcription
}

export interface SocialMediaLinks {
  facebook?: string;
  instagram?: string;
  twitter?: string;
  linkedin?: string;
  tiktok?: string;
  youtube?: string;
  other?: Array<{ platform: string; url: string }>;
}

export interface Source {
  id: string;
  title: string;
  citation?: string;
  url?: string;
  notes?: string;
}

export type PersonSummary = Pick<Person, 'id' | 'firstName' | 'lastName' | 'birthDate' | 'deathDate' | 'gender' | 'primaryPhotoId'>;

// Unidentified media - photos/recordings not yet linked to a person
export interface UnidentifiedMedia {
  id: string;
  type: 'photo' | 'voice';
  data: string; // Base64 encoded
  fileName: string;
  mimeType: string;
  caption?: string;
  description?: string;
  date?: DateInfo;
  location?: Location;
  possiblePersonIds?: string[]; // Suggested matches
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
