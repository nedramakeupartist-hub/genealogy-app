import React from 'react';
import { TreeEdge, generateCurvedPath } from '../../services/tree/treeLayout';

interface RelationshipEdgeProps {
  edge: TreeEdge;
}

export function RelationshipEdge({ edge }: RelationshipEdgeProps) {
  const path = generateCurvedPath(
    edge.source.x,
    edge.source.y,
    edge.target.x,
    edge.target.y,
    edge.type
  );

  // Style based on relationship type and biological status
  const getStrokeColor = () => {
    if (edge.type === 'spouse') return '#f59e0b'; // amber for spouse
    if (!edge.isBiological) return '#9ca3af'; // gray for non-biological
    return '#6b7280'; // default gray
  };

  const getStrokeDasharray = () => {
    if (!edge.isBiological) return '4 2'; // dashed for adoptive/step
    return 'none';
  };

  const strokeWidth = edge.type === 'spouse' ? 2 : 1.5;

  return (
    <g>
      <path
        d={path}
        fill="none"
        stroke={getStrokeColor()}
        strokeWidth={strokeWidth}
        strokeDasharray={getStrokeDasharray()}
        className="transition-all duration-200"
      />

      {/* Marriage indicator for spouse relationships */}
      {edge.type === 'spouse' && (
        <g transform={`translate(${(edge.source.x + edge.target.x) / 2 - 6}, ${edge.source.y - 6})`}>
          <circle r={8} fill="white" stroke="#f59e0b" strokeWidth={1} cx={6} cy={6} />
          <text
            x={6}
            y={10}
            textAnchor="middle"
            fontSize={10}
            fill="#f59e0b"
          >
            ♥
          </text>
        </g>
      )}

      {/* Adoptive indicator */}
      {!edge.isBiological && edge.type === 'parent-child' && (
        <g transform={`translate(${(edge.source.x + edge.target.x) / 2 - 8}, ${(edge.source.y + edge.target.y) / 2 - 8})`}>
          <rect
            width={16}
            height={16}
            rx={3}
            fill="white"
            stroke="#9ca3af"
            strokeWidth={1}
          />
          <text
            x={8}
            y={12}
            textAnchor="middle"
            fontSize={9}
            fill="#6b7280"
            fontWeight="bold"
          >
            A
          </text>
        </g>
      )}
    </g>
  );
}

export default RelationshipEdge;
