import { DateInfo } from './person';

export type RelationshipType = 'parent-child' | 'spouse' | 'sibling';

export type BiologicalStatus = 'biological' | 'adoptive' | 'step' | 'foster' | 'unknown';

export interface Relationship {
  id: string;
  type: RelationshipType;
  person1Id: string; // For parent-child: parent. For spouse/sibling: either person
  person2Id: string; // For parent-child: child. For spouse/sibling: the other person

  // For distinguishing biological vs adoptive relationships (crucial for adoptee features)
  biologicalStatus: BiologicalStatus;

  // For spouse relationships
  marriageDate?: DateInfo;
  marriagePlace?: string;
  divorceDate?: DateInfo;
  isCurrentSpouse?: boolean;

  // Notes and sources
  notes?: string;

  // Metadata
  createdAt: string;
  updatedAt: string;
}

export interface FamilyUnit {
  id: string;
  parent1Id?: string;
  parent2Id?: string;
  childIds: string[];
  marriageRelationshipId?: string;
}

// Helper type for tree navigation
export interface PersonRelationships {
  personId: string;
  parents: Array<{ relationship: Relationship; personId: string }>;
  children: Array<{ relationship: Relationship; personId: string }>;
  spouses: Array<{ relationship: Relationship; personId: string }>;
  siblings: Array<{ relationship: Relationship; personId: string }>;
}
