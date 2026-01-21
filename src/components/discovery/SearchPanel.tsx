import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Person } from '../../types/person';
import { SearchFilters, SearchResult, SearchFacets } from '../../types/search';
import { SearchIndex, searchPersons, generateFacets } from '../../services/search/searchIndex';
import { Button, Input } from '../common';
import { formatLifespan } from '../../utils/dateUtils';

interface SearchPanelProps {
  persons: Person[];
  onSelectPerson: (personId: string) => void;
  onSetRootPerson: (personId: string) => void;
}

export function SearchPanel({ persons, onSelectPerson, onSetRootPerson }: SearchPanelProps) {
  const [filters, setFilters] = useState<SearchFilters>({});
  const [results, setResults] = useState<SearchResult[]>([]);
  const [facets, setFacets] = useState<SearchFacets | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Create and maintain search index
  const searchIndex = useMemo(() => {
    const index = new SearchIndex();
    persons.forEach((p) => index.addPerson(p));
    return index;
  }, [persons]);

  // Generate facets when persons change
  useEffect(() => {
    setFacets(generateFacets(persons));
  }, [persons]);

  // Perform search when filters change
  useEffect(() => {
    const hasFilters = filters.query || filters.location || filters.birthYearRange ||
      filters.deathYearRange || (filters.gender && filters.gender.length > 0) ||
      (filters.occupation && filters.occupation.length > 0);

    if (hasFilters) {
      const searchResults = searchPersons(persons, filters, searchIndex);
      setResults(searchResults);
    } else {
      // Show all persons sorted by name when no filters
      setResults(
        persons.map((p) => ({ personId: p.id, score: 0, matchedFields: [] }))
          .sort((a, b) => {
            const personA = persons.find((p) => p.id === a.personId);
            const personB = persons.find((p) => p.id === b.personId);
            return (personA?.lastName || '').localeCompare(personB?.lastName || '');
          })
      );
    }
  }, [filters, persons, searchIndex]);

  const handleQueryChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters((prev) => ({ ...prev, query: e.target.value }));
  }, []);

  const handleBirthYearChange = useCallback((field: 'start' | 'end', value: string) => {
    setFilters((prev) => ({
      ...prev,
      birthYearRange: {
        ...prev.birthYearRange,
        [field]: value ? parseInt(value) : undefined,
      },
    }));
  }, []);

  const handleLocationChange = useCallback((field: 'city' | 'state' | 'country', value: string) => {
    setFilters((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        [field]: value || undefined,
      },
    }));
  }, []);

  const handleGenderToggle = useCallback((gender: Person['gender']) => {
    setFilters((prev) => {
      const current = prev.gender || [];
      const newGenders = current.includes(gender)
        ? current.filter((g) => g !== gender)
        : [...current, gender];
      return { ...prev, gender: newGenders.length > 0 ? newGenders : undefined };
    });
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
  }, []);

  const getPersonById = useCallback((id: string) => persons.find((p) => p.id === id), [persons]);

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Search Header */}
      <div className="p-4 border-b">
        <div className="flex gap-2">
          <Input
            placeholder="Search by name, location, or keyword..."
            value={filters.query || ''}
            onChange={handleQueryChange}
            className="flex-1"
          />
          <Button
            variant={showFilters ? 'primary' : 'secondary'}
            onClick={() => setShowFilters(!showFilters)}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          </Button>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="mt-4 space-y-4 pt-4 border-t">
            {/* Location Filters */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Location</h4>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  placeholder="City"
                  value={filters.location?.city || ''}
                  onChange={(e) => handleLocationChange('city', e.target.value)}
                  className="text-sm"
                />
                <Input
                  placeholder="State"
                  value={filters.location?.state || ''}
                  onChange={(e) => handleLocationChange('state', e.target.value)}
                  className="text-sm"
                />
                <Input
                  placeholder="Country"
                  value={filters.location?.country || ''}
                  onChange={(e) => handleLocationChange('country', e.target.value)}
                  className="text-sm"
                />
              </div>
            </div>

            {/* Birth Year Range */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Birth Year Range</h4>
              <div className="flex gap-2 items-center">
                <Input
                  type="number"
                  placeholder="From"
                  value={filters.birthYearRange?.start || ''}
                  onChange={(e) => handleBirthYearChange('start', e.target.value)}
                  className="text-sm w-24"
                />
                <span className="text-gray-400">to</span>
                <Input
                  type="number"
                  placeholder="To"
                  value={filters.birthYearRange?.end || ''}
                  onChange={(e) => handleBirthYearChange('end', e.target.value)}
                  className="text-sm w-24"
                />
              </div>
            </div>

            {/* Gender Filter */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Gender</h4>
              <div className="flex gap-2 flex-wrap">
                {(['male', 'female', 'other', 'unknown'] as const).map((gender) => (
                  <button
                    key={gender}
                    onClick={() => handleGenderToggle(gender)}
                    className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                      filters.gender?.includes(gender)
                        ? 'bg-blue-100 border-blue-500 text-blue-700'
                        : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {gender.charAt(0).toUpperCase() + gender.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Options */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Search Options</h4>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.fuzzyMatch ?? false}
                  onChange={(e) => setFilters(prev => ({ ...prev, fuzzyMatch: e.target.checked }))}
                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-600">
                  Include similar names (finds "Smith" when searching "Smythe")
                </span>
              </label>
              <p className="text-xs text-gray-500 mt-1 ml-6">
                Helps find family with name variations, maiden names, or spelling changes
              </p>
            </div>

            {/* Location Discovery */}
            {facets && facets.locations.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Discover by Location</h4>
                <div className="flex gap-2 flex-wrap">
                  {facets.locations.slice(0, 8).map(({ value, count }) => (
                    <button
                      key={value}
                      onClick={() => setFilters(prev => ({
                        ...prev,
                        location: { country: value },
                      }))}
                      className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                        filters.location?.country === value
                          ? 'bg-blue-100 border-blue-500 text-blue-700'
                          : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {value} ({count})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Facets - Birth Decades */}
            {facets && facets.birthYears.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Browse by Decade</h4>
                <div className="flex gap-1 flex-wrap">
                  {facets.birthYears.slice(0, 10).map(({ decade, count }) => (
                    <button
                      key={decade}
                      onClick={() => setFilters((prev) => ({
                        ...prev,
                        birthYearRange: { start: decade, end: decade + 9 },
                      }))}
                      className="px-2 py-1 text-xs rounded bg-gray-100 hover:bg-gray-200 text-gray-700"
                    >
                      {decade}s ({count})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Clear Filters */}
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear all filters
            </Button>
          </div>
        )}
      </div>

      {/* Results Count */}
      <div className="px-4 py-2 bg-gray-50 border-b text-sm text-gray-600">
        {results.length} {results.length === 1 ? 'person' : 'people'} found
      </div>

      {/* Results List */}
      <div className="flex-1 overflow-y-auto">
        {results.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p>No results found</p>
            <p className="text-sm mt-1">Try adjusting your search or filters</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {results.map((result) => {
              const person = getPersonById(result.personId);
              if (!person) return null;

              return (
                <li
                  key={result.personId}
                  className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => onSelectPerson(result.personId)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-medium ${
                          person.gender === 'male'
                            ? 'bg-blue-500'
                            : person.gender === 'female'
                            ? 'bg-pink-500'
                            : 'bg-gray-500'
                        }`}
                      >
                        {person.firstName.charAt(0)}{person.lastName.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">
                          {person.firstName} {person.lastName}
                          {person.maidenName && (
                            <span className="text-gray-500 font-normal"> (née {person.maidenName})</span>
                          )}
                        </h4>
                        <p className="text-sm text-gray-500">
                          {formatLifespan(person.birthDate, person.deathDate, person.isLiving)}
                          {person.birthPlace?.city && ` • ${person.birthPlace.city}`}
                          {person.birthPlace?.country && `, ${person.birthPlace.country}`}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetRootPerson(result.personId);
                      }}
                      title="Set as root"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                      </svg>
                    </Button>
                  </div>
                  {result.matchedFields.length > 0 && result.score > 0 && (
                    <div className="mt-2 flex gap-1">
                      {result.matchedFields.map((field) => (
                        <span key={field} className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-800 rounded">
                          Matched: {field}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default SearchPanel;
