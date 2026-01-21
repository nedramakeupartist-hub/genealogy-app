import React from 'react';
import { useFamilyTree, ViewMode } from '../../contexts/FamilyTreeContext';

const viewModes: Array<{ mode: ViewMode; label: string; icon: string }> = [
  { mode: 'ancestors', label: 'Ancestors', icon: '↑' },
  { mode: 'descendants', label: 'Descendants', icon: '↓' },
  { mode: 'hourglass', label: 'Hourglass', icon: '⧖' },
];

export function ViewModeSelector() {
  const { state: { viewMode }, setViewMode } = useFamilyTree();

  return (
    <div className="flex gap-1 bg-white rounded-lg shadow-md p-1">
      {viewModes.map(({ mode, label, icon }) => (
        <button
          key={mode}
          onClick={() => setViewMode(mode)}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            viewMode === mode
              ? 'bg-blue-600 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
          title={label}
        >
          <span className="mr-1">{icon}</span>
          {label}
        </button>
      ))}
    </div>
  );
}

export default ViewModeSelector;
