// Types for unidentified photo analysis feature

export interface AnalysisSummary {
  estimatedAgeRange: string;
  photoTimePeriod: string;
  genderPresentation?: 'masculine' | 'feminine' | 'ambiguous' | 'unknown';
  photoQualityIndicators: string[];
  clothingEraIndicators: string[];
  confidenceLevel: 'high' | 'medium' | 'low';
}

export interface VisualFeatures {
  // Non-sensitive facial structure descriptors
  faceShape?: 'oval' | 'round' | 'square' | 'heart' | 'oblong' | 'unknown';
  distinctiveFeatures: string[]; // e.g., "prominent chin", "high cheekbones"
  hairDescription?: string;
  estimatedAge: {
    min: number;
    max: number;
  };
}

export interface PossibleRelationship {
  relationship: string; // e.g., "Maternal Aunt", "First Cousin", "Grandparent"
  matchedFamilyBranch: string; // e.g., "Mother's side", "Father's side"
  matchedPersonId?: string; // ID of person in tree with similar features
  matchedPersonName?: string;
  confidenceScore: number; // 0-1
  generationOffset: number; // -2 = grandparent, -1 = parent, 0 = same, 1 = child, etc.
  similarityFactors: string[];
}

export interface GeographicContext {
  possibleLocations: string[];
  timeFrameMatch: boolean;
  locationConfidence: number;
}

export interface PhotoAnalysisResult {
  id: string;
  photoId: string;
  photoData: string; // Base64 image data
  fileName: string;
  analysisSummary: AnalysisSummary;
  visualFeatures: VisualFeatures;
  possibleRelationships: PossibleRelationship[];
  supportingFactors: string[];
  geographicContext?: GeographicContext;
  disclaimer: string;
  analyzedAt: string;
  status: 'pending' | 'analyzing' | 'completed' | 'failed';
  error?: string;
}

export interface UnidentifiedPhoto {
  id: string;
  data: string; // Base64 encoded image
  fileName: string;
  mimeType: string;
  caption?: string;
  estimatedDate?: string;
  locationFound?: string;
  notes?: string;
  analysisResult?: PhotoAnalysisResult;
  createdAt: string;
  updatedAt: string;
}

// Request/response types for the analysis service
export interface AnalysisRequest {
  photoData: string;
  fileName: string;
  contextHints?: {
    estimatedYear?: number;
    possibleLocation?: string;
    possibleRelationship?: string;
  };
  familyTreeContext: {
    persons: Array<{
      id: string;
      name: string;
      birthYear?: number;
      deathYear?: number;
      gender: string;
      photoData?: string;
      relationships: string[];
    }>;
  };
}

export interface AnalysisResponse {
  success: boolean;
  result?: PhotoAnalysisResult;
  error?: string;
}
