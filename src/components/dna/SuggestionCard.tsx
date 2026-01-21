import React from 'react';
import { DNASuggestion, DNAMatch, SuggestionType } from '../../types/dna';
import { Person } from '../../types/person';
import { Button } from '../common';
import { getSuggestionTypeDescription, getActionDescription } from '../../services/dna/suggestionEngine';

interface SuggestionCardProps {
  suggestion: DNASuggestion;
  match: DNAMatch;
  matchedPerson?: Person;
  onAccept: () => void;
  onDismiss: () => void;
  onInvestigate: () => void;
}

// Get icon and color for suggestion type
function getSuggestionTypeStyles(type: SuggestionType): { icon: React.ReactNode; bgColor: string; textColor: string } {
  switch (type) {
    case 'potential-parent':
      return {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
        bgColor: 'bg-purple-100',
        textColor: 'text-purple-700',
      };
    case 'potential-sibling':
      return {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        ),
        bgColor: 'bg-blue-100',
        textColor: 'text-blue-700',
      };
    case 'potential-cousin':
      return {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        ),
        bgColor: 'bg-green-100',
        textColor: 'text-green-700',
      };
    case 'triangulated-group':
      return {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        ),
        bgColor: 'bg-amber-100',
        textColor: 'text-amber-700',
      };
    default:
      return {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
        bgColor: 'bg-gray-100',
        textColor: 'text-gray-700',
      };
  }
}

// Confidence meter component
function ConfidenceMeter({ confidence }: { confidence: number }) {
  const percentage = Math.round(confidence * 100);
  const getColor = () => {
    if (percentage >= 70) return 'bg-green-500';
    if (percentage >= 40) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full ${getColor()} transition-all`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-xs text-gray-500 w-8">{percentage}%</span>
    </div>
  );
}

export function SuggestionCard({
  suggestion,
  match,
  matchedPerson,
  onAccept,
  onDismiss,
  onInvestigate,
}: SuggestionCardProps) {
  const styles = getSuggestionTypeStyles(suggestion.type);

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${styles.bgColor}`}>
            <span className={styles.textColor}>{styles.icon}</span>
          </div>
          <div>
            <h4 className="font-medium text-gray-900">
              {matchedPerson
                ? `${matchedPerson.firstName} ${matchedPerson.lastName}`
                : 'Unknown Match'}
            </h4>
            <p className="text-sm text-gray-500">
              {getSuggestionTypeDescription(suggestion.type)}
            </p>
          </div>
        </div>

        {/* Shared DNA Badge */}
        <div className="text-right">
          <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-sm font-medium rounded">
            {match.sharedCentiMorgans.toFixed(1)} cM
          </span>
        </div>
      </div>

      {/* Confidence */}
      <div className="mb-3">
        <p className="text-xs text-gray-500 mb-1">Match Confidence</p>
        <ConfidenceMeter confidence={suggestion.confidence} />
      </div>

      {/* Reasoning */}
      <div className="mb-4">
        <ul className="text-sm text-gray-600 space-y-1">
          {suggestion.reasoning.slice(0, 4).map((reason, index) => (
            <li key={index} className="flex items-start gap-2">
              <svg className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Suggested Action */}
      <div className="mb-4 p-2 bg-gray-50 rounded-lg">
        <p className="text-xs text-gray-500 mb-1">Recommended Action</p>
        <p className="text-sm font-medium text-gray-700">
          {getActionDescription(suggestion.action)}
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        {suggestion.action === 'connect' ? (
          <Button size="sm" onClick={onAccept} className="flex-1">
            Add to Tree
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={onInvestigate} className="flex-1">
            Investigate
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}

export default SuggestionCard;
