import ELK from 'elkjs';
import type { ElkNode, ElkExtendedEdge, LayoutOptions } from 'elkjs';
import type {
  DiagramInput,
  DiagramCloud,
  DiagramProject,
  DiagramResource,
  LayoutResult,
  LayoutCloud,
  LayoutProject,
  LayoutResource,
  LayoutConnection,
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
    'elk.layered.nodePlacement.strategy': 'SIMPLE',
    'elk.layered.layering.strategy': 'COFFMAN_GRAHAM',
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

function buildElkResource(resource: DiagramResource): ElkNode {
  return {
    id: resource.id,
    width: resource.width ?? NODE_DEFAULTS.width,
    height: resource.height ?? NODE_DEFAULTS.height,
    layoutOptions: {
      'elk.portConstraints': 'FREE',
    },
    ports: [],
  };
}

function buildElkProject(project: DiagramProject, direction: string): ElkNode {
  const minSizeOptions: Record<string, string> = (() => {
    if (project.minWidth == null && project.minHeight == null) return {};
    const w = project.minWidth ?? 0;
    const h = project.minHeight ?? 0;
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
    id: project.id,
    layoutOptions: { ...compoundLayoutOptions(direction), ...minSizeOptions, ...(project.layoutOptions ?? {}) },
    children: [],
    edges: [],
    ports: [],
  };
}

function buildElkCloud(cloud: DiagramCloud, direction: string): ElkNode {
  const minSizeOptions: Record<string, string> = (() => {
    if (cloud.minWidth == null && cloud.minHeight == null) return {};
    const w = cloud.minWidth ?? 0;
    const h = cloud.minHeight ?? 0;
    const [first, second] =
      direction === 'DOWN' || direction === 'UP' ? [h, w] : [w, h];
    return {
      'org.eclipse.elk.nodeSize.constraints': 'MINIMUM_SIZE',
      'org.eclipse.elk.nodeSize.minimum': `(${first}, ${second})`,
    };
  })();

  return {
    id: cloud.id,
    layoutOptions: { ...compoundLayoutOptions(direction), ...minSizeOptions, ...(cloud.layoutOptions ?? {}) },
    children: [],
    edges: [],
    ports: [],
  };
}

// ─── Main adapter ─────────────────────────────────────────────────────────────

export async function computeLayout(input: DiagramInput): Promise<LayoutResult> {
  const elk = new ELK();

  const direction = input.direction ?? 'RIGHT';

  // Index clouds, projects, and resources for quick lookup
  const cloudMap = new Map<string, ElkNode>(
    input.clouds.map((c) => [c.id, buildElkCloud(c, direction)]),
  );
  const projectMap = new Map<string, ElkNode>(
    input.projects.map((p) => [p.id, buildElkProject(p, direction)]),
  );
  const resourceMap = new Map<string, ElkNode>(
    input.resources.map((r) => [r.id, buildElkResource(r)]),
  );

  // Assign resources to their parent project (or root)
  const rootChildren: ElkNode[] = [];

  for (const resource of input.resources) {
    const elkNode = resourceMap.get(resource.id)!;
    if (resource.project) {
      const parent = projectMap.get(resource.project);
      if (!parent) throw new Error(`Resource "${resource.id}" references unknown project "${resource.project}"`);
      parent.children = parent.children ?? [];
      parent.children.push(elkNode);
    } else {
      rootChildren.push(elkNode);
    }
  }

  // Assign projects to their parent project or cloud (or root) — handles nesting
  // Process in topological order: parents before children
  const assignedProjects = new Set<string>();

  function assignProject(projectId: string): void {
    if (assignedProjects.has(projectId)) return;
    const project = input.projects.find((p) => p.id === projectId)!;
    if (project.parent) {
      assignProject(project.parent);
      const parent = projectMap.get(project.parent);
      if (!parent) throw new Error(`Project "${projectId}" references unknown parent project "${project.parent}"`);
      parent.children = parent.children ?? [];
      parent.children.push(projectMap.get(projectId)!);
    } else if (project.cloud) {
      const cloud = cloudMap.get(project.cloud);
      if (!cloud) throw new Error(`Project "${projectId}" references unknown cloud "${project.cloud}"`);
      cloud.children = cloud.children ?? [];
      cloud.children.push(projectMap.get(projectId)!);
    } else {
      rootChildren.push(projectMap.get(projectId)!);
    }
    assignedProjects.add(projectId);
  }

  for (const project of input.projects) {
    assignProject(project.id);
  }

  // Clouds are always root-level
  for (const cloud of input.clouds) {
    rootChildren.push(cloudMap.get(cloud.id)!);
  }

  // Build ELK edges with optional port hints
  const elkEdges: ElkExtendedEdge[] = input.connections.map((conn) => {
    const elkEdge: ElkExtendedEdge = {
      id: conn.id,
      sources: [conn.source],
      targets: [conn.target],
    };

    if (conn.sourcePort) {
      const portId = makePortId(conn.source, conn.sourcePort);
      const sourceNode = resourceMap.get(conn.source);
      if (sourceNode) {
        sourceNode.ports = sourceNode.ports ?? [];
        if (!sourceNode.ports.find((p) => p.id === portId)) {
          sourceNode.ports.push({
            id: portId,
            layoutOptions: {
              'elk.port.side': PORT_SIDE_MAP[conn.sourcePort],
            },
          });
        }
      }
      elkEdge.sources = [portId];
    }

    if (conn.targetPort) {
      const portId = makePortId(conn.target, conn.targetPort);
      const targetNode = resourceMap.get(conn.target);
      if (targetNode) {
        targetNode.ports = targetNode.ports ?? [];
        if (!targetNode.ports.find((p) => p.id === portId)) {
          targetNode.ports.push({
            id: portId,
            layoutOptions: {
              'elk.port.side': PORT_SIDE_MAP[conn.targetPort],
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

  const layoutResources: LayoutResource[] = [];
  const layoutProjects: LayoutProject[] = [];
  const layoutClouds: LayoutCloud[] = [];

  function collectNodes(elkNode: ElkNode, offsetX = 0, offsetY = 0): void {
    const absX = (elkNode.x ?? 0) + offsetX;
    const absY = (elkNode.y ?? 0) + offsetY;

    const domainResource = input.resources.find((r) => r.id === elkNode.id);
    const domainProject  = input.projects.find((p) => p.id === elkNode.id);
    const domainCloud    = input.clouds.find((c) => c.id === elkNode.id);

    if (domainResource) {
      layoutResources.push({
        id: elkNode.id,
        label: domainResource.label,
        type: domainResource.type ?? 'generic',
        x: absX,
        y: absY,
        width: elkNode.width ?? NODE_DEFAULTS.width,
        height: elkNode.height ?? NODE_DEFAULTS.height,
        meta: domainResource.meta,
      });
    } else if (domainProject) {
      layoutProjects.push({
        id: elkNode.id,
        label: domainProject.label,
        type: domainProject.type ?? 'generic',
        x: absX,
        y: absY,
        width: elkNode.width ?? 200,
        height: elkNode.height ?? 200,
        parent: domainProject.parent ?? domainProject.cloud,
        meta: domainProject.meta,
      });
    } else if (domainCloud) {
      layoutClouds.push({
        id: elkNode.id,
        label: domainCloud.label,
        provider: domainCloud.provider ?? 'generic',
        x: absX,
        y: absY,
        width: elkNode.width ?? 200,
        height: elkNode.height ?? 200,
        meta: domainCloud.meta,
      });
    }

    for (const child of elkNode.children ?? []) {
      collectNodes(child, absX, absY);
    }
  }

  collectNodes(result);

  // Build a lookup: resource/project/cloud id → absolute {x, y} and {width, height}
  const absolutePos = new Map<string, { x: number; y: number }>();
  const nodeSize = new Map<string, { w: number; h: number }>();
  absolutePos.set('root', { x: 0, y: 0 });
  for (const r of layoutResources) {
    absolutePos.set(r.id, { x: r.x, y: r.y });
    nodeSize.set(r.id, { w: r.width, h: r.height });
  }
  for (const p of layoutProjects) {
    absolutePos.set(p.id, { x: p.x, y: p.y });
    nodeSize.set(p.id, { w: p.width, h: p.height });
  }
  for (const c of layoutClouds) {
    absolutePos.set(c.id, { x: c.x, y: c.y });
    nodeSize.set(c.id, { w: c.width, h: c.height });
  }

  // With hierarchyHandling=INCLUDE_CHILDREN, ELK places ALL edges on the root
  // but each edge carries a `container` field indicating the logical owner.
  // Edge section coordinates are relative to that container's position.
  // Non-layered algorithms (force, stress, mrtree, rectpacking) don't produce
  // sections — fall back to a straight line between node centers.
  const layoutConnections: LayoutConnection[] = [];

  function collectEdges(elkNode: ElkNode): void {
    for (const elkEdge of elkNode.edges ?? []) {
      const domainConn = input.connections.find((c) => c.id === elkEdge.id);
      if (!domainConn) continue;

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
        // Fallback: straight line between the centers of source and target resources
        const srcPos  = absolutePos.get(domainConn.source);
        const tgtPos  = absolutePos.get(domainConn.target);
        const srcSize = nodeSize.get(domainConn.source);
        const tgtSize = nodeSize.get(domainConn.target);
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

      layoutConnections.push({
        id: elkEdge.id,
        source: domainConn.source,
        target: domainConn.target,
        label: domainConn.label,
        type: domainConn.type,
        protocol: domainConn.protocol,
        points,
        meta: domainConn.meta,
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
    resources: layoutResources,
    connections: layoutConnections,
    projects: layoutProjects,
    clouds: layoutClouds,
  };
}
