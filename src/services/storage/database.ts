import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Person, UnidentifiedMedia } from '../../types/person';
import { Relationship } from '../../types/relationship';
import { DNAProfile, DNAMatch } from '../../types/dna';

interface GenealogyDB extends DBSchema {
  persons: {
    key: string;
    value: Person;
    indexes: {
      'by-lastName': string;
      'by-birthYear': number;
      'by-birthPlace': string;
      'by-updatedAt': string;
    };
  };
  relationships: {
    key: string;
    value: Relationship;
    indexes: {
      'by-person1': string;
      'by-person2': string;
      'by-type': string;
    };
  };
  dnaProfiles: {
    key: string;
    value: DNAProfile;
    indexes: {
      'by-personId': string;
    };
  };
  dnaMatches: {
    key: string;
    value: DNAMatch;
    indexes: {
      'by-profile1': string;
      'by-profile2': string;
      'by-status': string;
      'by-sharedCm': number;
    };
  };
  unidentifiedMedia: {
    key: string;
    value: UnidentifiedMedia;
    indexes: {
      'by-type': string;
      'by-createdAt': string;
    };
  };
}

const DB_NAME = 'genealogy-app';
const DB_VERSION = 2;

let dbInstance: IDBPDatabase<GenealogyDB> | null = null;

export async function getDatabase(): Promise<IDBPDatabase<GenealogyDB>> {
  if (dbInstance) {
    return dbInstance;
  }

  dbInstance = await openDB<GenealogyDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Persons store
      if (!db.objectStoreNames.contains('persons')) {
        const personStore = db.createObjectStore('persons', { keyPath: 'id' });
        personStore.createIndex('by-lastName', 'lastName');
        personStore.createIndex('by-birthYear', 'birthDate.year');
        personStore.createIndex('by-birthPlace', 'birthPlace.country');
        personStore.createIndex('by-updatedAt', 'updatedAt');
      }

      // Relationships store
      if (!db.objectStoreNames.contains('relationships')) {
        const relStore = db.createObjectStore('relationships', { keyPath: 'id' });
        relStore.createIndex('by-person1', 'person1Id');
        relStore.createIndex('by-person2', 'person2Id');
        relStore.createIndex('by-type', 'type');
      }

      // DNA Profiles store
      if (!db.objectStoreNames.contains('dnaProfiles')) {
        const dnaStore = db.createObjectStore('dnaProfiles', { keyPath: 'id' });
        dnaStore.createIndex('by-personId', 'personId');
      }

      // DNA Matches store
      if (!db.objectStoreNames.contains('dnaMatches')) {
        const matchStore = db.createObjectStore('dnaMatches', { keyPath: 'id' });
        matchStore.createIndex('by-profile1', 'profile1Id');
        matchStore.createIndex('by-profile2', 'profile2Id');
        matchStore.createIndex('by-status', 'status');
        matchStore.createIndex('by-sharedCm', 'sharedCentiMorgans');
      }

      // Unidentified Media store (v2)
      if (!db.objectStoreNames.contains('unidentifiedMedia')) {
        const mediaStore = db.createObjectStore('unidentifiedMedia', { keyPath: 'id' });
        mediaStore.createIndex('by-type', 'type');
        mediaStore.createIndex('by-createdAt', 'createdAt');
      }
    },
  });

  return dbInstance;
}

export async function closeDatabase(): Promise<void> {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export async function clearDatabase(): Promise<void> {
  const db = await getDatabase();
  const tx = db.transaction(['persons', 'relationships', 'dnaProfiles', 'dnaMatches', 'unidentifiedMedia'], 'readwrite');
  await Promise.all([
    tx.objectStore('persons').clear(),
    tx.objectStore('relationships').clear(),
    tx.objectStore('dnaProfiles').clear(),
    tx.objectStore('dnaMatches').clear(),
    tx.objectStore('unidentifiedMedia').clear(),
  ]);
  await tx.done;
}
