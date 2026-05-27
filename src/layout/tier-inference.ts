import type { DiagramGroup, DiagramNode, GroupType, Tier } from '../schema/index.js';

// ─── Tier rules ───────────────────────────────────────────────────────────────

const CLOUD_TYPES = new Set<GroupType>(['gcp', 'gcp_project', 'aws', 'aws_account']);
const EXTERNAL_TYPES = new Set<GroupType>(['external_system']);
/** Cloud provider root types (not sub-types like gcp_project) */
const CLOUD_PROVIDER_TYPES = new Set<GroupType>(['gcp', 'aws']);

/** Walk up the group parent chain and return the tier of the root ancestor. */
function rootGroupTier(groupId: string, groupById: Map<string, DiagramGroup>): Tier {
  let current = groupById.get(groupId);
  while (current) {
    if (CLOUD_TYPES.has(current.type)) return 'cloud';
    if (EXTERNAL_TYPES.has(current.type)) return 'external';
    if (current.parent) {
      current = groupById.get(current.parent);
    } else {
      break;
    }
  }
  return 'internal';
}

export interface CloudProvider {
  groupId: string;
  type: GroupType;
  isPrimary: boolean;
  nodeCount: number;
}

export interface TierAssignment {
  /** group id → tier */
  groupTiers: Map<string, Tier>;
  /** node id → tier */
  nodeTiers: Map<string, Tier>;
  /** true if at least one non-internal group was found (activates zoned layout) */
  hasZonedGroups: boolean;
  /** top-level cloud provider groups, ordered primary first */
  cloudProviders: CloudProvider[];
}

export function inferTiers(
  nodes: DiagramNode[],
  groups: DiagramGroup[],
): TierAssignment {
  const groupById = new Map(groups.map((g) => [g.id, g]));

  const groupTiers = new Map<string, Tier>();
  for (const group of groups) {
    groupTiers.set(group.id, rootGroupTier(group.id, groupById));
  }

  const nodeTiers = new Map<string, Tier>();
  for (const node of nodes) {
    if (node.group) {
      nodeTiers.set(node.id, groupTiers.get(node.group) ?? 'internal');
    } else {
      nodeTiers.set(node.id, 'internal');
    }
  }

  const hasZonedGroups = [...groupTiers.values()].some((t) => t !== 'internal');

  // ─── Cloud provider detection ────────────────────────────────────────────

  /** Recursively count all descendant nodes under a group */
  function countDescendants(groupId: string): number {
    const direct = nodes.filter((n) => n.group === groupId).length;
    const childGroups = groups.filter((g) => g.parent === groupId);
    return direct + childGroups.reduce((sum, cg) => sum + countDescendants(cg.id), 0);
  }

  // Only top-level cloud provider groups (gcp / aws, no parent)
  const topLevelProviders = groups.filter(
    (g) => CLOUD_PROVIDER_TYPES.has(g.type) && !g.parent,
  );

  const withCounts = topLevelProviders.map((g) => ({
    groupId: g.id,
    type: g.type,
    nodeCount: countDescendants(g.id),
  }));

  // Primary = highest node count; ties broken by first occurrence
  const maxCount = withCounts.reduce((m, p) => Math.max(m, p.nodeCount), 0);
  let primaryAssigned = false;

  const cloudProviders: CloudProvider[] = withCounts.map((p) => {
    const isPrimary = !primaryAssigned && p.nodeCount === maxCount;
    if (isPrimary) primaryAssigned = true;
    return { ...p, isPrimary };
  });

  // Sort: primary first, then secondaries
  cloudProviders.sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));

  return { groupTiers, nodeTiers, hasZonedGroups, cloudProviders };
}
