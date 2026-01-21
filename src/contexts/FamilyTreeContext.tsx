import React, { createContext, useContext, useReducer, useCallback, useEffect, ReactNode } from 'react';
import { Person } from '../types/person';
import { Relationship, PersonRelationships } from '../types/relationship';
import * as personStorage from '../services/storage/personStorage';
import * as relationshipStorage from '../services/storage/relationshipStorage';

export type ViewMode = 'ancestors' | 'descendants' | 'hourglass';

interface FamilyTreeState {
  persons: Map<string, Person>;
  relationships: Relationship[];
  selectedPersonId: string | null;
  rootPersonId: string | null;
  viewMode: ViewMode;
  isLoading: boolean;
  error: string | null;
}

type FamilyTreeAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'LOAD_DATA'; payload: { persons: Person[]; relationships: Relationship[] } }
  | { type: 'ADD_PERSON'; payload: Person }
  | { type: 'UPDATE_PERSON'; payload: Person }
  | { type: 'DELETE_PERSON'; payload: string }
  | { type: 'ADD_RELATIONSHIP'; payload: Relationship }
  | { type: 'UPDATE_RELATIONSHIP'; payload: Relationship }
  | { type: 'DELETE_RELATIONSHIP'; payload: string }
  | { type: 'SELECT_PERSON'; payload: string | null }
  | { type: 'SET_ROOT_PERSON'; payload: string | null }
  | { type: 'SET_VIEW_MODE'; payload: ViewMode };

const initialState: FamilyTreeState = {
  persons: new Map(),
  relationships: [],
  selectedPersonId: null,
  rootPersonId: null,
  viewMode: 'hourglass',
  isLoading: true,
  error: null,
};

function familyTreeReducer(state: FamilyTreeState, action: FamilyTreeAction): FamilyTreeState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };

    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false };

    case 'LOAD_DATA': {
      const persons = new Map(action.payload.persons.map(p => [p.id, p]));
      return {
        ...state,
        persons,
        relationships: action.payload.relationships,
        isLoading: false,
        error: null,
      };
    }

    case 'ADD_PERSON': {
      const newPersons = new Map(state.persons);
      newPersons.set(action.payload.id, action.payload);
      return { ...state, persons: newPersons };
    }

    case 'UPDATE_PERSON': {
      const newPersons = new Map(state.persons);
      newPersons.set(action.payload.id, action.payload);
      return { ...state, persons: newPersons };
    }

    case 'DELETE_PERSON': {
      const newPersons = new Map(state.persons);
      newPersons.delete(action.payload);
      const newRelationships = state.relationships.filter(
        r => r.person1Id !== action.payload && r.person2Id !== action.payload
      );
      return {
        ...state,
        persons: newPersons,
        relationships: newRelationships,
        selectedPersonId: state.selectedPersonId === action.payload ? null : state.selectedPersonId,
        rootPersonId: state.rootPersonId === action.payload ? null : state.rootPersonId,
      };
    }

    case 'ADD_RELATIONSHIP':
      return { ...state, relationships: [...state.relationships, action.payload] };

    case 'UPDATE_RELATIONSHIP':
      return {
        ...state,
        relationships: state.relationships.map(r =>
          r.id === action.payload.id ? action.payload : r
        ),
      };

    case 'DELETE_RELATIONSHIP':
      return {
        ...state,
        relationships: state.relationships.filter(r => r.id !== action.payload),
      };

    case 'SELECT_PERSON':
      return { ...state, selectedPersonId: action.payload };

    case 'SET_ROOT_PERSON':
      return { ...state, rootPersonId: action.payload };

    case 'SET_VIEW_MODE':
      return { ...state, viewMode: action.payload };

    default:
      return state;
  }
}

interface FamilyTreeContextValue {
  state: FamilyTreeState;
  // Data operations
  loadData: () => Promise<void>;
  addPerson: (data: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Person>;
  updatePerson: (id: string, updates: Partial<Person>) => Promise<void>;
  deletePerson: (id: string) => Promise<void>;
  addRelationship: (data: Omit<Relationship, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Relationship>;
  updateRelationship: (id: string, updates: Partial<Relationship>) => Promise<void>;
  deleteRelationship: (id: string) => Promise<void>;
  // Navigation
  selectPerson: (id: string | null) => void;
  setRootPerson: (id: string | null) => void;
  setViewMode: (mode: ViewMode) => void;
  // Helpers
  getPerson: (id: string) => Person | undefined;
  getPersonRelationships: (personId: string) => PersonRelationships;
  getAncestors: (personId: string, generations?: number) => string[];
  getDescendants: (personId: string, generations?: number) => string[];
}

const FamilyTreeContext = createContext<FamilyTreeContextValue | null>(null);

export function FamilyTreeProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(familyTreeReducer, initialState);

  const loadData = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const [persons, relationships] = await Promise.all([
        personStorage.getAllPersons(),
        relationshipStorage.getAllRelationships(),
      ]);
      dispatch({ type: 'LOAD_DATA', payload: { persons, relationships } });
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: (error as Error).message });
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addPerson = useCallback(async (data: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>) => {
    const person = await personStorage.createPerson(data);
    dispatch({ type: 'ADD_PERSON', payload: person });
    return person;
  }, []);

  const updatePerson = useCallback(async (id: string, updates: Partial<Person>) => {
    const updated = await personStorage.updatePerson(id, updates);
    if (updated) {
      dispatch({ type: 'UPDATE_PERSON', payload: updated });
    }
  }, []);

  const deletePerson = useCallback(async (id: string) => {
    await relationshipStorage.deleteRelationshipsForPerson(id);
    await personStorage.deletePerson(id);
    dispatch({ type: 'DELETE_PERSON', payload: id });
  }, []);

  const addRelationship = useCallback(async (data: Omit<Relationship, 'id' | 'createdAt' | 'updatedAt'>) => {
    const relationship = await relationshipStorage.createRelationship(data);
    dispatch({ type: 'ADD_RELATIONSHIP', payload: relationship });
    return relationship;
  }, []);

  const updateRelationship = useCallback(async (id: string, updates: Partial<Relationship>) => {
    const updated = await relationshipStorage.updateRelationship(id, updates);
    if (updated) {
      dispatch({ type: 'UPDATE_RELATIONSHIP', payload: updated });
    }
  }, []);

  const deleteRelationship = useCallback(async (id: string) => {
    await relationshipStorage.deleteRelationship(id);
    dispatch({ type: 'DELETE_RELATIONSHIP', payload: id });
  }, []);

  const selectPerson = useCallback((id: string | null) => {
    dispatch({ type: 'SELECT_PERSON', payload: id });
  }, []);

  const setRootPerson = useCallback((id: string | null) => {
    dispatch({ type: 'SET_ROOT_PERSON', payload: id });
  }, []);

  const setViewMode = useCallback((mode: ViewMode) => {
    dispatch({ type: 'SET_VIEW_MODE', payload: mode });
  }, []);

  const getPerson = useCallback((id: string) => {
    return state.persons.get(id);
  }, [state.persons]);

  const getPersonRelationships = useCallback((personId: string): PersonRelationships => {
    const result: PersonRelationships = {
      personId,
      parents: [],
      children: [],
      spouses: [],
      siblings: [],
    };

    for (const rel of state.relationships) {
      const isPersonPerson1 = rel.person1Id === personId;
      const isPersonPerson2 = rel.person2Id === personId;

      if (!isPersonPerson1 && !isPersonPerson2) continue;

      const otherPersonId = isPersonPerson1 ? rel.person2Id : rel.person1Id;

      switch (rel.type) {
        case 'parent-child':
          if (isPersonPerson1) {
            result.children.push({ relationship: rel, personId: otherPersonId });
          } else {
            result.parents.push({ relationship: rel, personId: otherPersonId });
          }
          break;
        case 'spouse':
          result.spouses.push({ relationship: rel, personId: otherPersonId });
          break;
        case 'sibling':
          result.siblings.push({ relationship: rel, personId: otherPersonId });
          break;
      }
    }

    return result;
  }, [state.relationships]);

  const getAncestors = useCallback((personId: string, generations = 10): string[] => {
    const ancestors: string[] = [];
    const visited = new Set<string>();
    const queue: Array<{ id: string; gen: number }> = [{ id: personId, gen: 0 }];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current.id) || current.gen > generations) continue;
      visited.add(current.id);

      const rels = getPersonRelationships(current.id);
      for (const parent of rels.parents) {
        if (!visited.has(parent.personId)) {
          ancestors.push(parent.personId);
          queue.push({ id: parent.personId, gen: current.gen + 1 });
        }
      }
    }

    return ancestors;
  }, [getPersonRelationships]);

  const getDescendants = useCallback((personId: string, generations = 10): string[] => {
    const descendants: string[] = [];
    const visited = new Set<string>();
    const queue: Array<{ id: string; gen: number }> = [{ id: personId, gen: 0 }];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current.id) || current.gen > generations) continue;
      visited.add(current.id);

      const rels = getPersonRelationships(current.id);
      for (const child of rels.children) {
        if (!visited.has(child.personId)) {
          descendants.push(child.personId);
          queue.push({ id: child.personId, gen: current.gen + 1 });
        }
      }
    }

    return descendants;
  }, [getPersonRelationships]);

  const value: FamilyTreeContextValue = {
    state,
    loadData,
    addPerson,
    updatePerson,
    deletePerson,
    addRelationship,
    updateRelationship,
    deleteRelationship,
    selectPerson,
    setRootPerson,
    setViewMode,
    getPerson,
    getPersonRelationships,
    getAncestors,
    getDescendants,
  };

  return (
    <FamilyTreeContext.Provider value={value}>
      {children}
    </FamilyTreeContext.Provider>
  );
}

export function useFamilyTree() {
  const context = useContext(FamilyTreeContext);
  if (!context) {
    throw new Error('useFamilyTree must be used within a FamilyTreeProvider');
  }
  return context;
}
