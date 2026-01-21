import { Person } from '../../types/person';
import { SearchFilters, SearchResult, SearchFacets } from '../../types/search';
import { getYearFromDateInfo } from '../../utils/dateUtils';

// Simple tokenization for full-text search
export function tokenize(text: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

// Soundex algorithm for phonetic matching
export function soundex(str: string): string {
  if (!str) return '';
  const s = str.toUpperCase().split('');
  const firstLetter = s[0];

  const codes: Record<string, string> = {
    A: '0', E: '0', I: '0', O: '0', U: '0', Y: '0', H: '0', W: '0',
    B: '1', F: '1', P: '1', V: '1',
    C: '2', G: '2', J: '2', K: '2', Q: '2', S: '2', X: '2', Z: '2',
    D: '3', T: '3',
    L: '4',
    M: '5', N: '5',
    R: '6',
  };

  const coded = s
    .map((c) => codes[c] || '0')
    .filter((v, i, arr) => i === 0 || v !== arr[i - 1]) // Remove consecutive duplicates
    .join('')
    .replace(/0/g, ''); // Remove vowels

  return (firstLetter + coded.slice(1)).padEnd(4, '0').substring(0, 4);
}

// Levenshtein distance for fuzzy matching
export function levenshtein(a: string, b: string): number {
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

// Create searchable text from person
export function createSearchableText(person: Person): string {
  const fields = [
    person.firstName,
    person.middleName,
    person.lastName,
    person.maidenName,
    person.nickname,
    ...(person.aliases || []),
    person.birthPlace?.city,
    person.birthPlace?.state,
    person.birthPlace?.country,
    person.deathPlace?.city,
    person.deathPlace?.state,
    person.deathPlace?.country,
    ...(person.occupation || []),
    ...(person.ethnicity || []),
    person.religion,
    person.nationality,
    person.notes,
  ];

  return fields.filter(Boolean).join(' ');
}

// In-memory search index
export class SearchIndex {
  private personTokens: Map<string, Set<string>> = new Map();
  private tokenToPersons: Map<string, Set<string>> = new Map();
  private soundexIndex: Map<string, Set<string>> = new Map();
  private nameTokens: Map<string, Set<string>> = new Map(); // Person ID -> name tokens for fuzzy matching

  addPerson(person: Person): void {
    const text = createSearchableText(person);
    const tokens = tokenize(text);

    // Store tokens for this person
    this.personTokens.set(person.id, new Set(tokens));

    // Update inverted index
    for (const token of tokens) {
      if (!this.tokenToPersons.has(token)) {
        this.tokenToPersons.set(token, new Set());
      }
      this.tokenToPersons.get(token)!.add(person.id);
    }

    // Index name fields for phonetic matching
    const nameFields = [
      person.firstName,
      person.middleName,
      person.lastName,
      person.maidenName,
      person.nickname,
      ...(person.aliases || []),
    ].filter(Boolean) as string[];

    const nameTokensSet = new Set<string>();
    for (const name of nameFields) {
      const nameToken = name.toLowerCase();
      nameTokensSet.add(nameToken);

      // Build soundex index
      const code = soundex(name);
      if (code) {
        if (!this.soundexIndex.has(code)) {
          this.soundexIndex.set(code, new Set());
        }
        this.soundexIndex.get(code)!.add(person.id);
      }
    }
    this.nameTokens.set(person.id, nameTokensSet);
  }

  removePerson(personId: string): void {
    const tokens = this.personTokens.get(personId);
    if (tokens) {
      for (const token of tokens) {
        this.tokenToPersons.get(token)?.delete(personId);
      }
      this.personTokens.delete(personId);
    }

    // Clean up soundex index
    for (const [, persons] of this.soundexIndex) {
      persons.delete(personId);
    }

    this.nameTokens.delete(personId);
  }

  updatePerson(person: Person): void {
    this.removePerson(person.id);
    this.addPerson(person);
  }

  searchByQuery(query: string, fuzzyMatch = false): Map<string, number> {
    const queryTokens = tokenize(query);
    const scores = new Map<string, number>();

    for (const token of queryTokens) {
      // Exact token matches
      const matchingPersons = this.tokenToPersons.get(token);
      if (matchingPersons) {
        for (const personId of matchingPersons) {
          scores.set(personId, (scores.get(personId) || 0) + 1);
        }
      }

      // Prefix matching for partial queries
      for (const [indexToken, persons] of this.tokenToPersons.entries()) {
        if (indexToken.startsWith(token) && indexToken !== token) {
          for (const personId of persons) {
            scores.set(personId, (scores.get(personId) || 0) + 0.5);
          }
        }
      }

      // Fuzzy/phonetic matching
      if (fuzzyMatch) {
        const fuzzyScores = this.searchFuzzy(token);
        for (const [personId, fuzzyScore] of fuzzyScores) {
          // Only add fuzzy scores if not already found by exact match
          if (!matchingPersons?.has(personId)) {
            scores.set(personId, (scores.get(personId) || 0) + fuzzyScore * 0.7);
          }
        }
      }
    }

    return scores;
  }

  // Fuzzy search using soundex and levenshtein distance
  searchFuzzy(query: string, threshold = 2): Map<string, number> {
    const scores = new Map<string, number>();
    const queryLower = query.toLowerCase();
    const querySoundex = soundex(query);

    // Soundex matches (phonetic similarity)
    if (querySoundex) {
      const soundexMatches = this.soundexIndex.get(querySoundex);
      if (soundexMatches) {
        for (const personId of soundexMatches) {
          scores.set(personId, (scores.get(personId) || 0) + 0.8);
        }
      }
    }

    // Levenshtein distance for close name matches
    for (const [personId, names] of this.nameTokens) {
      for (const name of names) {
        const distance = levenshtein(queryLower, name);
        if (distance <= threshold) {
          const similarity = 1 - distance / Math.max(queryLower.length, name.length);
          scores.set(personId, Math.max(scores.get(personId) || 0, similarity));
        }
      }
    }

    return scores;
  }

  clear(): void {
    this.personTokens.clear();
    this.tokenToPersons.clear();
    this.soundexIndex.clear();
    this.nameTokens.clear();
  }
}

// Location index for geographic search
export class LocationIndex {
  private cityIndex: Map<string, Set<string>> = new Map();
  private stateIndex: Map<string, Set<string>> = new Map();
  private countryIndex: Map<string, Set<string>> = new Map();

  addPerson(person: Person): void {
    const locations = [person.birthPlace, person.deathPlace].filter(Boolean);

    for (const loc of locations) {
      if (loc?.city) {
        const key = loc.city.toLowerCase();
        if (!this.cityIndex.has(key)) this.cityIndex.set(key, new Set());
        this.cityIndex.get(key)!.add(person.id);
      }
      if (loc?.state) {
        const key = loc.state.toLowerCase();
        if (!this.stateIndex.has(key)) this.stateIndex.set(key, new Set());
        this.stateIndex.get(key)!.add(person.id);
      }
      if (loc?.country) {
        const key = loc.country.toLowerCase();
        if (!this.countryIndex.has(key)) this.countryIndex.set(key, new Set());
        this.countryIndex.get(key)!.add(person.id);
      }
    }
  }

  removePerson(personId: string): void {
    for (const [, persons] of this.cityIndex) persons.delete(personId);
    for (const [, persons] of this.stateIndex) persons.delete(personId);
    for (const [, persons] of this.countryIndex) persons.delete(personId);
  }

  findByCity(city: string): Set<string> {
    return this.cityIndex.get(city.toLowerCase()) || new Set();
  }

  findByState(state: string): Set<string> {
    return this.stateIndex.get(state.toLowerCase()) || new Set();
  }

  findByCountry(country: string): Set<string> {
    return this.countryIndex.get(country.toLowerCase()) || new Set();
  }

  getLocationClusters(): Array<{ type: 'city' | 'state' | 'country'; value: string; count: number }> {
    const clusters: Array<{ type: 'city' | 'state' | 'country'; value: string; count: number }> = [];

    for (const [city, persons] of this.cityIndex) {
      if (persons.size > 0) {
        clusters.push({ type: 'city', value: city, count: persons.size });
      }
    }

    for (const [state, persons] of this.stateIndex) {
      if (persons.size > 0) {
        clusters.push({ type: 'state', value: state, count: persons.size });
      }
    }

    for (const [country, persons] of this.countryIndex) {
      if (persons.size > 0) {
        clusters.push({ type: 'country', value: country, count: persons.size });
      }
    }

    return clusters.sort((a, b) => b.count - a.count);
  }

  clear(): void {
    this.cityIndex.clear();
    this.stateIndex.clear();
    this.countryIndex.clear();
  }
}

// Main search function
export function searchPersons(
  persons: Person[],
  filters: SearchFilters,
  searchIndex: SearchIndex
): SearchResult[] {
  let candidates = persons;
  const matchedFields: Map<string, string[]> = new Map();

  // Text search using index
  if (filters.query && filters.query.trim()) {
    const scores = searchIndex.searchByQuery(filters.query, filters.fuzzyMatch);
    const matchingIds = new Set(scores.keys());
    candidates = candidates.filter((p) => matchingIds.has(p.id));

    // Record matched field
    candidates.forEach((p) => {
      const fields = matchedFields.get(p.id) || [];
      fields.push('query');
      matchedFields.set(p.id, fields);
    });
  }

  // Location filter
  if (filters.location) {
    candidates = candidates.filter((p) => {
      const matchesBirth =
        (!filters.location!.city || p.birthPlace?.city?.toLowerCase().includes(filters.location!.city.toLowerCase())) &&
        (!filters.location!.state || p.birthPlace?.state?.toLowerCase().includes(filters.location!.state.toLowerCase())) &&
        (!filters.location!.country || p.birthPlace?.country?.toLowerCase().includes(filters.location!.country.toLowerCase()));

      const matchesDeath =
        (!filters.location!.city || p.deathPlace?.city?.toLowerCase().includes(filters.location!.city.toLowerCase())) &&
        (!filters.location!.state || p.deathPlace?.state?.toLowerCase().includes(filters.location!.state.toLowerCase())) &&
        (!filters.location!.country || p.deathPlace?.country?.toLowerCase().includes(filters.location!.country.toLowerCase()));

      if (matchesBirth || matchesDeath) {
        const fields = matchedFields.get(p.id) || [];
        fields.push('location');
        matchedFields.set(p.id, fields);
        return true;
      }
      return false;
    });
  }

  // Birth year range filter
  if (filters.birthYearRange?.start || filters.birthYearRange?.end) {
    candidates = candidates.filter((p) => {
      const birthYear = getYearFromDateInfo(p.birthDate);
      if (!birthYear) return false;

      const meetsStart = !filters.birthYearRange!.start || birthYear >= filters.birthYearRange!.start;
      const meetsEnd = !filters.birthYearRange!.end || birthYear <= filters.birthYearRange!.end;

      if (meetsStart && meetsEnd) {
        const fields = matchedFields.get(p.id) || [];
        fields.push('birthYear');
        matchedFields.set(p.id, fields);
        return true;
      }
      return false;
    });
  }

  // Death year range filter
  if (filters.deathYearRange?.start || filters.deathYearRange?.end) {
    candidates = candidates.filter((p) => {
      const deathYear = getYearFromDateInfo(p.deathDate);
      if (!deathYear) return false;

      const meetsStart = !filters.deathYearRange!.start || deathYear >= filters.deathYearRange!.start;
      const meetsEnd = !filters.deathYearRange!.end || deathYear <= filters.deathYearRange!.end;

      if (meetsStart && meetsEnd) {
        const fields = matchedFields.get(p.id) || [];
        fields.push('deathYear');
        matchedFields.set(p.id, fields);
        return true;
      }
      return false;
    });
  }

  // Gender filter
  if (filters.gender && filters.gender.length > 0) {
    candidates = candidates.filter((p) => {
      if (filters.gender!.includes(p.gender)) {
        const fields = matchedFields.get(p.id) || [];
        fields.push('gender');
        matchedFields.set(p.id, fields);
        return true;
      }
      return false;
    });
  }

  // Occupation filter
  if (filters.occupation && filters.occupation.length > 0) {
    candidates = candidates.filter((p) => {
      if (!p.occupation) return false;
      const matches = filters.occupation!.some((occ) =>
        p.occupation!.some((po) => po.toLowerCase().includes(occ.toLowerCase()))
      );
      if (matches) {
        const fields = matchedFields.get(p.id) || [];
        fields.push('occupation');
        matchedFields.set(p.id, fields);
        return true;
      }
      return false;
    });
  }

  // Ethnicity filter
  if (filters.ethnicity && filters.ethnicity.length > 0) {
    candidates = candidates.filter((p) => {
      if (!p.ethnicity) return false;
      const matches = filters.ethnicity!.some((eth) =>
        p.ethnicity!.some((pe) => pe.toLowerCase().includes(eth.toLowerCase()))
      );
      if (matches) {
        const fields = matchedFields.get(p.id) || [];
        fields.push('ethnicity');
        matchedFields.set(p.id, fields);
        return true;
      }
      return false;
    });
  }

  // Living status filter
  if (filters.isLiving !== undefined) {
    candidates = candidates.filter((p) => p.isLiving === filters.isLiving);
  }

  // Calculate relevance scores
  const queryScores = filters.query ? searchIndex.searchByQuery(filters.query, filters.fuzzyMatch) : new Map();

  const results: SearchResult[] = candidates.map((p) => ({
    personId: p.id,
    score: queryScores.get(p.id) || (matchedFields.get(p.id)?.length || 0),
    matchedFields: matchedFields.get(p.id) || [],
  }));

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  return results;
}

// Generate facets for filtering UI
export function generateFacets(persons: Person[]): SearchFacets {
  const locations: Map<string, number> = new Map();
  const birthDecades: Map<number, number> = new Map();
  const occupations: Map<string, number> = new Map();
  const ethnicities: Map<string, number> = new Map();

  for (const person of persons) {
    // Locations
    const country = person.birthPlace?.country;
    if (country) {
      locations.set(country, (locations.get(country) || 0) + 1);
    }

    // Birth decades
    const birthYear = getYearFromDateInfo(person.birthDate);
    if (birthYear) {
      const decade = Math.floor(birthYear / 10) * 10;
      birthDecades.set(decade, (birthDecades.get(decade) || 0) + 1);
    }

    // Occupations
    for (const occ of person.occupation || []) {
      occupations.set(occ, (occupations.get(occ) || 0) + 1);
    }

    // Ethnicities
    for (const eth of person.ethnicity || []) {
      ethnicities.set(eth, (ethnicities.get(eth) || 0) + 1);
    }
  }

  return {
    locations: Array.from(locations.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count),
    birthYears: Array.from(birthDecades.entries())
      .map(([decade, count]) => ({ decade, count }))
      .sort((a, b) => a.decade - b.decade),
    occupations: Array.from(occupations.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count),
    ethnicities: Array.from(ethnicities.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count),
  };
}
