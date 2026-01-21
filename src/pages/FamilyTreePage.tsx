import React, { useState, useCallback } from 'react';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import { FamilyTreeCanvas, ViewModeSelector, PersonForm, RelationshipForm } from '../components/family-tree';
import { SearchPanel } from '../components/discovery';
import { Button } from '../components/common';
import { Person } from '../types/person';
import { Relationship } from '../types/relationship';
import { parseGedcom, exportToGedcom } from '../services/gedcom';

export function FamilyTreePage() {
  const {
    state: { persons, relationships, selectedPersonId, isLoading },
    addPerson,
    updatePerson,
    deletePerson,
    addRelationship,
    selectPerson,
    setRootPerson,
    getPerson,
    loadData,
  } = useFamilyTree();

  const [showPersonForm, setShowPersonForm] = useState(false);
  const [showRelationshipForm, setShowRelationshipForm] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);

  const personsArray = Array.from(persons.values());

  const handleAddPerson = useCallback(
    async (data: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>) => {
      setIsSubmitting(true);
      try {
        const newPerson = await addPerson(data);
        setShowPersonForm(false);
        setEditingPerson(undefined);

        // If this is the first person, set them as root
        if (persons.size === 0) {
          setRootPerson(newPerson.id);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [addPerson, persons.size, setRootPerson]
  );

  const handleUpdatePerson = useCallback(
    async (data: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>) => {
      if (!editingPerson) return;
      setIsSubmitting(true);
      try {
        await updatePerson(editingPerson.id, data);
        setShowPersonForm(false);
        setEditingPerson(undefined);
      } finally {
        setIsSubmitting(false);
      }
    },
    [editingPerson, updatePerson]
  );

  const handleAddRelationship = useCallback(
    async (data: Omit<Relationship, 'id' | 'createdAt' | 'updatedAt'>) => {
      setIsSubmitting(true);
      try {
        await addRelationship(data);
        setShowRelationshipForm(false);
      } finally {
        setIsSubmitting(false);
      }
    },
    [addRelationship]
  );

  const handleEditPerson = useCallback((personId: string) => {
    const person = getPerson(personId);
    if (person) {
      setEditingPerson(person);
      setShowPersonForm(true);
    }
  }, [getPerson]);

  const handleDeletePerson = useCallback(
    async (personId: string) => {
      if (window.confirm('Are you sure you want to delete this person?')) {
        await deletePerson(personId);
      }
    },
    [deletePerson]
  );

  const handleImportGedcom = useCallback(async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ged,.gedcom';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const content = await file.text();
      try {
        const { persons: importedPersons, relationships: importedRelationships } =
          parseGedcom(content);

        for (const person of importedPersons) {
          await addPerson(person);
        }

        for (const relationship of importedRelationships) {
          await addRelationship(relationship);
        }

        await loadData();
        alert(`Imported ${importedPersons.length} people and ${importedRelationships.length} relationships`);
      } catch (error) {
        console.error('Import failed:', error);
        alert('Failed to import GEDCOM file');
      }
    };
    input.click();
  }, [addPerson, addRelationship, loadData]);

  const handleExportGedcom = useCallback(() => {
    const gedcomContent = exportToGedcom(personsArray, relationships);

    const blob = new Blob([gedcomContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'family-tree.ged';
    a.click();
    URL.revokeObjectURL(url);
  }, [personsArray, relationships]);

  const selectedPerson = selectedPersonId ? getPerson(selectedPersonId) : undefined;

  return (
    <div className="h-full flex">
      {/* Sidebar */}
      {showSidebar && (
        <div className="w-80 border-r flex flex-col bg-white">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">People</h2>
            <div className="flex gap-1">
              <Button size="sm" onClick={() => setShowPersonForm(true)}>
                + Add
              </Button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            <SearchPanel
              persons={personsArray}
              onSelectPerson={selectPerson}
              onSetRootPerson={setRootPerson}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="h-14 border-b bg-white px-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowSidebar(!showSidebar)}
              className="p-2 hover:bg-gray-100 rounded-lg"
              title={showSidebar ? 'Hide sidebar' : 'Show sidebar'}
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <ViewModeSelector />
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowRelationshipForm(true)}>
              Add Relationship
            </Button>
            <div className="w-px h-6 bg-gray-200" />
            <Button variant="ghost" size="sm" onClick={handleImportGedcom}>
              Import GEDCOM
            </Button>
            <Button variant="ghost" size="sm" onClick={handleExportGedcom}>
              Export GEDCOM
            </Button>
          </div>
        </div>

        {/* Canvas */}
        <div className="flex-1 relative">
          <FamilyTreeCanvas
            onPersonSelect={selectPerson}
            onPersonEdit={handleEditPerson}
          />
        </div>

        {/* Selected Person Panel */}
        {selectedPerson && (
          <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-lg p-4 max-w-sm">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-gray-900">
                {selectedPerson.firstName} {selectedPerson.lastName}
              </h3>
              <button
                onClick={() => selectPerson(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="text-sm text-gray-600 space-y-1">
              {selectedPerson.birthDate?.year && (
                <p>Born: {selectedPerson.birthDate.year}</p>
              )}
              {selectedPerson.birthPlace?.city && (
                <p>Birthplace: {selectedPerson.birthPlace.city}, {selectedPerson.birthPlace.country}</p>
              )}
              {!selectedPerson.isLiving && selectedPerson.deathDate?.year && (
                <p>Died: {selectedPerson.deathDate.year}</p>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => handleEditPerson(selectedPerson.id)}>
                Edit
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setRootPerson(selectedPerson.id)}>
                Set as Root
              </Button>
              <Button size="sm" variant="danger" onClick={() => handleDeletePerson(selectedPerson.id)}>
                Delete
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <PersonForm
        isOpen={showPersonForm}
        onClose={() => {
          setShowPersonForm(false);
          setEditingPerson(undefined);
        }}
        onSubmit={editingPerson ? handleUpdatePerson : handleAddPerson}
        initialData={editingPerson}
        isLoading={isSubmitting}
      />

      <RelationshipForm
        isOpen={showRelationshipForm}
        onClose={() => setShowRelationshipForm(false)}
        onSubmit={handleAddRelationship}
        persons={personsArray}
        preselectedPersonId={selectedPersonId || undefined}
        isLoading={isSubmitting}
      />
    </div>
  );
}

export default FamilyTreePage;
