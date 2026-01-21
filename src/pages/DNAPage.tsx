import React from 'react';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import { DNADashboard } from '../components/dna';

export function DNAPage() {
  const { state: { persons } } = useFamilyTree();
  const personsArray = Array.from(persons.values());

  return <DNADashboard persons={personsArray} />;
}

export default DNAPage;
