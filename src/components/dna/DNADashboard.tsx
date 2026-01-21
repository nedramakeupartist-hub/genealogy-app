import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DNAProfile, DNAMatch, MatchStatus, DNASuggestion } from '../../types/dna';
import { Person } from '../../types/person';
import { Relationship } from '../../types/relationship';
import { Button } from '../common';
import DNAProfileForm from './DNAProfileForm';
import DNAMatchList from './DNAMatchList';
import SuggestionCard from './SuggestionCard';
import * as dnaStorage from '../../services/storage/dnaStorage';
import { compareDNAProfiles, formatCentiMorgans } from '../../services/dna/dnaMatching';
import { generateSuggestions } from '../../services/dna/suggestionEngine';

interface DNADashboardProps {
  persons: Person[];
  relationships?: Relationship[];
}

export function DNADashboard({ persons, relationships = [] }: DNADashboardProps) {
  const [profiles, setProfiles] = useState<DNAProfile[]>([]);
  const [matches, setMatches] = useState<DNAMatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<DNAMatch | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(new Set());
  const [showSuggestions, setShowSuggestions] = useState(true);

  const personsMap = new Map(persons.map((p) => [p.id, p]));

  // Generate suggestions based on matches
  const suggestions = useMemo(() => {
    if (matches.length === 0 || profiles.length === 0) return [];
    const allSuggestions = generateSuggestions(matches, profiles, personsMap, relationships);
    return allSuggestions.filter((s) => !dismissedSuggestions.has(s.id));
  }, [matches, profiles, personsMap, relationships, dismissedSuggestions]);

  const handleDismissSuggestion = useCallback((suggestionId: string) => {
    setDismissedSuggestions((prev) => new Set([...prev, suggestionId]));
  }, []);

  const handleAcceptSuggestion = useCallback((suggestion: DNASuggestion) => {
    // Mark the match as being reviewed
    if (suggestion.matchId) {
      handleStatusChange(suggestion.matchId, 'reviewing');
    }
    // In a full implementation, this would open a dialog to add the relationship
    alert(`This would open a dialog to add ${suggestion.suggestedPersonId ? 'this person' : 'a new connection'} to your family tree.`);
  }, []);

  const handleInvestigateSuggestion = useCallback((suggestion: DNASuggestion) => {
    // Find the match and show details
    const match = matches.find((m) => m.id === suggestion.matchId);
    if (match) {
      setSelectedMatch(match);
    }
  }, [matches]);

  // Load data
  useEffect(() => {
    async function loadData() {
      try {
        const [loadedProfiles, loadedMatches] = await Promise.all([
          dnaStorage.getAllDNAProfiles(),
          dnaStorage.getAllDNAMatches(),
        ]);
        setProfiles(loadedProfiles);
        setMatches(loadedMatches);
      } catch (error) {
        console.error('Failed to load DNA data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const handleAddProfile = useCallback(
    async (data: Omit<DNAProfile, 'id' | 'createdAt' | 'updatedAt'>) => {
      try {
        const profile = await dnaStorage.createDNAProfile(data);
        setProfiles((prev) => [...prev, profile]);
        setShowProfileForm(false);

        // Run matching against existing profiles
        if (profiles.length > 0) {
          setIsProcessing(true);
          const newMatches: DNAMatch[] = [];

          for (const existingProfile of profiles) {
            const matchData = compareDNAProfiles(profile, existingProfile);
            if (matchData) {
              const match = await dnaStorage.createDNAMatch(matchData);
              newMatches.push(match);
            }
          }

          setMatches((prev) => [...prev, ...newMatches]);
          setIsProcessing(false);
        }
      } catch (error) {
        console.error('Failed to add DNA profile:', error);
      }
    },
    [profiles]
  );

  const handleStatusChange = useCallback(async (matchId: string, status: MatchStatus) => {
    try {
      await dnaStorage.updateMatchStatus(matchId, status);
      setMatches((prev) =>
        prev.map((m) => (m.id === matchId ? { ...m, status } : m))
      );
    } catch (error) {
      console.error('Failed to update match status:', error);
    }
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading DNA data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Header Stats */}
      <div className="bg-white border-b p-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-gray-900">DNA Matching</h1>
          <Button onClick={() => setShowProfileForm(true)}>
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Add DNA Profile
          </Button>
        </div>

        <div className="grid grid-cols-5 gap-4">
          <div className="bg-blue-50 rounded-lg p-4">
            <div className="text-2xl font-bold text-blue-600">{profiles.length}</div>
            <div className="text-sm text-gray-600">DNA Profiles</div>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <div className="text-2xl font-bold text-green-600">{matches.length}</div>
            <div className="text-sm text-gray-600">Total Matches</div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-4">
            <div className="text-2xl font-bold text-yellow-600">
              {matches.filter((m) => m.status === 'new').length}
            </div>
            <div className="text-sm text-gray-600">New Matches</div>
          </div>
          <div className="bg-purple-50 rounded-lg p-4">
            <div className="text-2xl font-bold text-purple-600">
              {matches.filter((m) => m.status === 'confirmed').length}
            </div>
            <div className="text-sm text-gray-600">Confirmed</div>
          </div>
          <div
            className="bg-orange-50 rounded-lg p-4 cursor-pointer hover:bg-orange-100 transition-colors"
            onClick={() => setShowSuggestions(!showSuggestions)}
          >
            <div className="text-2xl font-bold text-orange-600">{suggestions.length}</div>
            <div className="text-sm text-gray-600">Suggestions</div>
          </div>
        </div>

        {isProcessing && (
          <div className="mt-4 flex items-center gap-2 text-sm text-blue-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            Processing DNA matches...
          </div>
        )}
      </div>

      {/* Suggestions Panel */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="bg-orange-50 border-b border-orange-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              <h3 className="font-semibold text-orange-900">Suggested Connections</h3>
              <span className="text-sm text-orange-600">({suggestions.length} potential family members)</span>
            </div>
            <button
              onClick={() => setShowSuggestions(false)}
              className="text-orange-600 hover:text-orange-800"
              aria-label="Hide suggestions"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-sm text-orange-700 mb-4">
            Based on DNA matches, these people may be family members you haven&apos;t connected yet.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-80 overflow-y-auto">
            {suggestions.slice(0, 6).map((suggestion) => {
              const match = matches.find((m) => m.id === suggestion.matchId);
              const matchedPerson = suggestion.suggestedPersonId
                ? personsMap.get(suggestion.suggestedPersonId)
                : undefined;

              if (!match) return null;

              return (
                <SuggestionCard
                  key={suggestion.id}
                  suggestion={suggestion}
                  match={match}
                  matchedPerson={matchedPerson}
                  onAccept={() => handleAcceptSuggestion(suggestion)}
                  onDismiss={() => handleDismissSuggestion(suggestion.id)}
                  onInvestigate={() => handleInvestigateSuggestion(suggestion)}
                />
              );
            })}
          </div>
          {suggestions.length > 6 && (
            <p className="text-sm text-orange-600 mt-3 text-center">
              And {suggestions.length - 6} more suggestions...
            </p>
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Profiles Sidebar */}
        <div className="w-64 bg-white border-r overflow-y-auto">
          <div className="p-4 border-b">
            <h3 className="font-medium text-gray-900">DNA Profiles</h3>
          </div>
          {profiles.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
              <p className="text-sm">No DNA profiles yet</p>
              <p className="text-xs mt-1">Add a profile to get started</p>
            </div>
          ) : (
            <ul className="divide-y">
              {profiles.map((profile) => {
                const person = personsMap.get(profile.personId);
                return (
                  <li key={profile.id} className="p-3 hover:bg-gray-50">
                    <div className="font-medium text-sm text-gray-900">
                      {person ? `${person.firstName} ${person.lastName}` : 'Unknown'}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {profile.testingCompany.charAt(0).toUpperCase() +
                        profile.testingCompany.slice(1)}
                      {profile.kitId && ` • ${profile.kitId}`}
                    </div>
                    {profile.maternalHaplogroup && (
                      <div className="text-xs text-gray-400 mt-1">
                        mtDNA: {profile.maternalHaplogroup}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Match List */}
        <div className="flex-1 overflow-hidden">
          <DNAMatchList
            matches={matches}
            profiles={profiles}
            persons={personsMap}
            onStatusChange={handleStatusChange}
            onViewDetails={setSelectedMatch}
          />
        </div>
      </div>

      {/* Profile Form Modal */}
      <DNAProfileForm
        isOpen={showProfileForm}
        onClose={() => setShowProfileForm(false)}
        onSubmit={handleAddProfile}
        persons={persons}
      />

      {/* Match Detail Modal */}
      {selectedMatch && (
        <div
          className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
          onClick={() => setSelectedMatch(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-lg w-full mx-4 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold mb-4">Match Details</h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">Shared DNA</label>
                <div className="text-xl font-bold text-blue-600">
                  {formatCentiMorgans(selectedMatch.sharedCentiMorgans)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Segments</label>
                  <div className="font-medium">{selectedMatch.segmentCount}</div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Largest Segment</label>
                  <div className="font-medium">{formatCentiMorgans(selectedMatch.largestSegmentCm)}</div>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Possible Relationships</label>
                <div className="mt-2 space-y-1">
                  {selectedMatch.possibleRelationships.map((r) => (
                    <div key={r.relationship} className="flex items-center justify-between text-sm">
                      <span>{r.relationship.replace(/-/g, ' ')}</span>
                      <span className="text-gray-500">{(r.probability * 100).toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              </div>
              {selectedMatch.notes && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Notes</label>
                  <p className="text-sm text-gray-700 mt-1">{selectedMatch.notes}</p>
                </div>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="secondary" onClick={() => setSelectedMatch(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DNADashboard;
