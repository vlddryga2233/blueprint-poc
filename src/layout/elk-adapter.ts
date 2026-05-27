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
  LayoutZone,
  CloudPanel,
  Tier,
  Point,
} from '../schema/index.js';
import { inferTiers } from './tier-inference.js';
import { buildZoneContainers, ZONE_IDS, ZONE_LABELS, isVirtualEdge, CLOUD_PANEL_PREFIX } from './zone-builder.js';

// ─── Default dimensions per node type ────────────────────────────────────────

const NODE_DEFAULTS = {
  width: 140,
  height: 60,
} as const;

// ─── ELK layout options ───────────────────────────────────────────────────────

const ROOT_FLAT_OPTIONS: LayoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'RIGHT',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
  'elk.layered.unnecessaryBendpoints': 'true',
  'elk.spacing.nodeNode': '40',
  'elk.spacing.edgeNode': '20',
  'elk.spacing.edgeEdge': '10',
  'elk.padding': '[top=30, left=30, bottom=30, right=30]',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
};

/** Root options when zones are active — stacks zones top-to-bottom.
 *  SEPARATE_CHILDREN (default — no hierarchyHandling) lets each zone run its own
 *  layout internally. Cross-zone edges are routed at the root level (zone-boundary
 *  connections). This is necessary so the cloud zone can use direction:RIGHT for
 *  side-by-side panel placement without being overridden by the root's DOWN direction.
 */
const ROOT_ZONED_OPTIONS: LayoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
  'elk.layered.unnecessaryBendpoints': 'true',
  'elk.spacing.nodeNode': '60',
  'elk.spacing.edgeNode': '30',
  'elk.spacing.edgeEdge': '10',
  'elk.padding': '[top=20, left=20, bottom=20, right=20]',
};

const COMPOUND_LAYOUT_OPTIONS: LayoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'RIGHT',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.spacing.nodeNode': '30',
  'elk.padding': '[top=40, left=20, bottom=20, right=20]',
};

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

function buildElkGroup(group: DiagramGroup): ElkNode {
  return {
    id: group.id,
    layoutOptions: COMPOUND_LAYOUT_OPTIONS,
    children: [],
    edges: [],
    ports: [],
  };
}

// ─── Fallback orthogonal route between two nodes ─────────────────────────────
// Used when ELK doesn't route a cross-zone edge (SEPARATE_CHILDREN at root).
// Produces a simple 4-point Z/U-shape based on the dominant axis.

function computeFallbackRoute(src: LayoutNode, tgt: LayoutNode): Point[] {
  const sx = src.x + src.width / 2;
  const sy = src.y + src.height / 2;
  const tx = tgt.x + tgt.width / 2;
  const ty = tgt.y + tgt.height / 2;
  const dx = tx - sx;
  const dy = ty - sy;

  if (Math.abs(dy) >= Math.abs(dx)) {
    // Source above or below target — exit from bottom/top, enter from top/bottom
    const exitY  = dy > 0 ? src.y + src.height : src.y;
    const entryY = dy > 0 ? tgt.y              : tgt.y + tgt.height;
    const midY   = (exitY + entryY) / 2;
    return [
      { x: sx, y: exitY  },
      { x: sx, y: midY   },
      { x: tx, y: midY   },
      { x: tx, y: entryY },
    ];
  } else {
    // Source left or right of target — exit from right/left, enter from left/right
    const exitX  = dx > 0 ? src.x + src.width : src.x;
    const entryX = dx > 0 ? tgt.x             : tgt.x + tgt.width;
    const midX   = (exitX + entryX) / 2;
    return [
      { x: exitX,  y: sy },
      { x: midX,   y: sy },
      { x: midX,   y: ty },
      { x: entryX, y: ty },
    ];
  }
}

// ─── Main adapter ─────────────────────────────────────────────────────────────

export async function computeLayout(input: DiagramInput): Promise<LayoutResult> {
  const elk = new ELK();

  // Index groups and nodes for quick lookup
  const groupMap = new Map<string, ElkNode>(
    input.groups.map((g) => [g.id, buildElkGroup(g)]),
  );
  const nodeMap = new Map<string, ElkNode>(
    input.nodes.map((n) => [n.id, buildElkNode(n)]),
  );

  // Assign nodes to their parent group
  for (const node of input.nodes) {
    if (node.group) {
      const parent = groupMap.get(node.group);
      if (!parent) throw new Error(`Node "${node.id}" references unknown group "${node.group}"`);
      parent.children = parent.children ?? [];
      parent.children.push(nodeMap.get(node.id)!);
    }
  }

  // Assign nested groups to their parent group (topological order)
  const assignedGroups = new Set<string>();
  const rootLevelGroupElkNodes: ElkNode[] = [];

  function assignGroup(groupId: string): void {
    if (assignedGroups.has(groupId)) return;
    const group = input.groups.find((g) => g.id === groupId)!;
    if (group.parent) {
      assignGroup(group.parent);
      const parent = groupMap.get(group.parent);
      if (!parent) throw new Error(`Group "${groupId}" references unknown parent "${group.parent}"`);
      parent.children = parent.children ?? [];
      parent.children.push(groupMap.get(groupId)!);
    } else {
      rootLevelGroupElkNodes.push(groupMap.get(groupId)!);
    }
    assignedGroups.add(groupId);
  }

  for (const group of input.groups) {
    assignGroup(group.id);
  }

  const ungroupedNodeElkNodes = input.nodes
    .filter((n) => !n.group)
    .map((n) => nodeMap.get(n.id)!);

  // ─── Tier inference ────────────────────────────────────────────────────────

  const tierAssignment = inferTiers(input.nodes, input.groups);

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
            layoutOptions: { 'elk.port.side': PORT_SIDE_MAP[edge.sourcePort] },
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
            layoutOptions: { 'elk.port.side': PORT_SIDE_MAP[edge.targetPort] },
          });
        }
      }
      elkEdge.targets = [portId];
    }

    return elkEdge;
  });

  // ─── Build ELK graph (flat or zoned) ──────────────────────────────────────

  let rootChildren: ElkNode[];
  let rootEdges: ElkExtendedEdge[];
  const isZoned = tierAssignment.hasZonedGroups;

  if (isZoned) {
    const { zoneNodes, orderingEdges } = buildZoneContainers(
      tierAssignment,
      input.groups,
      nodeMap,
      groupMap,
    );
    rootChildren = zoneNodes;
    rootEdges = [...elkEdges, ...orderingEdges];
  } else {
    rootChildren = [...rootLevelGroupElkNodes, ...ungroupedNodeElkNodes];
    rootEdges = elkEdges;
  }

  const elkGraph: ElkNode = {
    id: 'root',
    layoutOptions: isZoned ? ROOT_ZONED_OPTIONS : ROOT_FLAT_OPTIONS,
    children: rootChildren,
    edges: rootEdges,
  };

  const result = await elk.layout(elkGraph);

  // ─── Map ELK result back to domain model ─────────────────────────────────

  const layoutNodes: LayoutNode[] = [];
  const layoutGroups: LayoutGroup[] = [];
  const layoutZones: LayoutZone[] = [];
  const layoutCloudPanels: CloudPanel[] = [];

  // Zone container IDs are virtual — skip them from layoutGroups
  const zoneIdSet = new Set(Object.values(ZONE_IDS));

  function collectNodes(elkNode: ElkNode, offsetX = 0, offsetY = 0): void {
    const absX = (elkNode.x ?? 0) + offsetX;
    const absY = (elkNode.y ?? 0) + offsetY;

    const domainNode = input.nodes.find((n) => n.id === elkNode.id);
    const domainGroup = input.groups.find((g) => g.id === elkNode.id);
    const zoneEntry = Object.entries(ZONE_IDS).find(([, v]) => v === elkNode.id);
    const isPanelNode = elkNode.id.startsWith(CLOUD_PANEL_PREFIX);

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
        meta: domainGroup.meta,
      });
    } else if (zoneEntry) {
      const [tierId] = zoneEntry;
      layoutZones.push({
        id: tierId as Tier,
        label: ZONE_LABELS[tierId as Tier],
        x: absX,
        y: absY,
        width: elkNode.width ?? 800,
        height: elkNode.height ?? 200,
      });
    } else if (isPanelNode) {
      const groupId = elkNode.id.slice(CLOUD_PANEL_PREFIX.length);
      const domainProviderGroup = input.groups.find((g) => g.id === groupId);
      const providerInfo = tierAssignment.cloudProviders.find((cp) => cp.groupId === groupId);
      if (domainProviderGroup && providerInfo) {
        layoutCloudPanels.push({
          id: groupId,
          label: domainProviderGroup.label,
          providerType: domainProviderGroup.type,
          isPrimary: providerInfo.isPrimary,
          x: absX,
          y: absY,
          width: elkNode.width ?? 400,
          height: elkNode.height ?? 300,
        });
      }
    }

    for (const child of elkNode.children ?? []) {
      collectNodes(child, absX, absY);
    }
  }

  collectNodes(result);

  // Build a lookup: node/group id → absolute {x, y} for offset resolution
  const absolutePos = new Map<string, { x: number; y: number }>();
  absolutePos.set('root', { x: 0, y: 0 });
  for (const n of layoutNodes)        absolutePos.set(n.id, { x: n.x, y: n.y });
  for (const g of layoutGroups)       absolutePos.set(g.id, { x: g.x, y: g.y });
  for (const z of layoutZones)        absolutePos.set(ZONE_IDS[z.id], { x: z.x, y: z.y });
  for (const p of layoutCloudPanels)  absolutePos.set(`${CLOUD_PANEL_PREFIX}${p.id}`, { x: p.x, y: p.y });

  // With hierarchyHandling=INCLUDE_CHILDREN, ELK places ALL edges on the root
  // but each edge carries a `container` field indicating the logical owner.
  // Edge section coordinates are relative to that container's position.
  const layoutEdges: LayoutEdge[] = [];

  function collectEdges(elkNode: ElkNode): void {
    for (const elkEdge of elkNode.edges ?? []) {
      // Skip virtual zone-ordering edges
      if (isVirtualEdge(elkEdge.id)) continue;

      const domainEdge = input.edges.find((e) => e.id === elkEdge.id);
      if (!domainEdge) continue;

      const containerId: string = (elkEdge as any).container ?? 'root';
      const containerPos = absolutePos.get(containerId) ?? { x: 0, y: 0 };

      const points: Point[] = [];

      for (const section of (elkEdge as any).sections ?? []) {
        if (section.startPoint) {
          points.push({ x: section.startPoint.x + containerPos.x, y: section.startPoint.y + containerPos.y });
        }
        for (const bp of section.bendPoints ?? []) {
          points.push({ x: bp.x + containerPos.x, y: bp.y + containerPos.y });
        }
        if (section.endPoint) {
          points.push({ x: section.endPoint.x + containerPos.x, y: section.endPoint.y + containerPos.y });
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

    for (const child of elkNode.children ?? []) {
      collectEdges(child);
    }
  }

  collectEdges(result);

  // ─── Fallback routing for cross-zone edges ────────────────────────────────
  // With SEPARATE_CHILDREN at root, ELK does not route edges that cross zone
  // boundaries. Detect them and compute simple orthogonal paths manually.

  if (isZoned) {
    const routedIds = new Set(layoutEdges.filter((e) => e.points.length >= 2).map((e) => e.id));
    const nodeById = new Map(layoutNodes.map((n) => [n.id, n]));

    for (const edge of input.edges) {
      if (routedIds.has(edge.id)) continue;
      const src = nodeById.get(edge.source);
      const tgt = nodeById.get(edge.target);
      if (!src || !tgt) continue;

      const points = computeFallbackRoute(src, tgt);
      // Replace the existing (empty-points) entry or push a new one
      const existing = layoutEdges.find((e) => e.id === edge.id);
      if (existing) {
        existing.points = points;
      } else {
        layoutEdges.push({ id: edge.id, source: edge.source, target: edge.target, label: edge.label, points, meta: edge.meta });
      }
    }
  }

  return {
    width: result.width ?? input.width,
    height: result.height ?? input.height,
    nodes: layoutNodes,
    edges: layoutEdges,
    groups: layoutGroups,
    zones: layoutZones.length > 0 ? layoutZones : undefined,
    cloudPanels: layoutCloudPanels.length > 0 ? layoutCloudPanels : undefined,
  };
}
