import React, { useState } from 'react';
import { PhotoAnalysisResult, PossibleRelationship } from '../../types/photoAnalysis';
import { Button } from '../common';
import { formatAnalysisAsJSON } from '../../services/photoAnalysis/photoAnalysisService';

interface PhotoAnalysisResultsProps {
  result: PhotoAnalysisResult;
  onViewPerson?: (personId: string) => void;
  onNewAnalysis: () => void;
}

function ConfidenceBar({ score }: { score: number }) {
  const percentage = Math.round(score * 100);
  const getColor = () => {
    if (percentage >= 70) return 'bg-green-500';
    if (percentage >= 40) return 'bg-yellow-500';
    return 'bg-red-400';
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full ${getColor()} transition-all`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-sm text-gray-600 w-12">{percentage}%</span>
    </div>
  );
}

function RelationshipCard({
  relationship,
  rank,
  onViewPerson,
}: {
  relationship: PossibleRelationship;
  rank: number;
  onViewPerson?: (personId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
              rank === 1 ? 'bg-blue-600' : rank === 2 ? 'bg-blue-400' : 'bg-gray-400'
            }`}
          >
            {rank}
          </div>
          <div>
            <h4 className="font-medium text-gray-900">{relationship.relationship}</h4>
            <p className="text-sm text-gray-500">{relationship.matchedFamilyBranch}</p>
          </div>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-gray-400 hover:text-gray-600"
        >
          <svg
            className={`w-5 h-5 transition-transform ${expanded ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      <div className="mt-3">
        <p className="text-xs text-gray-500 mb-1">Confidence Score</p>
        <ConfidenceBar score={relationship.confidenceScore} />
      </div>

      {relationship.matchedPersonName && (
        <div className="mt-3 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Compared with: <span className="font-medium">{relationship.matchedPersonName}</span>
          </p>
          {onViewPerson && relationship.matchedPersonId && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onViewPerson(relationship.matchedPersonId!)}
            >
              View in Tree
            </Button>
          )}
        </div>
      )}

      {expanded && (
        <div className="mt-4 pt-4 border-t">
          <h5 className="text-sm font-medium text-gray-700 mb-2">Similarity Factors</h5>
          <ul className="space-y-1">
            {relationship.similarityFactors.map((factor, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                <svg className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                {factor}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-gray-500">
            Generation offset: {relationship.generationOffset > 0 ? '+' : ''}
            {relationship.generationOffset} (
            {relationship.generationOffset === 0
              ? 'same generation'
              : relationship.generationOffset < 0
              ? `${Math.abs(relationship.generationOffset)} generation(s) older`
              : `${relationship.generationOffset} generation(s) younger`}
            )
          </p>
        </div>
      )}
    </div>
  );
}

export function PhotoAnalysisResults({
  result,
  onViewPerson,
  onNewAnalysis,
}: PhotoAnalysisResultsProps) {
  const [showJSON, setShowJSON] = useState(false);

  const handleExportJSON = () => {
    const json = formatAnalysisAsJSON(result);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `photo-analysis-${result.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border">
      {/* Header */}
      <div className="p-6 border-b">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Analysis Results</h2>
            <p className="text-sm text-gray-500 mt-1">
              Analyzed on {new Date(result.analyzedAt).toLocaleString()}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowJSON(!showJSON)}>
              {showJSON ? 'Hide' : 'View'} JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportJSON}>
              Export
            </Button>
            <Button variant="secondary" size="sm" onClick={onNewAnalysis}>
              New Analysis
            </Button>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Photo Preview */}
          <div className="lg:col-span-1">
            <div className="sticky top-4">
              <img
                src={result.photoData}
                alt="Analyzed photo"
                className="w-full rounded-lg shadow-md"
              />
              <p className="text-sm text-gray-500 mt-2 text-center">{result.fileName}</p>
            </div>
          </div>

          {/* Results */}
          <div className="lg:col-span-2 space-y-6">
            {/* Summary */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-medium text-gray-900 mb-3">Analysis Summary</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500">Estimated Age Range</p>
                  <p className="font-medium">{result.analysisSummary.estimatedAgeRange}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Photo Time Period</p>
                  <p className="font-medium">{result.analysisSummary.photoTimePeriod}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Gender Presentation</p>
                  <p className="font-medium capitalize">
                    {result.analysisSummary.genderPresentation || 'Not determined'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Analysis Confidence</p>
                  <p className={`font-medium capitalize ${
                    result.analysisSummary.confidenceLevel === 'high'
                      ? 'text-green-600'
                      : result.analysisSummary.confidenceLevel === 'medium'
                      ? 'text-yellow-600'
                      : 'text-red-600'
                  }`}>
                    {result.analysisSummary.confidenceLevel}
                  </p>
                </div>
              </div>
            </div>

            {/* Possible Relationships */}
            <div>
              <h3 className="font-medium text-gray-900 mb-3">
                Possible Relationships ({result.possibleRelationships.length})
              </h3>
              {result.possibleRelationships.length > 0 ? (
                <div className="space-y-3">
                  {result.possibleRelationships.map((rel, index) => (
                    <RelationshipCard
                      key={index}
                      relationship={rel}
                      rank={index + 1}
                      onViewPerson={onViewPerson}
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 bg-gray-50 rounded-lg">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <p className="text-gray-500">No potential matches found</p>
                  <p className="text-sm text-gray-400 mt-1">
                    Try adding more family members with photos to your tree
                  </p>
                </div>
              )}
            </div>

            {/* Supporting Factors */}
            <div>
              <h3 className="font-medium text-gray-900 mb-3">Supporting Factors</h3>
              <ul className="space-y-2">
                {result.supportingFactors.map((factor, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                    <svg className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                    {factor}
                  </li>
                ))}
              </ul>
            </div>

            {/* Disclaimer */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex gap-3">
                <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <div className="text-sm text-amber-800">
                  <p className="font-medium">Important Disclaimer</p>
                  <p className="mt-1">{result.disclaimer}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* JSON View */}
        {showJSON && (
          <div className="mt-6 pt-6 border-t">
            <h3 className="font-medium text-gray-900 mb-3">Structured JSON Output</h3>
            <pre className="bg-gray-900 text-green-400 p-4 rounded-lg overflow-x-auto text-sm">
              {formatAnalysisAsJSON(result)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

export default PhotoAnalysisResults;
