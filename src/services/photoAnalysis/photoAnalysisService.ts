import Anthropic from '@anthropic-ai/sdk';
import { v4 as uuidv4 } from 'uuid';
import {
  PhotoAnalysisResult,
  AnalysisRequest,
  AnalysisResponse,
  PossibleRelationship,
  VisualFeatures,
  AnalysisSummary,
} from '../../types/photoAnalysis';
import { Person } from '../../types/person';
import { getApiKey } from './config';

const DISCLAIMER = 'These results are probabilistic estimates based on visual feature comparison and should be verified by the user. This analysis does not perform facial recognition for identity confirmation.';

function getClient(): Anthropic {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('API key not configured. Please enter your Anthropic API key.');
  }
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

// Extract base64 data and media type from a data URL
function parseDataUrl(dataUrl: string): { base64: string; mediaType: string } {
  const match = dataUrl.match(/^data:(image\/\w+);base64,(.+)$/);
  if (match) {
    return { mediaType: match[1], base64: match[2] };
  }
  // If it's already raw base64, assume JPEG
  return { mediaType: 'image/jpeg', base64: dataUrl };
}

// Call Claude Vision to analyze a single photo
async function callClaudeVisionAnalyze(
  photoData: string,
  contextHints?: AnalysisRequest['contextHints']
): Promise<{ visualFeatures: VisualFeatures; summary: AnalysisSummary }> {
  const client = getClient();
  const { base64, mediaType } = parseDataUrl(photoData);

  const contextInfo = contextHints
    ? `\nContext provided by the user: Estimated year: ${contextHints.estimatedYear || 'unknown'}, Location: ${contextHints.possibleLocation || 'unknown'}.`
    : '';

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
              data: base64,
            },
          },
          {
            type: 'text',
            text: `Analyze this photo for genealogy research. Extract visual features of the person(s) shown.${contextInfo}

Respond with ONLY valid JSON in this exact format:
{
  "estimatedAge": { "min": <number>, "max": <number> },
  "genderPresentation": "<masculine|feminine|ambiguous|unknown>",
  "photoTimePeriod": "<e.g. circa 1960-1970>",
  "photoQualityIndicators": ["<e.g. black and white>", "<e.g. studio portrait>"],
  "clothingEraIndicators": ["<e.g. 1960s style dress>"],
  "faceShape": "<oval|round|square|heart|oblong|unknown>",
  "distinctiveFeatures": ["<e.g. high cheekbones>"],
  "hairDescription": "<description>",
  "confidenceLevel": "<high|medium|low>"
}

Focus on observable visual features useful for comparing family resemblance. Do not attempt to identify anyone.`,
          },
        ],
      },
    ],
  });

  const text = response.content[0].type === 'text' ? response.content[0].text : '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Failed to parse analysis response from Claude');
  }

  const parsed = JSON.parse(jsonMatch[0]);

  const visualFeatures: VisualFeatures = {
    faceShape: parsed.faceShape || 'unknown',
    distinctiveFeatures: parsed.distinctiveFeatures || [],
    hairDescription: parsed.hairDescription,
    estimatedAge: {
      min: parsed.estimatedAge?.min ?? 30,
      max: parsed.estimatedAge?.max ?? 50,
    },
  };

  const summary: AnalysisSummary = {
    estimatedAgeRange: `${visualFeatures.estimatedAge.min}–${visualFeatures.estimatedAge.max}`,
    photoTimePeriod: parsed.photoTimePeriod || 'Unknown',
    genderPresentation: parsed.genderPresentation || 'unknown',
    photoQualityIndicators: parsed.photoQualityIndicators || [],
    clothingEraIndicators: parsed.clothingEraIndicators || [],
    confidenceLevel: parsed.confidenceLevel || 'medium',
  };

  return { visualFeatures, summary };
}

// Call Claude Vision to compare two photos
async function callClaudeVisionCompare(
  photo1Data: string,
  photo2Data: string
): Promise<{ similarity: number; sharedFeatures: string[]; assessment: string }> {
  const client = getClient();
  const img1 = parseDataUrl(photo1Data);
  const img2 = parseDataUrl(photo2Data);

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 512,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: img1.mediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
              data: img1.base64,
            },
          },
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: img2.mediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
              data: img2.base64,
            },
          },
          {
            type: 'text',
            text: `Compare these two photos for potential family resemblance in a genealogy context.

Respond with ONLY valid JSON in this exact format:
{
  "similarity": <number 0-1>,
  "sharedFeatures": ["<e.g. similar nose shape>", "<e.g. matching eye spacing>"],
  "assessment": "<brief assessment of whether they could be related>"
}

Focus on structural facial features, not superficial similarities like clothing or hairstyle. Do not attempt to identify anyone.`,
          },
        ],
      },
    ],
  });

  const text = response.content[0].type === 'text' ? response.content[0].text : '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { similarity: 0.5, sharedFeatures: ['Comparison inconclusive'], assessment: 'Unable to parse comparison' };
  }

  const parsed = JSON.parse(jsonMatch[0]);
  return {
    similarity: Math.max(0, Math.min(1, parsed.similarity ?? 0.5)),
    sharedFeatures: parsed.sharedFeatures || [],
    assessment: parsed.assessment || 'No assessment available',
  };
}

// Calculate generation offset based on birth years
function calculateGenerationOffset(
  estimatedAge: { min: number; max: number },
  photoYear: number,
  personBirthYear?: number
): number {
  if (!personBirthYear) return 0;

  const estimatedBirthYear = photoYear - ((estimatedAge.min + estimatedAge.max) / 2);
  const yearDiff = personBirthYear - estimatedBirthYear;

  // Roughly 25 years per generation
  return Math.round(yearDiff / 25);
}

// Build family tree context for analysis
export function buildFamilyTreeContext(
  persons: Person[],
  relationships: Array<{ person1Id: string; person2Id: string; type: string }>
): AnalysisRequest['familyTreeContext'] {
  return {
    persons: persons.map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      birthYear: p.birthDate?.year,
      deathYear: p.deathDate?.year,
      gender: p.gender,
      photoData: p.photos?.[0]?.data,
      relationships: relationships
        .filter((r) => r.person1Id === p.id || r.person2Id === p.id)
        .map((r) => r.type),
    })),
  };
}

// Generate relationship suggestions using AI comparison
async function generateRelationshipSuggestions(
  photoData: string,
  visualFeatures: VisualFeatures,
  familyContext: AnalysisRequest['familyTreeContext'],
  photoYear: number
): Promise<PossibleRelationship[]> {
  const suggestions: PossibleRelationship[] = [];
  const personsWithPhotos = familyContext.persons.filter((p) => p.photoData);

  // Compare against each family member who has a photo
  const comparisons = await Promise.allSettled(
    personsWithPhotos.map(async (person) => {
      const comparison = await callClaudeVisionCompare(photoData, person.photoData!);
      return { person, comparison };
    })
  );

  for (const result of comparisons) {
    if (result.status !== 'fulfilled') continue;
    const { person, comparison } = result.value;

    const generationOffset = calculateGenerationOffset(
      visualFeatures.estimatedAge,
      photoYear,
      person.birthYear
    );

    // Determine relationship type based on generation offset
    let relationshipType = 'Unknown Relative';
    if (generationOffset === 0) {
      relationshipType = 'Sibling or Cousin';
    } else if (generationOffset === -1) {
      relationshipType = 'Parent, Aunt, or Uncle';
    } else if (generationOffset === -2) {
      relationshipType = 'Grandparent or Great Aunt/Uncle';
    } else if (generationOffset === 1) {
      relationshipType = 'Child, Niece, or Nephew';
    } else if (generationOffset === 2) {
      relationshipType = 'Grandchild';
    }

    // Combine visual similarity with generation alignment for confidence
    const generationAlignmentBonus = Math.abs(generationOffset) <= 2 ? 0.1 : 0;
    const confidenceScore = Math.min(1, comparison.similarity + generationAlignmentBonus);

    suggestions.push({
      relationship: relationshipType,
      matchedFamilyBranch: person.relationships.length > 0 ? person.relationships[0] : 'Unknown branch',
      matchedPersonId: person.id,
      matchedPersonName: person.name,
      confidenceScore: Math.round(confidenceScore * 100) / 100,
      generationOffset,
      similarityFactors: [
        ...comparison.sharedFeatures,
        comparison.assessment,
        `Generation offset: ${generationOffset}`,
      ],
    });
  }

  // Sort by confidence score, return top 5
  return suggestions.sort((a, b) => b.confidenceScore - a.confidenceScore).slice(0, 5);
}

// Main analysis function
export async function analyzeUnidentifiedPhoto(
  request: AnalysisRequest
): Promise<AnalysisResponse> {
  try {
    const photoId = uuidv4();
    const currentYear = new Date().getFullYear();
    const estimatedPhotoYear = request.contextHints?.estimatedYear || currentYear - 30;

    // Call Claude Vision for photo analysis
    const { visualFeatures, summary: analysisSummary } = await callClaudeVisionAnalyze(
      request.photoData,
      request.contextHints
    );

    // Generate relationship suggestions with AI-powered comparison
    const possibleRelationships = await generateRelationshipSuggestions(
      request.photoData,
      visualFeatures,
      request.familyTreeContext,
      estimatedPhotoYear
    );

    const personsWithPhotos = request.familyTreeContext.persons.filter((p) => p.photoData).length;
    const supportingFactors = [
      `AI vision analysis completed with ${analysisSummary.confidenceLevel} confidence`,
      `Family tree context: ${request.familyTreeContext.persons.length} persons (${personsWithPhotos} with photos)`,
      `Estimated photo era: ${analysisSummary.photoTimePeriod}`,
    ];
    if (visualFeatures.distinctiveFeatures.length > 0) {
      supportingFactors.push(`Distinctive features detected: ${visualFeatures.distinctiveFeatures.join(', ')}`);
    }

    const result: PhotoAnalysisResult = {
      id: uuidv4(),
      photoId,
      photoData: request.photoData,
      fileName: request.fileName,
      analysisSummary,
      visualFeatures,
      possibleRelationships,
      supportingFactors,
      disclaimer: DISCLAIMER,
      analyzedAt: new Date().toISOString(),
      status: 'completed',
    };

    return {
      success: true,
      result,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Analysis failed',
    };
  }
}

// Format analysis result as structured JSON (for display/export)
export function formatAnalysisAsJSON(result: PhotoAnalysisResult): string {
  const formatted = {
    analysis_summary: {
      estimated_age_range: result.analysisSummary.estimatedAgeRange,
      photo_time_period: result.analysisSummary.photoTimePeriod,
      gender_presentation: result.analysisSummary.genderPresentation,
      confidence_level: result.analysisSummary.confidenceLevel,
    },
    possible_relationships: result.possibleRelationships.map((r) => ({
      relationship: r.relationship,
      matched_family_branch: r.matchedFamilyBranch,
      matched_person: r.matchedPersonName,
      confidence_score: r.confidenceScore,
      similarity_factors: r.similarityFactors,
    })),
    supporting_factors: result.supportingFactors,
    disclaimer: result.disclaimer,
  };

  return JSON.stringify(formatted, null, 2);
}

// Compare two photos for visual similarity
export async function comparePhotos(
  photo1Data: string,
  photo2Data: string
): Promise<{ similarity: number; factors: string[] }> {
  try {
    const result = await callClaudeVisionCompare(photo1Data, photo2Data);
    return {
      similarity: result.similarity,
      factors: [...result.sharedFeatures, result.assessment],
    };
  } catch {
    return {
      similarity: 0.5,
      factors: ['Comparison failed — check API key configuration'],
    };
  }
}

// Get relationship type description
export function getRelationshipDescription(relationship: string, confidence: number): string {
  const confidenceLabel = confidence >= 0.7 ? 'likely' : confidence >= 0.4 ? 'possibly' : 'potentially';
  return `${confidenceLabel} a ${relationship}`;
}
