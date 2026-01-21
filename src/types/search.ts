import { Location } from './person';

export interface SearchFilters {
  // Text search
  query?: string;

  // Search options
  fuzzyMatch?: boolean; // Enable phonetic/fuzzy matching for name variations

  // Location filters
  location?: Partial<Location>;
  birthPlace?: Partial<Location>;
  deathPlace?: Partial<Location>;

  // Time period filters
  birthYearRange?: {
    start?: number;
    end?: number;
  };
  deathYearRange?: {
    start?: number;
    end?: number;
  };
  livedDuring?: {
    start?: number;
    end?: number;
  };

  // Characteristic filters
  gender?: ('male' | 'female' | 'other' | 'unknown')[];
  occupation?: string[];
  ethnicity?: string[];
  religion?: string[];

  // Relationship filters
  hasChildren?: boolean;
  hasSpouse?: boolean;
  hasParents?: boolean;
  hasDNAProfile?: boolean;

  // Living status
  isLiving?: boolean;
}

export interface SearchResult {
  personId: string;
  score: number; // Relevance score
  matchedFields: string[]; // Which fields matched the search
  highlights?: Record<string, string>; // Highlighted text snippets
}

export interface SearchFacets {
  locations: Array<{ value: string; count: number }>;
  birthYears: Array<{ decade: number; count: number }>;
  occupations: Array<{ value: string; count: number }>;
  ethnicities: Array<{ value: string; count: number }>;
}

export interface SearchState {
  filters: SearchFilters;
  results: SearchResult[];
  facets: SearchFacets;
  totalCount: number;
  isLoading: boolean;
  error?: string;
}

// Browse mode categories for discovery
export interface BrowseCategory {
  type: 'location' | 'timeperiod' | 'characteristic';
  label: string;
  value: string;
  count: number;
  children?: BrowseCategory[];
}
