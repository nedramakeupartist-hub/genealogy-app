import React, { useState } from 'react';
import { DNAMatch, DNAProfile, MatchStatus } from '../../types/dna';
import { Person } from '../../types/person';
import { Button, Select } from '../common';
import {
  getRelationshipDescription,
  getConfidenceColor,
  formatCentiMorgans,
} from '../../services/dna/dnaMatching';

interface DNAMatchListProps {
  matches: DNAMatch[];
  profiles: DNAProfile[];
  persons: Map<string, Person>;
  onStatusChange: (matchId: string, status: MatchStatus) => void;
  onViewDetails: (match: DNAMatch) => void;
}

const statusOptions = [
  { value: 'new', label: 'New' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
];

const statusColors: Record<MatchStatus, string> = {
  new: 'bg-blue-100 text-blue-800',
  reviewing: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-green-100 text-green-800',
  contacted: 'bg-purple-100 text-purple-800',
  resolved: 'bg-gray-100 text-gray-800',
  dismissed: 'bg-red-100 text-red-800',
};

export function DNAMatchList({
  matches,
  profiles,
  persons,
  onStatusChange,
  onViewDetails,
}: DNAMatchListProps) {
  const [filterStatus, setFilterStatus] = useState<MatchStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'cm' | 'date'>('cm');

  const getPersonForProfile = (profileId: string): Person | undefined => {
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile) return undefined;
    return persons.get(profile.personId);
  };

  const filteredMatches = matches
    .filter((m) => filterStatus === 'all' || m.status === filterStatus)
    .sort((a, b) => {
      if (sortBy === 'cm') {
        return b.sharedCentiMorgans - a.sharedCentiMorgans;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const newMatchCount = matches.filter((m) => m.status === 'new').length;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b bg-white">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            DNA Matches
            {newMatchCount > 0 && (
              <span className="ml-2 px-2 py-0.5 text-sm bg-blue-600 text-white rounded-full">
                {newMatchCount} new
              </span>
            )}
          </h2>
        </div>

        <div className="flex gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600">Status:</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as MatchStatus | 'all')}
              className="text-sm border border-gray-300 rounded-lg px-2 py-1"
            >
              <option value="all">All</option>
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600">Sort:</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'cm' | 'date')}
              className="text-sm border border-gray-300 rounded-lg px-2 py-1"
            >
              <option value="cm">Shared DNA</option>
              <option value="date">Date Added</option>
            </select>
          </div>
        </div>
      </div>

      {/* Match List */}
      <div className="flex-1 overflow-y-auto">
        {filteredMatches.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <svg
              className="w-12 h-12 mx-auto text-gray-300 mb-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
            <p>No DNA matches found</p>
            <p className="text-sm mt-1">Upload DNA profiles to find matches</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {filteredMatches.map((match) => {
              const matchPerson = getPersonForProfile(match.profile2Id);

              return (
                <li
                  key={match.id}
                  className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => onViewDetails(match)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-gray-900">
                          {matchPerson
                            ? `${matchPerson.firstName} ${matchPerson.lastName}`
                            : 'Unknown Person'}
                        </h4>
                        <span className={`px-2 py-0.5 text-xs rounded-full ${statusColors[match.status]}`}>
                          {match.status}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <span className="font-semibold text-blue-600">
                          {formatCentiMorgans(match.sharedCentiMorgans)}
                        </span>
                        <span>{match.segmentCount} segments</span>
                        <span>Largest: {formatCentiMorgans(match.largestSegmentCm)}</span>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-sm text-gray-700">
                          {getRelationshipDescription(match.predictedRelationship)}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-xs rounded-full ${getConfidenceColor(
                            match.confidenceLevel
                          )}`}
                        >
                          {match.confidenceLevel} confidence
                        </span>
                      </div>

                      {match.possibleRelationships.length > 1 && (
                        <div className="mt-2 text-xs text-gray-500">
                          Also possible:{' '}
                          {match.possibleRelationships
                            .slice(1, 3)
                            .map((r) => getRelationshipDescription(r.relationship))
                            .join(', ')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={match.status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          e.stopPropagation();
                          onStatusChange(match.id, e.target.value as MatchStatus);
                        }}
                        className="text-sm border border-gray-300 rounded px-2 py-1"
                      >
                        {statusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default DNAMatchList;
