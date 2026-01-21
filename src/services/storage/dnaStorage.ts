import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from './database';
import { DNAProfile, DNAMatch, MatchStatus } from '../../types/dna';

// DNA Profile operations
export async function createDNAProfile(
  profileData: Omit<DNAProfile, 'id' | 'createdAt' | 'updatedAt'>
): Promise<DNAProfile> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  const profile: DNAProfile = {
    ...profileData,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  await db.put('dnaProfiles', profile);
  return profile;
}

export async function getDNAProfile(id: string): Promise<DNAProfile | undefined> {
  const db = await getDatabase();
  return db.get('dnaProfiles', id);
}

export async function getDNAProfileByPersonId(personId: string): Promise<DNAProfile | undefined> {
  const db = await getDatabase();
  const profiles = await db.getAllFromIndex('dnaProfiles', 'by-personId', personId);
  return profiles[0];
}

export async function getAllDNAProfiles(): Promise<DNAProfile[]> {
  const db = await getDatabase();
  return db.getAll('dnaProfiles');
}

export async function updateDNAProfile(
  id: string,
  updates: Partial<Omit<DNAProfile, 'id' | 'createdAt'>>
): Promise<DNAProfile | undefined> {
  const db = await getDatabase();
  const existing = await db.get('dnaProfiles', id);

  if (!existing) {
    return undefined;
  }

  const updated: DNAProfile = {
    ...existing,
    ...updates,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  await db.put('dnaProfiles', updated);
  return updated;
}

export async function deleteDNAProfile(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('dnaProfiles', id);

  if (!existing) {
    return false;
  }

  await db.delete('dnaProfiles', id);
  return true;
}

// DNA Match operations
export async function createDNAMatch(
  matchData: Omit<DNAMatch, 'id' | 'createdAt' | 'updatedAt'>
): Promise<DNAMatch> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  const match: DNAMatch = {
    ...matchData,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  await db.put('dnaMatches', match);
  return match;
}

export async function getDNAMatch(id: string): Promise<DNAMatch | undefined> {
  const db = await getDatabase();
  return db.get('dnaMatches', id);
}

export async function getAllDNAMatches(): Promise<DNAMatch[]> {
  const db = await getDatabase();
  return db.getAll('dnaMatches');
}

export async function getMatchesForProfile(profileId: string): Promise<DNAMatch[]> {
  const db = await getDatabase();
  const [byProfile1, byProfile2] = await Promise.all([
    db.getAllFromIndex('dnaMatches', 'by-profile1', profileId),
    db.getAllFromIndex('dnaMatches', 'by-profile2', profileId),
  ]);

  const map = new Map<string, DNAMatch>();
  [...byProfile1, ...byProfile2].forEach(m => map.set(m.id, m));
  return Array.from(map.values());
}

export async function getMatchesByStatus(status: MatchStatus): Promise<DNAMatch[]> {
  const db = await getDatabase();
  return db.getAllFromIndex('dnaMatches', 'by-status', status);
}

export async function updateDNAMatch(
  id: string,
  updates: Partial<Omit<DNAMatch, 'id' | 'createdAt'>>
): Promise<DNAMatch | undefined> {
  const db = await getDatabase();
  const existing = await db.get('dnaMatches', id);

  if (!existing) {
    return undefined;
  }

  const updated: DNAMatch = {
    ...existing,
    ...updates,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  await db.put('dnaMatches', updated);
  return updated;
}

export async function deleteDNAMatch(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('dnaMatches', id);

  if (!existing) {
    return false;
  }

  await db.delete('dnaMatches', id);
  return true;
}

export async function updateMatchStatus(id: string, status: MatchStatus): Promise<DNAMatch | undefined> {
  return updateDNAMatch(id, { status });
}
