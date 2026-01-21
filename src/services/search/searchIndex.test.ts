import { describe, it, expect, beforeEach } from 'vitest';
import { SearchIndex, tokenize, searchPersons, generateFacets } from './searchIndex';
import { Person } from '../../types/person';

describe('tokenize', () => {
  it('should tokenize text into lowercase words', () => {
    const result = tokenize('John Smith');
    expect(result).toEqual(['john', 'smith']);
  });

  it('should remove punctuation', () => {
    const result = tokenize('Hello, World!');
    expect(result).toEqual(['hello', 'world']);
  });

  it('should filter out single-character tokens', () => {
    const result = tokenize('A big dog');
    expect(result).toEqual(['big', 'dog']);
  });

  it('should handle empty string', () => {
    expect(tokenize('')).toEqual([]);
  });
});

describe('SearchIndex', () => {
  let index: SearchIndex;

  const mockPerson: Person = {
    id: '1',
    firstName: 'John',
    lastName: 'Smith',
    gender: 'male',
    birthPlace: { city: 'Boston', state: 'MA', country: 'USA' },
    occupation: ['Engineer'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  beforeEach(() => {
    index = new SearchIndex();
  });

  it('should add a person and find them by name', () => {
    index.addPerson(mockPerson);
    const scores = index.searchByQuery('john');
    expect(scores.has('1')).toBe(true);
    expect(scores.get('1')).toBeGreaterThan(0);
  });

  it('should find person by location', () => {
    index.addPerson(mockPerson);
    const scores = index.searchByQuery('boston');
    expect(scores.has('1')).toBe(true);
  });

  it('should find person by occupation', () => {
    index.addPerson(mockPerson);
    const scores = index.searchByQuery('engineer');
    expect(scores.has('1')).toBe(true);
  });

  it('should remove a person from the index', () => {
    index.addPerson(mockPerson);
    index.removePerson('1');
    const scores = index.searchByQuery('john');
    expect(scores.has('1')).toBe(false);
  });

  it('should support partial matching', () => {
    index.addPerson(mockPerson);
    const scores = index.searchByQuery('joh');
    expect(scores.has('1')).toBe(true);
  });
});

describe('searchPersons', () => {
  const persons: Person[] = [
    {
      id: '1',
      firstName: 'John',
      lastName: 'Smith',
      gender: 'male',
      birthDate: { year: 1950 },
      birthPlace: { city: 'Boston', state: 'MA', country: 'USA' },
      occupation: ['Engineer'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '2',
      firstName: 'Jane',
      lastName: 'Doe',
      gender: 'female',
      birthDate: { year: 1980 },
      birthPlace: { city: 'New York', state: 'NY', country: 'USA' },
      occupation: ['Doctor'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  let index: SearchIndex;

  beforeEach(() => {
    index = new SearchIndex();
    persons.forEach(p => index.addPerson(p));
  });

  it('should filter by gender', () => {
    const results = searchPersons(persons, { gender: ['female'] }, index);
    expect(results).toHaveLength(1);
    expect(results[0].personId).toBe('2');
  });

  it('should filter by birth year range', () => {
    const results = searchPersons(persons, { birthYearRange: { start: 1960, end: 2000 } }, index);
    expect(results).toHaveLength(1);
    expect(results[0].personId).toBe('2');
  });

  it('should filter by text query', () => {
    const results = searchPersons(persons, { query: 'john' }, index);
    expect(results).toHaveLength(1);
    expect(results[0].personId).toBe('1');
  });
});

describe('generateFacets', () => {
  const persons: Person[] = [
    {
      id: '1',
      firstName: 'John',
      lastName: 'Smith',
      gender: 'male',
      birthDate: { year: 1950 },
      birthPlace: { country: 'USA' },
      occupation: ['Engineer'],
      ethnicity: ['European'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '2',
      firstName: 'Jane',
      lastName: 'Doe',
      gender: 'female',
      birthDate: { year: 1955 },
      birthPlace: { country: 'USA' },
      occupation: ['Doctor'],
      ethnicity: ['European'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  it('should generate location facets', () => {
    const facets = generateFacets(persons);
    expect(facets.locations).toContainEqual({ value: 'USA', count: 2 });
  });

  it('should generate birth decade facets', () => {
    const facets = generateFacets(persons);
    expect(facets.birthYears).toContainEqual({ decade: 1950, count: 2 });
  });

  it('should generate occupation facets', () => {
    const facets = generateFacets(persons);
    expect(facets.occupations).toContainEqual({ value: 'Engineer', count: 1 });
    expect(facets.occupations).toContainEqual({ value: 'Doctor', count: 1 });
  });
});
