import React, { useMemo, useCallback } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import { calculateTreeLayout } from '../../services/tree/treeLayout';
import PersonNode from './PersonNode';
import RelationshipEdge from './RelationshipEdge';

const NODE_WIDTH = 150;
const NODE_HEIGHT = 80;

interface FamilyTreeCanvasProps {
  onPersonSelect?: (personId: string) => void;
  onPersonEdit?: (personId: string) => void;
}

export function FamilyTreeCanvas({ onPersonSelect, onPersonEdit }: FamilyTreeCanvasProps) {
  const {
    state: { persons, rootPersonId, selectedPersonId, viewMode, isLoading },
    getPersonRelationships,
    selectPerson,
    setRootPerson,
  } = useFamilyTree();

  const layout = useMemo(() => {
    if (!rootPersonId || persons.size === 0) {
      return null;
    }

    return calculateTreeLayout(
      rootPersonId,
      persons,
      getPersonRelationships,
      viewMode,
      { nodeWidth: NODE_WIDTH, nodeHeight: NODE_HEIGHT }
    );
  }, [rootPersonId, persons, getPersonRelationships, viewMode]);

  const handleNodeClick = useCallback((personId: string) => {
    selectPerson(personId);
    onPersonSelect?.(personId);
  }, [selectPerson, onPersonSelect]);

  const handleNodeDoubleClick = useCallback((personId: string) => {
    setRootPerson(personId);
    onPersonEdit?.(personId);
  }, [setRootPerson, onPersonEdit]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading family tree...</p>
        </div>
      </div>
    );
  }

  if (!rootPersonId) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-50">
        <div className="text-center max-w-md p-8">
          <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Root Person Selected</h3>
          <p className="text-gray-500 mb-4">
            Select a person from the list or add a new person to start building your family tree.
          </p>
        </div>
      </div>
    );
  }

  if (!layout || layout.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-50">
        <p className="text-gray-500">No family members to display</p>
      </div>
    );
  }

  const padding = 100;
  const svgWidth = layout.width + padding * 2;
  const svgHeight = layout.height + padding * 2;

  return (
    <div className="w-full h-full bg-gray-50">
      <TransformWrapper
        initialScale={0.8}
        minScale={0.2}
        maxScale={2}
        centerOnInit
        wheel={{ step: 0.1 }}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            {/* Zoom controls */}
            <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
              <button
                onClick={() => zoomIn()}
                className="bg-white p-2 rounded-lg shadow-md hover:bg-gray-50 transition-colors"
                title="Zoom in"
              >
                <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </button>
              <button
                onClick={() => zoomOut()}
                className="bg-white p-2 rounded-lg shadow-md hover:bg-gray-50 transition-colors"
                title="Zoom out"
              >
                <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                </svg>
              </button>
              <button
                onClick={() => resetTransform()}
                className="bg-white p-2 rounded-lg shadow-md hover:bg-gray-50 transition-colors"
                title="Reset view"
              >
                <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              </button>
            </div>

            {/* Legend */}
            <div className="absolute bottom-4 left-4 z-10 bg-white rounded-lg shadow-md p-3 text-xs">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded bg-blue-100 border border-blue-600"></div>
                  <span>Male</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded bg-pink-100 border border-pink-600"></div>
                  <span>Female</span>
                </div>
                <div className="flex items-center gap-1">
                  <svg className="w-4 h-4 text-gray-400" viewBox="0 0 20 2">
                    <line x1="0" y1="1" x2="20" y2="1" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2" />
                  </svg>
                  <span>Adoptive</span>
                </div>
              </div>
            </div>

            <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
              <svg width={svgWidth} height={svgHeight}>
                <g transform={`translate(${padding}, ${padding})`}>
                  {/* Render edges first (behind nodes) */}
                  <g className="edges">
                    {layout.edges.map((edge) => (
                      <RelationshipEdge key={edge.id} edge={edge} />
                    ))}
                  </g>

                  {/* Render nodes */}
                  <g className="nodes">
                    {layout.nodes.map((node) => (
                      <PersonNode
                        key={node.id}
                        person={node.person}
                        x={node.x}
                        y={node.y}
                        width={NODE_WIDTH}
                        height={NODE_HEIGHT}
                        isSelected={selectedPersonId === node.id}
                        isRoot={rootPersonId === node.id}
                        onClick={() => handleNodeClick(node.id)}
                        onDoubleClick={() => handleNodeDoubleClick(node.id)}
                      />
                    ))}
                  </g>
                </g>
              </svg>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}

export default FamilyTreeCanvas;
