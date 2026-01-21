export interface DNASegment {
  chromosome: number | 'X';
  startPosition: number;
  endPosition: number;
  centiMorgans: number;
  snpCount?: number;
}

export interface EthnicityEstimate {
  region: string;
  percentage: number;
  subRegions?: Array<{
    name: string;
    percentage: number;
  }>;
}

export interface DNAProfile {
  id: string;
  personId: string; // Link to Person record

  // Test information
  testingCompany: 'ancestry' | '23andme' | 'myheritage' | 'ftdna' | 'gedmatch' | 'other';
  testDate?: string;
  kitId?: string;

  // Raw segment data (for matching)
  segments?: DNASegment[];

  // Ethnicity estimates
  ethnicityEstimates?: EthnicityEstimate[];

  // Haplogroups
  maternalHaplogroup?: string;
  paternalHaplogroup?: string;

  // Notes
  notes?: string;

  // Metadata
  createdAt: string;
  updatedAt: string;
}

export type PredictedRelationship =
  | 'self'
  | 'parent-child'
  | 'full-sibling'
  | 'half-sibling'
  | 'grandparent-grandchild'
  | 'aunt-uncle-niece-nephew'
  | 'first-cousin'
  | 'first-cousin-once-removed'
  | 'second-cousin'
  | 'second-cousin-once-removed'
  | 'third-cousin'
  | 'distant-relative'
  | 'unknown';

export type MatchStatus = 'new' | 'reviewing' | 'confirmed' | 'contacted' | 'resolved' | 'dismissed';

export interface SharedSegment extends DNASegment {
  matchProfileId: string;
}

export interface DNAMatch {
  id: string;
  profile1Id: string; // User's DNA profile
  profile2Id: string; // Match's DNA profile

  // Match statistics
  sharedCentiMorgans: number;
  sharedSegments: SharedSegment[];
  largestSegmentCm: number;
  segmentCount: number;

  // Relationship prediction
  predictedRelationship: PredictedRelationship;
  possibleRelationships: Array<{
    relationship: PredictedRelationship;
    probability: number;
  }>;
  confidenceLevel: 'high' | 'medium' | 'low';

  // User tracking
  status: MatchStatus;
  confirmedRelationshipId?: string; // Link to actual Relationship if confirmed
  notes?: string;
  lastContactDate?: string;

  // Shared ancestors (if known)
  sharedAncestorIds?: string[];

  // Metadata
  createdAt: string;
  updatedAt: string;
}

// cM ranges for relationship prediction
export interface RelationshipRange {
  relationship: PredictedRelationship;
  minCm: number;
  maxCm: number;
  averageCm: number;
  description: string;
}

export const RELATIONSHIP_RANGES: RelationshipRange[] = [
  { relationship: 'self', minCm: 6600, maxCm: 7400, averageCm: 6800, description: 'Identical twin or self' },
  { relationship: 'parent-child', minCm: 3330, maxCm: 3720, averageCm: 3485, description: 'Parent or child' },
  { relationship: 'full-sibling', minCm: 2209, maxCm: 3384, averageCm: 2613, description: 'Full sibling' },
  { relationship: 'half-sibling', minCm: 1160, maxCm: 2436, averageCm: 1759, description: 'Half-sibling, grandparent, aunt/uncle' },
  { relationship: 'grandparent-grandchild', minCm: 1156, maxCm: 2311, averageCm: 1766, description: 'Grandparent or grandchild' },
  { relationship: 'aunt-uncle-niece-nephew', minCm: 1201, maxCm: 2282, averageCm: 1741, description: 'Aunt, uncle, niece, or nephew' },
  { relationship: 'first-cousin', minCm: 553, maxCm: 1225, averageCm: 866, description: 'First cousin' },
  { relationship: 'first-cousin-once-removed', minCm: 220, maxCm: 680, averageCm: 433, description: 'First cousin once removed' },
  { relationship: 'second-cousin', minCm: 41, maxCm: 592, averageCm: 229, description: 'Second cousin' },
  { relationship: 'second-cousin-once-removed', minCm: 19, maxCm: 197, averageCm: 73, description: 'Second cousin once removed' },
  { relationship: 'third-cousin', minCm: 16, maxCm: 194, averageCm: 73, description: 'Third cousin' },
  { relationship: 'distant-relative', minCm: 6, maxCm: 50, averageCm: 20, description: 'Distant relative (4th cousin or more)' },
];

// Suggestion types for reconnecting unknown relatives
export type SuggestionType = 'potential-parent' | 'potential-sibling' | 'potential-cousin' | 'shared-ancestor' | 'triangulated-group';
export type SuggestionAction = 'connect' | 'investigate' | 'contact';

export interface DNASuggestion {
  id: string;
  matchId: string;
  type: SuggestionType;
  confidence: number; // 0-1
  reasoning: string[];
  suggestedPersonId?: string; // If we can suggest a specific person connection
  action: SuggestionAction;
  dismissed?: boolean;
  createdAt: string;
}

export interface TriangulatedGroup {
  id: string;
  chromosome: number | 'X';
  startPosition: number;
  endPosition: number;
  sharedCm: number;
  profileIds: string[]; // All profiles sharing this segment
  confidence: 'high' | 'medium' | 'low';
  potentialAncestorGeneration?: number; // Estimated generations back to common ancestor
}
