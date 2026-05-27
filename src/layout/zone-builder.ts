import type { ElkNode, ElkExtendedEdge, LayoutOptions } from 'elkjs';
import type { TierAssignment } from './tier-inference.js';
import type { Tier } from '../schema/index.js';
import type { DiagramGroup } from '../schema/index.js';

export const ZONE_IDS = {
  external: '__zone_external',
  cloud: '__zone_cloud',
  internal: '__zone_internal',
} as const;

export const ZONE_LABELS: Record<Tier, string> = {
  external: 'External',
  cloud: 'Cloud',
  internal: 'Internal',
};

// Virtual edge IDs — excluded from rendered output
export const ZONE_ORDER_EDGE_IDS = new Set([
  '__edge_ext_cloud',
  '__edge_cloud_int',
]);

const ZONE_LAYOUT_OPTIONS: LayoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'RIGHT',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
  'elk.layered.unnecessaryBendpoints': 'true',
  'elk.spacing.nodeNode': '40',
  'elk.spacing.edgeNode': '20',
  'elk.spacing.edgeEdge': '10',
  'elk.padding': '[top=50, left=30, bottom=30, right=30]',
};

/**
 * Builds three virtual zone compound nodes and assigns each user-defined group
 * and ungrouped node skeleton to the correct zone based on tier inference.
 *
 * Returns the zone ElkNodes ready to be used as children of the root ELK graph,
 * plus virtual ordering edges.
 */
export function buildZoneContainers(
  tierAssignment: TierAssignment,
  groups: DiagramGroup[],
  /** pre-built ElkNode map from the main adapter (node id → ElkNode) */
  elkNodeMap: Map<string, ElkNode>,
  /** pre-built ElkNode map for groups (group id → ElkNode) */
  elkGroupMap: Map<string, ElkNode>,
): {
  zoneNodes: ElkNode[];
  orderingEdges: ElkExtendedEdge[];
} {
  const { groupTiers } = tierAssignment;

  const zoneChildren: Record<Tier, ElkNode[]> = {
    external: [],
    cloud: [],
    internal: [],
  };

  // Only assign root-level groups (no parent) to zones; nested groups are
  // already children of their parent group in elkGroupMap.
  const groupById = new Map(groups.map((g) => [g.id, g]));

  for (const group of groups) {
    if (group.parent) continue; // nested — handled by parent group
    const tier = groupTiers.get(group.id) ?? 'internal';
    const elkGroup = elkGroupMap.get(group.id);
    if (elkGroup) zoneChildren[tier].push(elkGroup);
  }

  // Ungrouped nodes go directly into their tier zone
  for (const [nodeId, tier] of tierAssignment.nodeTiers) {
    const node = elkNodeMap.get(nodeId);
    if (!node) continue;
    // Only add if not already nested inside a group
    const hasGroup = [...groups].some((g) => {
      const children = elkGroupMap.get(g.id)?.children ?? [];
      return children.some((c) => c.id === nodeId);
    });
    if (!hasGroup) {
      zoneChildren[tier].push(node);
    }
  }

  const tiers: Tier[] = ['external', 'cloud', 'internal'];

  const zoneNodes: ElkNode[] = tiers
    .filter((tier) => zoneChildren[tier].length > 0)
    .map((tier): ElkNode => ({
      id: ZONE_IDS[tier],
      layoutOptions: ZONE_LAYOUT_OPTIONS,
      children: zoneChildren[tier],
      edges: [],
    }));

  // Virtual ordering edges — force ELK to place zones top→bottom.
  // Only add if both endpoint zones are present.
  const presentZones = new Set(zoneNodes.map((z) => z.id));
  const orderingEdges: ElkExtendedEdge[] = [];

  if (presentZones.has(ZONE_IDS.external) && presentZones.has(ZONE_IDS.cloud)) {
    orderingEdges.push({
      id: '__edge_ext_cloud',
      sources: [ZONE_IDS.external],
      targets: [ZONE_IDS.cloud],
    });
  }
  if (presentZones.has(ZONE_IDS.cloud) && presentZones.has(ZONE_IDS.internal)) {
    orderingEdges.push({
      id: '__edge_cloud_int',
      sources: [ZONE_IDS.cloud],
      targets: [ZONE_IDS.internal],
    });
  }
  if (presentZones.has(ZONE_IDS.external) && presentZones.has(ZONE_IDS.internal) && !presentZones.has(ZONE_IDS.cloud)) {
    orderingEdges.push({
      id: '__edge_ext_int',
      sources: [ZONE_IDS.external],
      targets: [ZONE_IDS.internal],
    });
  }

  return { zoneNodes, orderingEdges };
}
