import { describe, it, expect } from 'vitest';
import {
  segmentsOverlap,
  calculateSharedSegment,
  predictRelationship,
  getRelationshipDescription,
  formatCentiMorgans,
} from './dnaMatching';
import { DNASegment } from '../../types/dna';

describe('segmentsOverlap', () => {
  it('should detect overlapping segments on same chromosome', () => {
    const seg1: DNASegment = { chromosome: 1, startPosition: 100, endPosition: 500, centiMorgans: 20 };
    const seg2: DNASegment = { chromosome: 1, startPosition: 400, endPosition: 800, centiMorgans: 25 };
    expect(segmentsOverlap(seg1, seg2)).toBe(true);
  });

  it('should not detect overlap on different chromosomes', () => {
    const seg1: DNASegment = { chromosome: 1, startPosition: 100, endPosition: 500, centiMorgans: 20 };
    const seg2: DNASegment = { chromosome: 2, startPosition: 100, endPosition: 500, centiMorgans: 20 };
    expect(segmentsOverlap(seg1, seg2)).toBe(false);
  });

  it('should not detect overlap for non-overlapping segments', () => {
    const seg1: DNASegment = { chromosome: 1, startPosition: 100, endPosition: 200, centiMorgans: 10 };
    const seg2: DNASegment = { chromosome: 1, startPosition: 300, endPosition: 400, centiMorgans: 10 };
    expect(segmentsOverlap(seg1, seg2)).toBe(false);
  });
});

describe('calculateSharedSegment', () => {
  it('should calculate shared segment for overlapping segments', () => {
    // Use larger segments to ensure the overlap exceeds 7cM threshold
    const seg1: DNASegment = { chromosome: 1, startPosition: 100, endPosition: 1000, centiMorgans: 50 };
    const seg2: DNASegment = { chromosome: 1, startPosition: 500, endPosition: 1500, centiMorgans: 60 };
    const shared = calculateSharedSegment(seg1, seg2, 'profile2');

    expect(shared).not.toBeNull();
    expect(shared?.startPosition).toBe(500);
    expect(shared?.endPosition).toBe(1000);
    expect(shared?.chromosome).toBe(1);
    expect(shared?.centiMorgans).toBeGreaterThanOrEqual(7);
  });

  it('should return null for segments below 7cM threshold', () => {
    const seg1: DNASegment = { chromosome: 1, startPosition: 100, endPosition: 110, centiMorgans: 2 };
    const seg2: DNASegment = { chromosome: 1, startPosition: 105, endPosition: 115, centiMorgans: 2 };
    const shared = calculateSharedSegment(seg1, seg2, 'profile2');
    expect(shared).toBeNull();
  });
});

describe('predictRelationship', () => {
  it('should predict parent-child for ~3500 cM', () => {
    const result = predictRelationship(3500);
    expect(result.predicted).toBe('parent-child');
    expect(result.confidence).toBe('high');
  });

  it('should predict full-sibling for ~2600 cM', () => {
    const result = predictRelationship(2600);
    expect(result.predicted).toBe('full-sibling');
  });

  it('should predict first-cousin for ~900 cM', () => {
    const result = predictRelationship(900);
    expect(result.predicted).toBe('first-cousin');
  });

  it('should return unknown for very low cM', () => {
    const result = predictRelationship(3);
    expect(result.predicted).toBe('unknown');
    expect(result.confidence).toBe('low');
  });

  it('should return distant-relative for low cM values', () => {
    const result = predictRelationship(10);
    expect(result.predicted).toBe('distant-relative');
  });

  it('should include multiple possible relationships for ambiguous cM values', () => {
    const result = predictRelationship(1800);
    expect(result.possibleRelationships.length).toBeGreaterThan(1);
  });
});

describe('getRelationshipDescription', () => {
  it('should return correct description for parent-child', () => {
    expect(getRelationshipDescription('parent-child')).toBe('Parent or Child');
  });

  it('should return correct description for first-cousin', () => {
    expect(getRelationshipDescription('first-cousin')).toBe('First Cousin');
  });

  it('should handle unknown relationship', () => {
    expect(getRelationshipDescription('unknown')).toBe('Unknown Relationship');
  });
});

describe('formatCentiMorgans', () => {
  it('should format cM with one decimal place', () => {
    expect(formatCentiMorgans(123.456)).toBe('123.5 cM');
  });

  it('should handle whole numbers', () => {
    expect(formatCentiMorgans(100)).toBe('100.0 cM');
  });
});
