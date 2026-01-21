import {
  DNAProfile,
  DNASegment,
  DNAMatch,
  SharedSegment,
  PredictedRelationship,
  RELATIONSHIP_RANGES,
} from '../../types/dna';

// Calculate overlap between two segments on the same chromosome
export function segmentsOverlap(seg1: DNASegment, seg2: DNASegment): boolean {
  if (seg1.chromosome !== seg2.chromosome) return false;
  return seg1.startPosition <= seg2.endPosition && seg2.startPosition <= seg1.endPosition;
}

// Calculate the shared portion of overlapping segments
export function calculateSharedSegment(
  seg1: DNASegment,
  seg2: DNASegment,
  matchProfileId: string
): SharedSegment | null {
  if (!segmentsOverlap(seg1, seg2)) return null;

  const startPosition = Math.max(seg1.startPosition, seg2.startPosition);
  const endPosition = Math.min(seg1.endPosition, seg2.endPosition);

  // Calculate cM proportionally (simplified)
  const overlapRatio = (endPosition - startPosition) / (seg1.endPosition - seg1.startPosition);
  const sharedCm = seg1.centiMorgans * overlapRatio;

  // Only count segments >= 7 cM (common threshold for IBD)
  if (sharedCm < 7) return null;

  return {
    chromosome: seg1.chromosome,
    startPosition,
    endPosition,
    centiMorgans: sharedCm,
    snpCount: seg1.snpCount ? Math.round((seg1.snpCount * overlapRatio)) : undefined,
    matchProfileId,
  };
}

// Find all shared segments between two profiles
export function findSharedSegments(
  profile1: DNAProfile,
  profile2: DNAProfile
): SharedSegment[] {
  const sharedSegments: SharedSegment[] = [];

  if (!profile1.segments || !profile2.segments) return sharedSegments;

  for (const seg1 of profile1.segments) {
    for (const seg2 of profile2.segments) {
      const shared = calculateSharedSegment(seg1, seg2, profile2.id);
      if (shared) {
        sharedSegments.push(shared);
      }
    }
  }

  return sharedSegments;
}

// Predict relationship based on shared centiMorgans
export function predictRelationship(
  sharedCm: number
): {
  predicted: PredictedRelationship;
  possibleRelationships: Array<{ relationship: PredictedRelationship; probability: number }>;
  confidence: 'high' | 'medium' | 'low';
} {
  // Find matching ranges
  const matchingRanges = RELATIONSHIP_RANGES.filter(
    (range) => sharedCm >= range.minCm && sharedCm <= range.maxCm
  );

  if (matchingRanges.length === 0) {
    // Below minimum threshold
    if (sharedCm < 6) {
      return {
        predicted: 'unknown',
        possibleRelationships: [],
        confidence: 'low',
      };
    }
    // Very distant relative
    return {
      predicted: 'distant-relative',
      possibleRelationships: [{ relationship: 'distant-relative', probability: 0.9 }],
      confidence: 'low',
    };
  }

  // Calculate probabilities based on distance from average
  const possibleRelationships = matchingRanges.map((range) => {
    const distanceFromAverage = Math.abs(sharedCm - range.averageCm);
    const rangeWidth = range.maxCm - range.minCm;
    const normalizedDistance = rangeWidth > 0 ? distanceFromAverage / rangeWidth : 0;
    const probability = Math.max(0.1, 1 - normalizedDistance);

    return {
      relationship: range.relationship,
      probability,
    };
  });

  // Normalize probabilities
  const totalProb = possibleRelationships.reduce((sum, r) => sum + r.probability, 0);
  possibleRelationships.forEach((r) => {
    r.probability = r.probability / totalProb;
  });

  // Sort by probability
  possibleRelationships.sort((a, b) => b.probability - a.probability);

  // Determine confidence based on number of possibilities and top probability
  let confidence: 'high' | 'medium' | 'low';
  if (possibleRelationships.length === 1 && possibleRelationships[0].probability > 0.8) {
    confidence = 'high';
  } else if (possibleRelationships[0].probability > 0.5) {
    confidence = 'medium';
  } else {
    confidence = 'low';
  }

  return {
    predicted: possibleRelationships[0].relationship,
    possibleRelationships,
    confidence,
  };
}

// Compare two DNA profiles and create a match record
export function compareDNAProfiles(
  profile1: DNAProfile,
  profile2: DNAProfile
): Omit<DNAMatch, 'id' | 'createdAt' | 'updatedAt'> | null {
  const sharedSegments = findSharedSegments(profile1, profile2);

  if (sharedSegments.length === 0) {
    return null;
  }

  const sharedCentiMorgans = sharedSegments.reduce((sum, seg) => sum + seg.centiMorgans, 0);
  const largestSegmentCm = Math.max(...sharedSegments.map((seg) => seg.centiMorgans));

  const prediction = predictRelationship(sharedCentiMorgans);

  return {
    profile1Id: profile1.id,
    profile2Id: profile2.id,
    sharedCentiMorgans,
    sharedSegments,
    largestSegmentCm,
    segmentCount: sharedSegments.length,
    predictedRelationship: prediction.predicted,
    possibleRelationships: prediction.possibleRelationships,
    confidenceLevel: prediction.confidence,
    status: 'new',
  };
}

// Get human-readable relationship description
export function getRelationshipDescription(relationship: PredictedRelationship): string {
  const descriptions: Record<PredictedRelationship, string> = {
    'self': 'Identical twin or self',
    'parent-child': 'Parent or Child',
    'full-sibling': 'Full Sibling',
    'half-sibling': 'Half-Sibling',
    'grandparent-grandchild': 'Grandparent or Grandchild',
    'aunt-uncle-niece-nephew': 'Aunt/Uncle or Niece/Nephew',
    'first-cousin': 'First Cousin',
    'first-cousin-once-removed': 'First Cousin Once Removed',
    'second-cousin': 'Second Cousin',
    'second-cousin-once-removed': 'Second Cousin Once Removed',
    'third-cousin': 'Third Cousin',
    'distant-relative': 'Distant Relative (4th cousin or more)',
    'unknown': 'Unknown Relationship',
  };

  return descriptions[relationship] || 'Unknown';
}

// Get confidence badge color
export function getConfidenceColor(confidence: 'high' | 'medium' | 'low'): string {
  switch (confidence) {
    case 'high':
      return 'bg-green-100 text-green-800';
    case 'medium':
      return 'bg-yellow-100 text-yellow-800';
    case 'low':
      return 'bg-red-100 text-red-800';
  }
}

// Format cM for display
export function formatCentiMorgans(cm: number): string {
  return cm.toFixed(1) + ' cM';
}

// Parse raw DNA data from common formats (simplified)
export function parseRawDNAData(rawData: string, format: 'ancestry' | '23andme' | 'ftdna' | 'other'): DNASegment[] {
  const segments: DNASegment[] = [];
  const lines = rawData.split('\n');

  // Skip header lines
  let dataStartIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('chromosome') || lines[i].includes('Chr') || lines[i].match(/^\d/)) {
      dataStartIndex = lines[i].match(/^\d/) ? i : i + 1;
      break;
    }
  }

  for (let i = dataStartIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = line.split(/[\t,]/);
    if (parts.length >= 4) {
      const chromosome = parts[0].replace('chr', '').replace('X', 'X');
      const startPosition = parseInt(parts[1]);
      const endPosition = parseInt(parts[2]);
      const cm = parseFloat(parts[3]) || ((endPosition - startPosition) / 1000000); // Estimate if not provided

      if (!isNaN(startPosition) && !isNaN(endPosition) && cm > 0) {
        segments.push({
          chromosome: chromosome === 'X' ? 'X' : parseInt(chromosome),
          startPosition,
          endPosition,
          centiMorgans: cm,
          snpCount: parts[4] ? parseInt(parts[4]) : undefined,
        });
      }
    }
  }

  return segments;
}
