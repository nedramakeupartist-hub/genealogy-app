import { v4 as uuidv4 } from 'uuid';
import {
  DNAMatch,
  DNAProfile,
  DNASuggestion,
  SuggestionType,
  SuggestionAction,
  TriangulatedGroup,
  PredictedRelationship,
} from '../../types/dna';
import { Person } from '../../types/person';
import { Relationship } from '../../types/relationship';

// Map predicted relationships to suggestion types
function mapRelationshipToType(predicted: PredictedRelationship): SuggestionType {
  switch (predicted) {
    case 'parent-child':
      return 'potential-parent';
    case 'full-sibling':
    case 'half-sibling':
      return 'potential-sibling';
    case 'first-cousin':
    case 'first-cousin-once-removed':
    case 'second-cousin':
    case 'second-cousin-once-removed':
    case 'third-cousin':
      return 'potential-cousin';
    default:
      return 'shared-ancestor';
  }
}

// Determine recommended action based on match strength
function determineAction(sharedCm: number, confidence: string): SuggestionAction {
  if (sharedCm > 1500) return 'connect'; // Close relative
  if (sharedCm > 400 && confidence !== 'low') return 'connect';
  if (sharedCm > 100) return 'investigate';
  return 'contact';
}

// Generate reasoning for a suggestion
function generateReasoning(
  match: DNAMatch,
  matchedPerson: Person | undefined,
  triangulated: boolean
): string[] {
  const reasons: string[] = [];

  reasons.push(`Shares ${match.sharedCentiMorgans.toFixed(1)} cM of DNA`);
  reasons.push(`${match.segmentCount} shared segment${match.segmentCount !== 1 ? 's' : ''}`);

  if (match.largestSegmentCm > 20) {
    reasons.push(`Largest segment: ${match.largestSegmentCm.toFixed(1)} cM`);
  }

  if (matchedPerson) {
    if (matchedPerson.birthPlace?.country) {
      reasons.push(`Born in ${matchedPerson.birthPlace.city || ''} ${matchedPerson.birthPlace.country}`.trim());
    }
    if (matchedPerson.maidenName) {
      reasons.push(`Maiden name: ${matchedPerson.maidenName}`);
    }
  }

  if (triangulated) {
    reasons.push('Part of a triangulated group - higher confidence match');
  }

  if (match.confidenceLevel === 'high') {
    reasons.push('High confidence relationship prediction');
  }

  return reasons;
}

// Find triangulated groups - 3 or more people sharing the same DNA segment
export function findTriangulatedGroups(
  matches: DNAMatch[],
  profiles: DNAProfile[]
): TriangulatedGroup[] {
  const groups: TriangulatedGroup[] = [];
  const segmentMap = new Map<string, { profiles: Set<string>; segment: { chromosome: number | 'X'; start: number; end: number; cm: number } }>();

  // Group matches by approximate chromosome region
  for (const match of matches) {
    for (const segment of match.sharedSegments) {
      // Create a key based on chromosome and region (rounded to megabases)
      const regionStart = Math.floor(segment.startPosition / 5000000) * 5000000;
      const key = `${segment.chromosome}-${regionStart}`;

      if (!segmentMap.has(key)) {
        segmentMap.set(key, {
          profiles: new Set(),
          segment: {
            chromosome: segment.chromosome,
            start: segment.startPosition,
            end: segment.endPosition,
            cm: segment.centiMorgans,
          },
        });
      }

      const entry = segmentMap.get(key)!;
      entry.profiles.add(match.profile1Id);
      entry.profiles.add(match.profile2Id);

      // Update segment bounds
      entry.segment.start = Math.min(entry.segment.start, segment.startPosition);
      entry.segment.end = Math.max(entry.segment.end, segment.endPosition);
      entry.segment.cm = Math.max(entry.segment.cm, segment.centiMorgans);
    }
  }

  // Find groups with 3+ profiles
  for (const [key, data] of segmentMap) {
    if (data.profiles.size >= 3) {
      const confidence = data.profiles.size >= 4 ? 'high' : data.profiles.size >= 3 ? 'medium' : 'low';

      // Estimate generations back based on segment size
      let potentialGeneration: number | undefined;
      if (data.segment.cm > 50) potentialGeneration = 3;
      else if (data.segment.cm > 20) potentialGeneration = 4;
      else if (data.segment.cm > 10) potentialGeneration = 5;
      else potentialGeneration = 6;

      groups.push({
        id: `tri-${key}`,
        chromosome: data.segment.chromosome,
        startPosition: data.segment.start,
        endPosition: data.segment.end,
        sharedCm: data.segment.cm,
        profileIds: Array.from(data.profiles),
        confidence,
        potentialAncestorGeneration: potentialGeneration,
      });
    }
  }

  return groups.sort((a, b) => b.sharedCm - a.sharedCm);
}

// Generate suggestions for reconnecting unknown relatives
export function generateSuggestions(
  matches: DNAMatch[],
  profiles: DNAProfile[],
  persons: Map<string, Person>,
  relationships: Relationship[]
): DNASuggestion[] {
  const suggestions: DNASuggestion[] = [];
  const triangulatedGroups = findTriangulatedGroups(matches, profiles);

  // Create set of triangulated profile IDs for quick lookup
  const triangulatedProfileIds = new Set<string>();
  for (const group of triangulatedGroups) {
    for (const profileId of group.profileIds) {
      triangulatedProfileIds.add(profileId);
    }
  }

  // Create set of existing relationship person pairs
  const existingRelationships = new Set<string>();
  for (const rel of relationships) {
    existingRelationships.add(`${rel.person1Id}-${rel.person2Id}`);
    existingRelationships.add(`${rel.person2Id}-${rel.person1Id}`);
  }

  for (const match of matches) {
    // Skip dismissed or already resolved matches
    if (match.status === 'dismissed' || match.status === 'resolved') continue;

    // Get the matched profile and person
    const matchedProfile = profiles.find((p) => p.id === match.profile2Id);
    if (!matchedProfile) continue;

    const matchedPerson = persons.get(matchedProfile.personId);
    const userProfile = profiles.find((p) => p.id === match.profile1Id);
    const userPerson = userProfile ? persons.get(userProfile.personId) : undefined;

    // Check if relationship already exists in tree
    if (userPerson && matchedPerson) {
      const relationshipKey = `${userPerson.id}-${matchedPerson.id}`;
      if (existingRelationships.has(relationshipKey)) {
        continue; // Already connected
      }
    }

    // Skip very low confidence matches
    if (match.confidenceLevel === 'low' && match.sharedCentiMorgans < 20) continue;

    const isTriangulated = triangulatedProfileIds.has(match.profile2Id);

    // Create suggestion
    const suggestion: DNASuggestion = {
      id: uuidv4(),
      matchId: match.id,
      type: mapRelationshipToType(match.predictedRelationship),
      confidence: match.possibleRelationships[0]?.probability || 0.5,
      reasoning: generateReasoning(match, matchedPerson, isTriangulated),
      suggestedPersonId: matchedPerson?.id,
      action: determineAction(match.sharedCentiMorgans, match.confidenceLevel),
      dismissed: false,
      createdAt: new Date().toISOString(),
    };

    // Boost confidence for triangulated matches
    if (isTriangulated) {
      suggestion.confidence = Math.min(suggestion.confidence + 0.15, 1);
      suggestion.type = 'triangulated-group';
    }

    suggestions.push(suggestion);
  }

  // Sort by confidence and shared cM
  return suggestions.sort((a, b) => {
    // Prioritize higher confidence
    const confidenceDiff = b.confidence - a.confidence;
    if (Math.abs(confidenceDiff) > 0.1) return confidenceDiff;

    // Then by match strength
    const matchA = matches.find((m) => m.id === a.matchId);
    const matchB = matches.find((m) => m.id === b.matchId);
    return (matchB?.sharedCentiMorgans || 0) - (matchA?.sharedCentiMorgans || 0);
  });
}

// Get description for suggestion type
export function getSuggestionTypeDescription(type: SuggestionType): string {
  switch (type) {
    case 'potential-parent':
      return 'Potential Parent or Child';
    case 'potential-sibling':
      return 'Potential Sibling';
    case 'potential-cousin':
      return 'Potential Cousin';
    case 'triangulated-group':
      return 'Triangulated Match (Higher Confidence)';
    case 'shared-ancestor':
    default:
      return 'Shared Ancestor Connection';
  }
}

// Get action description
export function getActionDescription(action: SuggestionAction): string {
  switch (action) {
    case 'connect':
      return 'Add to family tree';
    case 'investigate':
      return 'Research further';
    case 'contact':
      return 'Reach out to match';
  }
}
