import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from './database';
import { Relationship, PersonRelationships } from '../../types/relationship';

export async function createRelationship(
  relationshipData: Omit<Relationship, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Relationship> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  const relationship: Relationship = {
    ...relationshipData,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  await db.put('relationships', relationship);
  return relationship;
}

export async function getRelationship(id: string): Promise<Relationship | undefined> {
  const db = await getDatabase();
  return db.get('relationships', id);
}

export async function getAllRelationships(): Promise<Relationship[]> {
  const db = await getDatabase();
  return db.getAll('relationships');
}

export async function updateRelationship(
  id: string,
  updates: Partial<Omit<Relationship, 'id' | 'createdAt'>>
): Promise<Relationship | undefined> {
  const db = await getDatabase();
  const existing = await db.get('relationships', id);

  if (!existing) {
    return undefined;
  }

  const updated: Relationship = {
    ...existing,
    ...updates,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  await db.put('relationships', updated);
  return updated;
}

export async function deleteRelationship(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('relationships', id);

  if (!existing) {
    return false;
  }

  await db.delete('relationships', id);
  return true;
}

export async function getRelationshipsForPerson(personId: string): Promise<Relationship[]> {
  const db = await getDatabase();
  const [byPerson1, byPerson2] = await Promise.all([
    db.getAllFromIndex('relationships', 'by-person1', personId),
    db.getAllFromIndex('relationships', 'by-person2', personId),
  ]);

  // Deduplicate by id
  const map = new Map<string, Relationship>();
  [...byPerson1, ...byPerson2].forEach(r => map.set(r.id, r));
  return Array.from(map.values());
}

export async function getPersonRelationships(personId: string): Promise<PersonRelationships> {
  const relationships = await getRelationshipsForPerson(personId);

  const result: PersonRelationships = {
    personId,
    parents: [],
    children: [],
    spouses: [],
    siblings: [],
  };

  for (const rel of relationships) {
    const isPersonPerson1 = rel.person1Id === personId;
    const otherPersonId = isPersonPerson1 ? rel.person2Id : rel.person1Id;

    switch (rel.type) {
      case 'parent-child':
        if (isPersonPerson1) {
          // This person is the parent, other person is the child
          result.children.push({ relationship: rel, personId: otherPersonId });
        } else {
          // This person is the child, other person is the parent
          result.parents.push({ relationship: rel, personId: otherPersonId });
        }
        break;

      case 'spouse':
        result.spouses.push({ relationship: rel, personId: otherPersonId });
        break;

      case 'sibling':
        result.siblings.push({ relationship: rel, personId: otherPersonId });
        break;
    }
  }

  return result;
}

export async function getParents(personId: string): Promise<string[]> {
  const rels = await getPersonRelationships(personId);
  return rels.parents.map(p => p.personId);
}

export async function getChildren(personId: string): Promise<string[]> {
  const rels = await getPersonRelationships(personId);
  return rels.children.map(c => c.personId);
}

export async function getSpouses(personId: string): Promise<string[]> {
  const rels = await getPersonRelationships(personId);
  return rels.spouses.map(s => s.personId);
}

export async function deleteRelationshipsForPerson(personId: string): Promise<void> {
  const relationships = await getRelationshipsForPerson(personId);
  const db = await getDatabase();
  const tx = db.transaction('relationships', 'readwrite');

  await Promise.all(relationships.map(r => tx.store.delete(r.id)));
  await tx.done;
}
