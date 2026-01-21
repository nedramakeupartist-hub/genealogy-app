import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from './database';
import { Person, PersonSummary } from '../../types/person';

export async function createPerson(personData: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>): Promise<Person> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  const person: Person = {
    ...personData,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  await db.put('persons', person);
  return person;
}

export async function getPerson(id: string): Promise<Person | undefined> {
  const db = await getDatabase();
  return db.get('persons', id);
}

export async function getAllPersons(): Promise<Person[]> {
  const db = await getDatabase();
  return db.getAll('persons');
}

export async function updatePerson(id: string, updates: Partial<Omit<Person, 'id' | 'createdAt'>>): Promise<Person | undefined> {
  const db = await getDatabase();
  const existing = await db.get('persons', id);

  if (!existing) {
    return undefined;
  }

  const updated: Person = {
    ...existing,
    ...updates,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  await db.put('persons', updated);
  return updated;
}

export async function deletePerson(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('persons', id);

  if (!existing) {
    return false;
  }

  await db.delete('persons', id);
  return true;
}

export async function getPersonsByLastName(lastName: string): Promise<Person[]> {
  const db = await getDatabase();
  return db.getAllFromIndex('persons', 'by-lastName', lastName);
}

export async function getPersonSummaries(): Promise<PersonSummary[]> {
  const persons = await getAllPersons();
  return persons.map(p => ({
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    birthDate: p.birthDate,
    deathDate: p.deathDate,
    gender: p.gender,
    primaryPhotoId: p.primaryPhotoId,
  }));
}

export async function searchPersonsByText(query: string): Promise<Person[]> {
  const persons = await getAllPersons();
  const lowerQuery = query.toLowerCase();

  return persons.filter(person => {
    const searchableText = [
      person.firstName,
      person.middleName,
      person.lastName,
      person.maidenName,
      person.nickname,
      person.occupation?.join(' '),
      person.birthPlace?.city,
      person.birthPlace?.state,
      person.birthPlace?.country,
      person.notes,
    ].filter(Boolean).join(' ').toLowerCase();

    return searchableText.includes(lowerQuery);
  });
}

export async function getPersonCount(): Promise<number> {
  const db = await getDatabase();
  return db.count('persons');
}
