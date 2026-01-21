import { Person } from '../../types/person';
import { PersonRelationships } from '../../types/relationship';

export interface TreeNode {
  id: string;
  person: Person;
  x: number;
  y: number;
  generation: number;
  spouseNodes?: TreeNode[];
  isSpouse?: boolean;
}

export interface TreeEdge {
  id: string;
  source: { x: number; y: number; nodeId: string };
  target: { x: number; y: number; nodeId: string };
  type: 'parent-child' | 'spouse' | 'sibling';
  isBiological: boolean;
}

export interface TreeLayout {
  nodes: TreeNode[];
  edges: TreeEdge[];
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface LayoutConfig {
  nodeWidth: number;
  nodeHeight: number;
  horizontalSpacing: number;
  verticalSpacing: number;
  spouseSpacing: number;
}

const DEFAULT_CONFIG: LayoutConfig = {
  nodeWidth: 150,
  nodeHeight: 80,
  horizontalSpacing: 40,
  verticalSpacing: 120,
  spouseSpacing: 20,
};

export type ViewMode = 'ancestors' | 'descendants' | 'hourglass';

export function calculateTreeLayout(
  rootPersonId: string,
  persons: Map<string, Person>,
  getRelationships: (personId: string) => PersonRelationships,
  viewMode: ViewMode,
  config: Partial<LayoutConfig> = {}
): TreeLayout {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const nodes: TreeNode[] = [];
  const edges: TreeEdge[] = [];
  const visited = new Set<string>();

  // Build generations based on view mode
  const generations = new Map<number, TreeNode[]>();

  function addPersonToGeneration(
    personId: string,
    generation: number,
    isSpouse = false
  ): TreeNode | null {
    if (visited.has(personId)) return null;

    const person = persons.get(personId);
    if (!person) return null;

    visited.add(personId);

    const node: TreeNode = {
      id: personId,
      person,
      x: 0,
      y: 0,
      generation,
      isSpouse,
    };

    if (!generations.has(generation)) {
      generations.set(generation, []);
    }
    generations.get(generation)!.push(node);
    nodes.push(node);

    return node;
  }

  function processAncestors(personId: string, generation: number): void {
    const rels = getRelationships(personId);

    // Add spouses at same generation
    for (const spouse of rels.spouses) {
      if (!visited.has(spouse.personId)) {
        const spouseNode = addPersonToGeneration(spouse.personId, generation, true);
        if (spouseNode) {
          edges.push({
            id: `spouse-${personId}-${spouse.personId}`,
            source: { x: 0, y: 0, nodeId: personId },
            target: { x: 0, y: 0, nodeId: spouse.personId },
            type: 'spouse',
            isBiological: true,
          });
        }
      }
    }

    // Add parents (previous generation)
    for (const parent of rels.parents) {
      if (!visited.has(parent.personId)) {
        const parentNode = addPersonToGeneration(parent.personId, generation - 1);
        if (parentNode) {
          edges.push({
            id: `parent-${parent.personId}-${personId}`,
            source: { x: 0, y: 0, nodeId: parent.personId },
            target: { x: 0, y: 0, nodeId: personId },
            type: 'parent-child',
            isBiological: parent.relationship.biologicalStatus === 'biological',
          });
          processAncestors(parent.personId, generation - 1);
        }
      }
    }
  }

  function processDescendants(personId: string, generation: number): void {
    const rels = getRelationships(personId);

    // Add spouses at same generation
    for (const spouse of rels.spouses) {
      if (!visited.has(spouse.personId)) {
        const spouseNode = addPersonToGeneration(spouse.personId, generation, true);
        if (spouseNode) {
          edges.push({
            id: `spouse-${personId}-${spouse.personId}`,
            source: { x: 0, y: 0, nodeId: personId },
            target: { x: 0, y: 0, nodeId: spouse.personId },
            type: 'spouse',
            isBiological: true,
          });
        }
      }
    }

    // Add children (next generation)
    for (const child of rels.children) {
      if (!visited.has(child.personId)) {
        const childNode = addPersonToGeneration(child.personId, generation + 1);
        if (childNode) {
          edges.push({
            id: `parent-${personId}-${child.personId}`,
            source: { x: 0, y: 0, nodeId: personId },
            target: { x: 0, y: 0, nodeId: child.personId },
            type: 'parent-child',
            isBiological: child.relationship.biologicalStatus === 'biological',
          });
          processDescendants(child.personId, generation + 1);
        }
      }
    }
  }

  // Start with root person at generation 0
  addPersonToGeneration(rootPersonId, 0);

  // Process based on view mode
  if (viewMode === 'ancestors' || viewMode === 'hourglass') {
    visited.clear();
    visited.add(rootPersonId);
    processAncestors(rootPersonId, 0);
  }

  if (viewMode === 'descendants' || viewMode === 'hourglass') {
    visited.clear();
    visited.add(rootPersonId);
    // Keep existing nodes for hourglass mode
    nodes.forEach(n => visited.add(n.id));
    processDescendants(rootPersonId, 0);
  }

  // Calculate positions
  const generationKeys = Array.from(generations.keys()).sort((a, b) => a - b);

  // Find the widest generation for centering
  let maxWidth = 0;
  for (const gen of generationKeys) {
    const genNodes = generations.get(gen)!;
    const genWidth = genNodes.length * (cfg.nodeWidth + cfg.horizontalSpacing);
    maxWidth = Math.max(maxWidth, genWidth);
  }

  // Position nodes
  for (const gen of generationKeys) {
    const genNodes = generations.get(gen)!;
    const genWidth = genNodes.length * (cfg.nodeWidth + cfg.horizontalSpacing) - cfg.horizontalSpacing;
    const startX = (maxWidth - genWidth) / 2;

    genNodes.forEach((node, index) => {
      node.x = startX + index * (cfg.nodeWidth + cfg.horizontalSpacing);
      node.y = gen * cfg.verticalSpacing;
    });
  }

  // Update edge positions
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  for (const edge of edges) {
    const sourceNode = nodeMap.get(edge.source.nodeId);
    const targetNode = nodeMap.get(edge.target.nodeId);

    if (sourceNode && targetNode) {
      // Center of source node
      edge.source.x = sourceNode.x + cfg.nodeWidth / 2;
      edge.source.y = sourceNode.y + cfg.nodeHeight / 2;

      // Center of target node
      edge.target.x = targetNode.x + cfg.nodeWidth / 2;
      edge.target.y = targetNode.y + cfg.nodeHeight / 2;

      // Adjust for parent-child edges to connect top/bottom
      if (edge.type === 'parent-child') {
        if (sourceNode.generation < targetNode.generation) {
          edge.source.y = sourceNode.y + cfg.nodeHeight;
          edge.target.y = targetNode.y;
        } else {
          edge.source.y = sourceNode.y;
          edge.target.y = targetNode.y + cfg.nodeHeight;
        }
      }
    }
  }

  // Calculate total dimensions
  const minGen = Math.min(...generationKeys);
  const maxGen = Math.max(...generationKeys);
  const totalHeight = (maxGen - minGen + 1) * cfg.verticalSpacing + cfg.nodeHeight;

  // Offset Y so root is centered or at a reasonable position
  const yOffset = -minGen * cfg.verticalSpacing;
  nodes.forEach(n => {
    n.y += yOffset;
  });
  edges.forEach(e => {
    e.source.y += yOffset;
    e.target.y += yOffset;
  });

  return {
    nodes,
    edges,
    width: maxWidth + cfg.nodeWidth,
    height: totalHeight,
    centerX: maxWidth / 2,
    centerY: totalHeight / 2,
  };
}

// Helper to generate curved path for edges
export function generateCurvedPath(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  type: 'parent-child' | 'spouse' | 'sibling'
): string {
  if (type === 'spouse') {
    // Straight horizontal line for spouse connections
    return `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  }

  // Curved path for parent-child connections
  const midY = (sourceY + targetY) / 2;

  return `M ${sourceX} ${sourceY}
          C ${sourceX} ${midY}
            ${targetX} ${midY}
            ${targetX} ${targetY}`;
}

// Export index file
export * from './treeLayout';
