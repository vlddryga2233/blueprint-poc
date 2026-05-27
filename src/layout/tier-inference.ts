import type { DiagramGroup, DiagramNode, GroupType, Tier } from '../schema/index.js';

// ─── Tier rules ───────────────────────────────────────────────────────────────

const CLOUD_TYPES = new Set<GroupType>(['gcp', 'gcp_project', 'aws', 'aws_account']);
const EXTERNAL_TYPES = new Set<GroupType>(['external_system']);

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

export interface TierAssignment {
  /** group id → tier */
  groupTiers: Map<string, Tier>;
  /** node id → tier */
  nodeTiers: Map<string, Tier>;
  /** true if at least one non-internal group was found (activates zoned layout) */
  hasZonedGroups: boolean;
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

  return { groupTiers, nodeTiers, hasZonedGroups };
}
