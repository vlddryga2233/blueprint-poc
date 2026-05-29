import ELK from 'elkjs';
import type { ElkNode, ElkExtendedEdge, LayoutOptions } from 'elkjs';
import type {
  DiagramInput,
  DiagramNode,
  DiagramGroup,
  LayoutResult,
  LayoutNode,
  LayoutEdge,
  LayoutGroup,
  Point,
} from '../schema/index.js';

// ─── Default dimensions per node type ────────────────────────────────────────

const NODE_DEFAULTS = {
  width: 140,
  height: 60,
} as const;

// ─── ELK layout options ───────────────────────────────────────────────────────

function rootLayoutOptions(direction: string): LayoutOptions {
  return {
    'elk.algorithm': 'layered',
    'elk.direction': direction,
    'elk.edgeRouting': 'ORTHOGONAL',
    'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
    'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
    'elk.layered.unnecessaryBendpoints': 'true',
    'elk.spacing.nodeNode': '40',
    'elk.spacing.edgeNode': '20',
    'elk.spacing.edgeEdge': '15',
    // Wide left/right padding gives ELK dedicated lanes for backward (cross-partition) edges
    // so they route inside the canvas rather than clipping the left border.
    'elk.padding': '[top=40, left=120, bottom=40, right=60]',
    'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  };
}

function compoundLayoutOptions(direction: string): LayoutOptions {
  return {
    'elk.algorithm': 'layered',
    'elk.direction': direction,
    'elk.edgeRouting': 'ORTHOGONAL',
    'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
    'elk.spacing.nodeNode': '30',
    'elk.padding': '[top=40, left=20, bottom=20, right=20]',
    'org.eclipse.elk.contentAlignment': 'H_CENTER V_CENTER',
  };
}

// ─── Port direction → ELK port side ──────────────────────────────────────────

const PORT_SIDE_MAP: Record<string, string> = {
  north: 'NORTH',
  south: 'SOUTH',
  east: 'EAST',
  west: 'WEST',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makePortId(nodeId: string, side: string): string {
  return `${nodeId}__port_${side}`;
}

function buildElkNode(node: DiagramNode): ElkNode {
  return {
    id: node.id,
    width: node.width ?? NODE_DEFAULTS.width,
    height: node.height ?? NODE_DEFAULTS.height,
    layoutOptions: {
      'elk.portConstraints': 'FREE',
    },
    ports: [],
  };
}

function buildElkGroup(group: DiagramGroup, direction: string): ElkNode {
  const minSizeOptions: Record<string, string> = (() => {
    if (group.minWidth == null && group.minHeight == null) return {};
    const w = group.minWidth ?? 0;
    const h = group.minHeight ?? 0;
    // ELK nodeSize.minimum uses (primaryAxis, secondaryAxis).
    // For DOWN/UP the primary axis is vertical (height), so we must swap.
    const [first, second] =
      direction === 'DOWN' || direction === 'UP' ? [h, w] : [w, h];
    return {
      'org.eclipse.elk.nodeSize.constraints': 'MINIMUM_SIZE',
      'org.eclipse.elk.nodeSize.minimum': `(${first}, ${second})`,
    };
  })();

  return {
    id: group.id,
    layoutOptions: { ...compoundLayoutOptions(direction), ...minSizeOptions, ...(group.layoutOptions ?? {}) },
    children: [],
    edges: [],
    ports: [],
  };
}

// ─── Main adapter ─────────────────────────────────────────────────────────────

export async function computeLayout(input: DiagramInput): Promise<LayoutResult> {
  const elk = new ELK();

  const direction = input.direction ?? 'RIGHT';

  // Index groups and nodes for quick lookup
  const groupMap = new Map<string, ElkNode>(
    input.groups.map((g) => [g.id, buildElkGroup(g, direction)]),
  );
  const nodeMap = new Map<string, ElkNode>(
    input.nodes.map((n) => [n.id, buildElkNode(n)]),
  );

  // Assign nodes to their parent group (or root)
  const rootChildren: ElkNode[] = [];

  for (const node of input.nodes) {
    const elkNode = nodeMap.get(node.id)!;
    if (node.group) {
      const parent = groupMap.get(node.group);
      if (!parent) throw new Error(`Node "${node.id}" references unknown group "${node.group}"`);
      parent.children = parent.children ?? [];
      parent.children.push(elkNode);
    } else {
      rootChildren.push(elkNode);
    }
  }

  // Assign groups to their parent group (or root) — handles nesting
  // Process in topological order: parents before children
  const groupParentMap = new Map<string, string | undefined>(
    input.groups.map((g) => [g.id, g.parent]),
  );

  const assignedGroups = new Set<string>();

  function assignGroup(groupId: string): void {
    if (assignedGroups.has(groupId)) return;
    const parentId = groupParentMap.get(groupId);
    if (parentId) {
      assignGroup(parentId); // ensure parent is assigned first
      const parent = groupMap.get(parentId);
      if (!parent) throw new Error(`Group "${groupId}" references unknown parent "${parentId}"`);
      parent.children = parent.children ?? [];
      parent.children.push(groupMap.get(groupId)!);
    } else {
      rootChildren.push(groupMap.get(groupId)!);
    }
    assignedGroups.add(groupId);
  }

  for (const group of input.groups) {
    assignGroup(group.id);
  }

  // Build ELK edges with optional port hints
  const elkEdges: ElkExtendedEdge[] = input.edges.map((edge) => {
    const elkEdge: ElkExtendedEdge = {
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
    };

    if (edge.sourcePort) {
      const portId = makePortId(edge.source, edge.sourcePort);
      const sourceNode = nodeMap.get(edge.source);
      if (sourceNode) {
        sourceNode.ports = sourceNode.ports ?? [];
        if (!sourceNode.ports.find((p) => p.id === portId)) {
          sourceNode.ports.push({
            id: portId,
            layoutOptions: {
              'elk.port.side': PORT_SIDE_MAP[edge.sourcePort],
            },
          });
        }
      }
      elkEdge.sources = [portId];
    }

    if (edge.targetPort) {
      const portId = makePortId(edge.target, edge.targetPort);
      const targetNode = nodeMap.get(edge.target);
      if (targetNode) {
        targetNode.ports = targetNode.ports ?? [];
        if (!targetNode.ports.find((p) => p.id === portId)) {
          targetNode.ports.push({
            id: portId,
            layoutOptions: {
              'elk.port.side': PORT_SIDE_MAP[edge.targetPort],
            },
          });
        }
      }
      elkEdge.targets = [portId];
    }

    return elkEdge;
  });

  const elkGraph: ElkNode = {
    id: 'root',
    layoutOptions: { ...rootLayoutOptions(direction), ...(input.layoutOverrides ?? {}) },
    children: rootChildren,
    edges: elkEdges,
  };

  const result = await elk.layout(elkGraph);

  // ─── Map ELK result back to domain model ─────────────────────────────────

  const layoutNodes: LayoutNode[] = [];
  const layoutGroups: LayoutGroup[] = [];

  function collectNodes(elkNode: ElkNode, offsetX = 0, offsetY = 0): void {
    const absX = (elkNode.x ?? 0) + offsetX;
    const absY = (elkNode.y ?? 0) + offsetY;

    const domainNode = input.nodes.find((n) => n.id === elkNode.id);
    const domainGroup = input.groups.find((g) => g.id === elkNode.id);

    if (domainNode) {
      layoutNodes.push({
        id: elkNode.id,
        label: domainNode.label,
        type: domainNode.type ?? 'generic',
        x: absX,
        y: absY,
        width: elkNode.width ?? NODE_DEFAULTS.width,
        height: elkNode.height ?? NODE_DEFAULTS.height,
        meta: domainNode.meta,
      });
    } else if (domainGroup) {
      layoutGroups.push({
        id: elkNode.id,
        label: domainGroup.label,
        type: domainGroup.type ?? 'generic',
        x: absX,
        y: absY,
        width: elkNode.width ?? 200,
        height: elkNode.height ?? 200,
        parent: domainGroup.parent,
        meta: domainGroup.meta,
      });
    }

    for (const child of elkNode.children ?? []) {
      collectNodes(child, absX, absY);
    }
  }

  collectNodes(result);

  // Build a lookup: node/group id → absolute {x, y} and {width, height} for offset + fallback
  const absolutePos = new Map<string, { x: number; y: number }>();
  const nodeSize = new Map<string, { w: number; h: number }>();
  absolutePos.set('root', { x: 0, y: 0 });
  for (const n of layoutNodes) {
    absolutePos.set(n.id, { x: n.x, y: n.y });
    nodeSize.set(n.id, { w: n.width, h: n.height });
  }
  for (const g of layoutGroups) {
    absolutePos.set(g.id, { x: g.x, y: g.y });
    nodeSize.set(g.id, { w: g.width, h: g.height });
  }

  // With hierarchyHandling=INCLUDE_CHILDREN, ELK places ALL edges on the root
  // but each edge carries a `container` field indicating the logical owner.
  // Edge section coordinates are relative to that container's position.
  // Non-layered algorithms (force, stress, mrtree, rectpacking) don't produce
  // sections — fall back to a straight line between node centers.
  const layoutEdges: LayoutEdge[] = [];

  function collectEdges(elkNode: ElkNode): void {
    for (const elkEdge of elkNode.edges ?? []) {
      const domainEdge = input.edges.find((e) => e.id === elkEdge.id);
      if (!domainEdge) continue;

      // Resolve the coordinate offset from the container that owns this edge
      const containerId: string = (elkEdge as any).container ?? 'root';
      const containerPos = absolutePos.get(containerId) ?? { x: 0, y: 0 };
      const offsetX = containerPos.x;
      const offsetY = containerPos.y;

      const sections: any[] = (elkEdge as any).sections ?? [];
      const points: Point[] = [];

      if (sections.length > 0) {
        for (const section of sections) {
          if (section.startPoint) {
            points.push({ x: section.startPoint.x + offsetX, y: section.startPoint.y + offsetY });
          }
          for (const bp of section.bendPoints ?? []) {
            points.push({ x: bp.x + offsetX, y: bp.y + offsetY });
          }
          if (section.endPoint) {
            points.push({ x: section.endPoint.x + offsetX, y: section.endPoint.y + offsetY });
          }
        }
      } else {
        // Fallback: straight line between the centers of source and target nodes
        const srcPos  = absolutePos.get(domainEdge.source);
        const tgtPos  = absolutePos.get(domainEdge.target);
        const srcSize = nodeSize.get(domainEdge.source);
        const tgtSize = nodeSize.get(domainEdge.target);
        if (srcPos && tgtPos && srcSize && tgtSize) {
          points.push({
            x: srcPos.x + srcSize.w / 2,
            y: srcPos.y + srcSize.h / 2,
          });
          points.push({
            x: tgtPos.x + tgtSize.w / 2,
            y: tgtPos.y + tgtSize.h / 2,
          });
        }
      }

      layoutEdges.push({
        id: elkEdge.id,
        source: domainEdge.source,
        target: domainEdge.target,
        label: domainEdge.label,
        points,
        meta: domainEdge.meta,
      });
    }

    // Recurse to collect edges from child containers (non-hierarchyHandling fallback)
    for (const child of elkNode.children ?? []) {
      collectEdges(child);
    }
  }

  collectEdges(result);

  return {
    width: result.width ?? input.width,
    height: result.height ?? input.height,
    nodes: layoutNodes,
    edges: layoutEdges,
    groups: layoutGroups,
  };
}
