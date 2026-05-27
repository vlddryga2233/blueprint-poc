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

export const CLOUD_PANEL_PREFIX = '__cloud_panel_';
const CLOUD_PANEL_EDGE_PREFIX = '__edge_panel_';

// Virtual edge IDs — excluded from rendered output
export const ZONE_ORDER_EDGE_IDS = new Set([
  '__edge_ext_cloud',
  '__edge_cloud_int',
]);

/** Returns true for any virtual ordering edge that should not be rendered. */
export function isVirtualEdge(edgeId: string): boolean {
  return (
    ZONE_ORDER_EDGE_IDS.has(edgeId) ||
    edgeId === '__edge_ext_int' ||
    edgeId.startsWith(CLOUD_PANEL_EDGE_PREFIX)
  );
}

const ZONE_LAYOUT_OPTIONS: LayoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
  'elk.layered.unnecessaryBendpoints': 'true',
  'elk.spacing.nodeNode': '40',
  'elk.spacing.edgeNode': '20',
  'elk.spacing.edgeEdge': '10',
  'elk.padding': '[top=50, left=30, bottom=30, right=30]',
};

/**
 * Cloud zone options: direction RIGHT so panels are side-by-side, plus
 * INCLUDE_CHILDREN so real cross-panel edges (e.g. GCP service → AWS lambda)
 * are routed correctly inside the cloud zone rather than just at panel boundaries.
 */
const CLOUD_ZONE_LAYOUT_OPTIONS: LayoutOptions = {
  ...ZONE_LAYOUT_OPTIONS,
  'elk.direction': 'RIGHT',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
};

/** Layout options for a per-cloud-provider panel (stacks content downward) */
const CLOUD_PANEL_LAYOUT_OPTIONS: LayoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
  'elk.layered.unnecessaryBendpoints': 'true',
  'elk.spacing.nodeNode': '30',
  'elk.spacing.edgeNode': '15',
  'elk.padding': '[top=50, left=20, bottom=20, right=20]',
};

/**
 * Builds the cloud zone node. When multiple cloud providers exist, wraps each
 * provider's groups in a per-provider panel (direction: DOWN) so they appear
 * side-by-side. The primary provider (most nodes) is placed first (left-hand
 * side); secondary providers appear to its right.
 */
function buildCloudZone(
  tierAssignment: TierAssignment,
  elkGroupMap: Map<string, ElkNode>,
  ungroupedCloudNodes: ElkNode[],
): ElkNode {
  const { cloudProviders } = tierAssignment;

  // Single provider (or zero) — put groups directly in the zone (flat layout)
  if (cloudProviders.length <= 1) {
    const children: ElkNode[] = [
      ...cloudProviders.map((cp) => elkGroupMap.get(cp.groupId)).filter((n): n is ElkNode => !!n),
      ...ungroupedCloudNodes,
    ];
    return {
      id: ZONE_IDS.cloud,
      layoutOptions: CLOUD_ZONE_LAYOUT_OPTIONS,
      children,
      edges: [],
    };
  }

  // Multiple providers — create per-provider panel containers
  const primary = cloudProviders.find((cp) => cp.isPrimary)!;
  const secondaries = cloudProviders.filter((cp) => !cp.isPrimary);

  const panels: ElkNode[] = [];
  const panelEdges: ElkExtendedEdge[] = [];

  const primaryPanelId = `${CLOUD_PANEL_PREFIX}${primary.groupId}`;
  const primaryGroup = elkGroupMap.get(primary.groupId);

  panels.push({
    id: primaryPanelId,
    layoutOptions: CLOUD_PANEL_LAYOUT_OPTIONS,
    children: [...(primaryGroup ? [primaryGroup] : []), ...ungroupedCloudNodes],
    edges: [],
  });

  for (const sec of secondaries) {
    const secPanelId = `${CLOUD_PANEL_PREFIX}${sec.groupId}`;
    const secGroup = elkGroupMap.get(sec.groupId);
    panels.push({
      id: secPanelId,
      layoutOptions: CLOUD_PANEL_LAYOUT_OPTIONS,
      children: secGroup ? [secGroup] : [],
      edges: [],
    });
    // Virtual ordering edge: primary → secondary puts secondary to the RIGHT.
    // NOTE: real cross-cloud edges (GCP→AWS) also reinforce this order since
    // CLOUD_ZONE_LAYOUT_OPTIONS uses INCLUDE_CHILDREN with direction RIGHT.
    panelEdges.push({
      id: `${CLOUD_PANEL_EDGE_PREFIX}${primary.groupId}_${sec.groupId}`,
      sources: [primaryPanelId],
      targets: [secPanelId],
    });
  }

  return {
    id: ZONE_IDS.cloud,
    layoutOptions: CLOUD_ZONE_LAYOUT_OPTIONS,
    children: panels,
    edges: panelEdges,
  };
}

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

  // Track which group IDs are cloud provider top-level (handled by panels)
  const cloudProviderIds = new Set(tierAssignment.cloudProviders.map((cp) => cp.groupId));

  // Only assign root-level groups (no parent) to zones; nested groups are
  // already children of their parent group in elkGroupMap.
  for (const group of groups) {
    if (group.parent) continue; // nested — handled by parent group
    const tier = groupTiers.get(group.id) ?? 'internal';
    // Cloud provider groups are handled by buildCloudZone (panels); skip here
    if (tier === 'cloud' && cloudProviderIds.has(group.id)) continue;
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

  // Build the cloud zone node (may contain provider panels)
  const cloudZoneNode = buildCloudZone(tierAssignment, elkGroupMap, zoneChildren.cloud);
  // zoneChildren.cloud already merged into cloudZoneNode; clear it
  zoneChildren.cloud = [];

  const tiers: Tier[] = ['external', 'cloud', 'internal'];

  const zoneNodes: ElkNode[] = tiers
    .filter((tier) => {
      if (tier === 'cloud') return cloudZoneNode.children && cloudZoneNode.children.length > 0;
      return zoneChildren[tier].length > 0;
    })
    .map((tier): ElkNode => {
      if (tier === 'cloud') return cloudZoneNode;
      return {
        id: ZONE_IDS[tier],
        layoutOptions: ZONE_LAYOUT_OPTIONS,
        children: zoneChildren[tier],
        edges: [],
      };
    });

  // Virtual ordering edges — force ELK to place zones top→bottom.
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
