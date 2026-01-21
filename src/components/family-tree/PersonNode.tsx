import React from 'react';
import { Person } from '../../types/person';
import { formatLifespan, formatAgeDisplay } from '../../utils/dateUtils';

interface PersonNodeProps {
  person: Person;
  x: number;
  y: number;
  width: number;
  height: number;
  isSelected: boolean;
  isRoot: boolean;
  onClick: () => void;
  onDoubleClick: () => void;
}

export function PersonNode({
  person,
  x,
  y,
  width,
  height,
  isSelected,
  isRoot,
  onClick,
  onDoubleClick,
}: PersonNodeProps) {
  const displayName = `${person.firstName} ${person.lastName}`;
  const lifespan = formatLifespan(person.birthDate, person.deathDate, person.isLiving);
  const ageDisplay = formatAgeDisplay(person.birthDate, person.deathDate, person.isLiving ?? false);

  // Gender-based colors
  const genderColors = {
    male: { bg: '#e3f2fd', border: '#1976d2', text: '#0d47a1' },
    female: { bg: '#fce4ec', border: '#c2185b', text: '#880e4f' },
    other: { bg: '#f3e5f5', border: '#7b1fa2', text: '#4a148c' },
    unknown: { bg: '#f5f5f5', border: '#757575', text: '#424242' },
  };

  const colors = genderColors[person.gender] || genderColors.unknown;

  return (
    <g
      transform={`translate(${x}, ${y})`}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={{ cursor: 'pointer' }}
    >
      {/* Node background */}
      <rect
        width={width}
        height={height}
        rx={8}
        ry={8}
        fill={colors.bg}
        stroke={isSelected ? '#f59e0b' : isRoot ? '#10b981' : colors.border}
        strokeWidth={isSelected ? 3 : isRoot ? 2 : 1.5}
        className="transition-all duration-200"
      />

      {/* Photo placeholder or initials */}
      <circle
        cx={25}
        cy={height / 2}
        r={18}
        fill={colors.border}
        opacity={0.2}
      />
      <text
        x={25}
        y={height / 2 + 5}
        textAnchor="middle"
        fill={colors.text}
        fontSize={12}
        fontWeight="bold"
      >
        {person.firstName.charAt(0)}{person.lastName.charAt(0)}
      </text>

      {/* Name */}
      <text
        x={50}
        y={height / 2 - 14}
        fill={colors.text}
        fontSize={12}
        fontWeight="600"
      >
        {displayName.length > 15 ? displayName.substring(0, 15) + '...' : displayName}
      </text>

      {/* Lifespan */}
      <text
        x={50}
        y={height / 2 + 2}
        fill={colors.text}
        fontSize={10}
        opacity={0.7}
      >
        {lifespan}
      </text>

      {/* Age */}
      {ageDisplay && (
        <text
          x={50}
          y={height / 2 + 16}
          fill={colors.text}
          fontSize={10}
          fontWeight="500"
          opacity={0.85}
        >
          {ageDisplay}
        </text>
      )}

      {/* Living indicator */}
      {person.isLiving && (
        <circle
          cx={width - 12}
          cy={12}
          r={5}
          fill="#22c55e"
        />
      )}

      {/* Root indicator */}
      {isRoot && (
        <text
          x={width / 2}
          y={-8}
          textAnchor="middle"
          fill="#10b981"
          fontSize={10}
          fontWeight="bold"
        >
          ROOT
        </text>
      )}
    </g>
  );
}

export default PersonNode;
