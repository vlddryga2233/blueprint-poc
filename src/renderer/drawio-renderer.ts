import type {
  LayoutResult,
  LayoutResource,
  LayoutConnection,
  LayoutProject,
  LayoutCloud,
  ResourceType,
  ProjectType,
  CloudProvider,
} from '../schema/index.js';

// ─── Style maps ───────────────────────────────────────────────────────────────

const RESOURCE_SHAPE: Record<ResourceType, string> = {
  // ── Legacy generic types ──────────────────────────────────────────────────
  service:      'rounded=1;arcSize=10;',
  database:     'shape=cylinder3;direction=south;',
  queue:        'shape=mxgraph.flowchart.queue;',
  gateway:      'rhombus;',
  loadbalancer: 'triangle;direction=south;',
  storage:      'shape=mxgraph.flowchart.direct_data;',
  function:     'rounded=1;arcSize=50;',
  generic:      'rounded=1;arcSize=10;',
  // ── Compute ───────────────────────────────────────────────────────────────
  server:       'rounded=1;arcSize=10;',
  container:    'rounded=1;arcSize=10;',
  // ── Serverless ────────────────────────────────────────────────────────────
  lambda:              'rounded=1;arcSize=50;',
  'cloud-function':    'rounded=1;arcSize=50;',
  dataflow:            'shape=mxgraph.flowchart.process;',
  'glue-job':          'shape=mxgraph.flowchart.process;',
  // ── Relational Databases ──────────────────────────────────────────────────
  postgres:     'shape=cylinder3;direction=south;',
  mssql:        'shape=cylinder3;direction=south;',
  mysql:        'shape=cylinder3;direction=south;',
  oracle:       'shape=cylinder3;direction=south;',
  // ── NoSQL / Analytical Databases ──────────────────────────────────────────
  bigquery:     'shape=cylinder3;direction=south;',
  redis:        'shape=cylinder3;direction=south;',
  elastic:      'shape=cylinder3;direction=south;',
  mongodb:      'shape=cylinder3;direction=south;',
  documentdb:   'shape=cylinder3;direction=south;',
  firestore:    'shape=cylinder3;direction=south;',
  // ── API ───────────────────────────────────────────────────────────────────
  'google-api': 'rhombus;',
  // ── Managed Services ──────────────────────────────────────────────────────
  'aws-managed-service': 'rounded=1;arcSize=10;',
  'gcp-managed-service': 'rounded=1;arcSize=10;',
  // ── Network ───────────────────────────────────────────────────────────────
  'ext-alb':            'triangle;direction=south;',
  'int-alb':            'triangle;direction=south;',
  'ext-nlb':            'triangle;direction=south;',
  'int-nlb':            'triangle;direction=south;',
  'cloud-nat':          'ellipse;',
  'nat-gateway':        'ellipse;',
  'vpc-endpoint':       'ellipse;',
  'interface-endpoint': 'ellipse;',
  imperva:              'shape=mxgraph.cisco.firewalls.generic_firewall;',
  // ── Platform ──────────────────────────────────────────────────────────────
  jenkins:             'rounded=1;arcSize=10;',
  'artifact-registry': 'rounded=1;arcSize=10;',
  // ── Message Brokers ───────────────────────────────────────────────────────
  kafka:  'shape=mxgraph.flowchart.queue;',
  pubsub: 'shape=mxgraph.flowchart.queue;',
  sns:    'shape=mxgraph.flowchart.queue;',
  sqs:    'shape=mxgraph.flowchart.queue;',
  // ── Storage ───────────────────────────────────────────────────────────────
  'gcs-bucket': 'shape=mxgraph.flowchart.direct_data;',
  's3-bucket':  'shape=mxgraph.flowchart.direct_data;',
  nfs:          'shape=mxgraph.flowchart.direct_data;',
  netapp:       'shape=mxgraph.flowchart.direct_data;',
  'smb-share':  'shape=mxgraph.flowchart.direct_data;',
  fsx:          'shape=mxgraph.flowchart.direct_data;',
};

const RESOURCE_COLORS: Record<ResourceType, { fill: string; stroke: string }> = {
  // ── Legacy generic types ──────────────────────────────────────────────────
  service:      { fill: '#DBEAFE', stroke: '#3B82F6' },
  database:     { fill: '#D1FAE5', stroke: '#10B981' },
  queue:        { fill: '#FEF3C7', stroke: '#F59E0B' },
  gateway:      { fill: '#EDE9FE', stroke: '#8B5CF6' },
  loadbalancer: { fill: '#FCE7F3', stroke: '#EC4899' },
  storage:      { fill: '#E0F2FE', stroke: '#0EA5E9' },
  function:     { fill: '#FFF7ED', stroke: '#F97316' },
  generic:      { fill: '#F3F4F6', stroke: '#6B7280' },
  // ── Compute ───────────────────────────────────────────────────────────────
  server:       { fill: '#F3F4F6', stroke: '#02111B' },
  container:    { fill: '#EFF6FF', stroke: '#2563EB' },
  // ── Serverless ────────────────────────────────────────────────────────────
  lambda:              { fill: '#FFF7ED', stroke: '#F97316' },
  'cloud-function':    { fill: '#FFF7ED', stroke: '#F97316' },
  dataflow:            { fill: '#EDE9FE', stroke: '#7C3AED' },
  'glue-job':          { fill: '#FEF3C7', stroke: '#D97706' },
  // ── Relational Databases ──────────────────────────────────────────────────
  postgres:     { fill: '#FCE0EE', stroke: '#CC0066' },
  mssql:        { fill: '#ECFCCB', stroke: '#76B041' },
  mysql:        { fill: '#CCFBF1', stroke: '#17BEBB' },
  oracle:       { fill: '#FEE9E2', stroke: '#E4572E' },
  // ── NoSQL / Analytical Databases ──────────────────────────────────────────
  bigquery:     { fill: '#E0F0FB', stroke: '#90C2E7' },
  redis:        { fill: '#E0EFF5', stroke: '#4E8098' },
  elastic:      { fill: '#D4EDEB', stroke: '#0B5351' },
  mongodb:      { fill: '#F3F4F6', stroke: '#02111B' },
  documentdb:   { fill: '#EDE8E3', stroke: '#8F8073' },
  firestore:    { fill: '#EDE8E3', stroke: '#8F8073' },
  // ── API ───────────────────────────────────────────────────────────────────
  'google-api': { fill: '#FEF9C3', stroke: '#4285F4' },
  // ── Managed Services ──────────────────────────────────────────────────────
  'aws-managed-service': { fill: '#FFF7ED', stroke: '#FF9900' },
  'gcp-managed-service': { fill: '#FEF9C3', stroke: '#4285F4' },
  // ── Network ───────────────────────────────────────────────────────────────
  'ext-alb':            { fill: '#FCE7F3', stroke: '#EC4899' },
  'int-alb':            { fill: '#FCE7F3', stroke: '#EC4899' },
  'ext-nlb':            { fill: '#F5E9FE', stroke: '#9333EA' },
  'int-nlb':            { fill: '#F5E9FE', stroke: '#9333EA' },
  'cloud-nat':          { fill: '#F0FDF4', stroke: '#16A34A' },
  'nat-gateway':        { fill: '#FFF7ED', stroke: '#FF9900' },
  'vpc-endpoint':       { fill: '#EFF6FF', stroke: '#2563EB' },
  'interface-endpoint': { fill: '#EFF6FF', stroke: '#2563EB' },
  imperva:              { fill: '#FEF2F2', stroke: '#DC2626' },
  // ── Platform ──────────────────────────────────────────────────────────────
  jenkins:             { fill: '#FFF7ED', stroke: '#F0D6B0' },
  'artifact-registry': { fill: '#EFF6FF', stroke: '#4285F4' },
  // ── Message Brokers ───────────────────────────────────────────────────────
  kafka:  { fill: '#FEF3C7', stroke: '#F4AC32' },
  pubsub: { fill: '#F3F4F6', stroke: '#02111B' },
  sns:    { fill: '#F3F4F6', stroke: '#02111B' },
  sqs:    { fill: '#F3F4F6', stroke: '#02111B' },
  // ── Storage ───────────────────────────────────────────────────────────────
  'gcs-bucket': { fill: '#FDE8F8', stroke: '#C084A8' },
  's3-bucket':  { fill: '#EDE0DD', stroke: '#764134' },
  nfs:          { fill: '#EAE5EE', stroke: '#372248' },
  netapp:       { fill: '#EAE5EE', stroke: '#372248' },
  'smb-share':  { fill: '#EAE5EE', stroke: '#372248' },
  fsx:          { fill: '#EAE5EE', stroke: '#372248' },
};

const PROJECT_COLORS: Record<ProjectType, { fill: string; stroke: string; dashed: boolean }> = {
  vpc:       { fill: '#FEF9C3', stroke: '#CA8A04', dashed: true  },
  subnet:    { fill: '#F0FDF4', stroke: '#16A34A', dashed: true  },
  namespace: { fill: '#EFF6FF', stroke: '#2563EB', dashed: false },
  region:    { fill: '#FDF4FF', stroke: '#9333EA', dashed: true  },
  zone:      { fill: '#FFF7ED', stroke: '#EA580C', dashed: true  },
  generic:   { fill: '#F9FAFB', stroke: '#9CA3AF', dashed: true  },
  // ── Provider-specific ────────────────────────────────────────────────────
  'gcp-project': { fill: '#FEF9C3', stroke: '#02111B', dashed: true  },
  'gke-space':   { fill: '#EFF6FF', stroke: '#02111B', dashed: false },
  'aws-account': { fill: '#FFF7ED', stroke: '#02111B', dashed: true  },
};

const CLOUD_COLORS: Record<CloudProvider, { fill: string; stroke: string }> = {
  gcp:           { fill: '#FEF9C3', stroke: '#4285F4' },
  aws:           { fill: '#FFF7ED', stroke: '#FF9900' },
  azure:         { fill: '#EFF6FF', stroke: '#2563EB' },
  'on-premise':  { fill: '#F0FDF4', stroke: '#16A34A' },
  generic:       { fill: '#F9FAFB', stroke: '#9CA3AF' },
};

// ─── Style string builders ────────────────────────────────────────────────────

function buildResourceStyle(resource: LayoutResource): string {
  const meta = (resource.meta ?? {}) as Record<string, unknown>;

  if (typeof meta.drawioShape === 'string') {
    const fill   = typeof meta.fill   === 'string' ? meta.fill   : RESOURCE_COLORS[resource.type]?.fill   ?? '#F3F4F6';
    const stroke = typeof meta.stroke === 'string' ? meta.stroke : RESOURCE_COLORS[resource.type]?.stroke ?? '#6B7280';
    return `${meta.drawioShape}fillColor=${fill};strokeColor=${stroke};fontColor=#1F2937;fontSize=12;fontFamily=Helvetica;whiteSpace=wrap;`;
  }

  const shape  = RESOURCE_SHAPE[resource.type]  ?? RESOURCE_SHAPE.generic;
  const colors = RESOURCE_COLORS[resource.type] ?? RESOURCE_COLORS.generic;
  const fill   = typeof meta.fill   === 'string' ? meta.fill   : colors.fill;
  const stroke = typeof meta.stroke === 'string' ? meta.stroke : colors.stroke;

  return `${shape}fillColor=${fill};strokeColor=${stroke};fontColor=#1F2937;fontSize=12;fontFamily=Helvetica;whiteSpace=wrap;`;
}

function buildProjectStyle(project: LayoutProject): string {
  const meta   = (project.meta ?? {}) as Record<string, unknown>;
  const colors = PROJECT_COLORS[project.type] ?? PROJECT_COLORS.generic;
  const fill   = typeof meta.fill   === 'string' ? meta.fill   : colors.fill;
  const stroke = typeof meta.stroke === 'string' ? meta.stroke : colors.stroke;
  const dashed = colors.dashed ? 'dashed=1;dashPattern=6 3;' : '';

  return [
    'rounded=0;arcSize=3;',
    `fillColor=${fill};strokeColor=${stroke};`,
    dashed,
    'verticalAlign=top;align=right;spacingLeft=8;',
    'fontSize=16;fontStyle=0;fontFamily=Helvetica;',
    'swimlaneLine=0;container=1;collapsible=0;',
    'fontColor=#330000;',
  ].join('');
}

const CLOUD_STYLES: Partial<Record<CloudProvider, string>> = {
  gcp: [
    'rounded=0;arcSize=3;fillColor=none;strokeColor=#4285F4;',
    'verticalAlign=top;align=right;spacingLeft=8;',
    'fontSize=18;fontStyle=1;fontFamily=Helvetica;',
    'swimlaneLine=0;container=1;collapsible=0;',
    'strokeWidth=2;fontColor=#4285F4;',
  ].join(''),
};

function buildCloudStyle(cloud: LayoutCloud): string {
  if (CLOUD_STYLES[cloud.provider]) return CLOUD_STYLES[cloud.provider]!;

  const colors = CLOUD_COLORS[cloud.provider] ?? CLOUD_COLORS.generic;
  const meta   = (cloud.meta ?? {}) as Record<string, unknown>;
  const fill   = typeof meta.fill   === 'string' ? meta.fill   : colors.fill;
  const stroke = typeof meta.stroke === 'string' ? meta.stroke : colors.stroke;

  return [
    'rounded=0;arcSize=3;',
    `fillColor=${fill};strokeColor=${stroke};`,
    'verticalAlign=top;align=right;spacingLeft=8;',
    'fontSize=18;fontStyle=1;fontFamily=Helvetica;',
    'swimlaneLine=0;container=1;collapsible=0;',
  ].join('');
}

const EDGE_STYLE =
  'edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;strokeColor=#6B7280;strokeWidth=3;startArrow=oval;startFill=1;endArrow=block;endFill=1;';

// ─── Connection color maps ────────────────────────────────────────────────────

const CONNECTION_TYPE_COLORS: Record<string, string> = {
  protocol:       '#6B7280',
  permission:     '#7C3AED',
  dataflow:       '#0EA5E9',
  workflow:       '#10B981',
  'out-of-scope': '#D1D5DB',
};

const PROTOCOL_COLORS: Record<string, string> = {
  https:        '#000000',
  smtp:         '#F46036',
  smb:          '#372248',
  nfs:          '#372248',
  ssh:          '#CC2936',
  rdp:          '#CC2936',
  'custom-tcp': '#4C5B5C',
  'custom-udp': '#6A6262',
};

// ─── XML helpers ──────────────────────────────────────────────────────────────

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function attr(name: string, value: string | number): string {
  return ` ${name}="${esc(String(value))}"`;
}

// ─── Cell renderers ───────────────────────────────────────────────────────────

function renderCloudCell(cloud: LayoutCloud, relX: number, relY: number): string {
  const style = buildCloudStyle(cloud);
  return (
    `  <mxCell${attr('id', cloud.id)}${attr('value', cloud.label)}` +
    ` style="${esc(style)}" vertex="1" parent="1">\n` +
    `    <mxGeometry${attr('x', relX)}${attr('y', relY)}` +
    `${attr('width', cloud.width)}${attr('height', cloud.height)} as="geometry" />\n` +
    `  </mxCell>`
  );
}

function renderProjectCell(project: LayoutProject, relX: number, relY: number): string {
  const parent = project.parent ?? '1';
  const style  = buildProjectStyle(project);
  return (
    `  <mxCell${attr('id', project.id)}${attr('value', project.label)}` +
    ` style="${esc(style)}" vertex="1"${attr('parent', parent)}>\n` +
    `    <mxGeometry${attr('x', relX)}${attr('y', relY)}` +
    `${attr('width', project.width)}${attr('height', project.height)} as="geometry" />\n` +
    `  </mxCell>`
  );
}

function renderResourceCell(resource: LayoutResource, relX: number, relY: number, parentId: string): string {
  const style = buildResourceStyle(resource);
  return (
    `  <mxCell${attr('id', resource.id)}${attr('value', resource.label)}` +
    ` style="${esc(style)}" vertex="1"${attr('parent', parentId)}>\n` +
    `    <mxGeometry${attr('x', relX)}${attr('y', relY)}` +
    `${attr('width', resource.width)}${attr('height', resource.height)} as="geometry" />\n` +
    `  </mxCell>`
  );
}

function renderConnectionCell(
  conn: LayoutConnection,
  resourceParentMap: Map<string, string>,
  absPos: Map<string, { x: number; y: number }>,
  resourceGeom: Map<string, { x: number; y: number; width: number; height: number }>,
  containerBounds: Map<string, { x: number; y: number; width: number; height: number }>,
): string {
  const meta  = (conn.meta ?? {}) as Record<string, unknown>;
  const width = typeof meta.width === 'number' ? meta.width : 3;

  // Resolve edge color: protocol → connection type → meta.color → default
  let color = '#6B7280';
  if (conn.protocol && PROTOCOL_COLORS[conn.protocol]) {
    color = PROTOCOL_COLORS[conn.protocol];
  } else if (conn.type && CONNECTION_TYPE_COLORS[conn.type]) {
    color = CONNECTION_TYPE_COLORS[conn.type];
  } else if (typeof meta.color === 'string') {
    color = meta.color;
  }

  // Dashed: out-of-scope connection type, or explicit meta.dash
  const isOutOfScope = conn.type === 'out-of-scope';
  const dash = isOutOfScope
    ? 'dashed=1;dashPattern=8 4;'
    : (typeof meta.dash === 'string' ? `dashed=1;dashPattern=${meta.dash};` : '');

  const srcParent = resourceParentMap.get(conn.source) ?? '1';
  const tgtParent = resourceParentMap.get(conn.target) ?? '1';

  // When source and target are in the same container, the edge must be a child
  // of that container. An edge with parent="1" referencing resources inside a
  // container will appear with a disconnected (floating) endpoint in draw.io.
  let edgeParent = '1';
  let wpOffsetX  = 0;
  let wpOffsetY  = 0;
  if (srcParent === tgtParent && srcParent !== '1') {
    edgeParent = srcParent;
    const g = absPos.get(srcParent);
    if (g) { wpOffsetX = g.x; wpOffsetY = g.y; }
  }

  // Pin exit and entry to ELK's computed boundary points so multiple edges
  // from the same source/target get distinct connection points.
  let exitStyle  = '';
  let entryStyle = '';
  let nx = 0.5, ny = 0.5;

  if (conn.points.length >= 2) {
    const src = resourceGeom.get(conn.source);
    const tgt = resourceGeom.get(conn.target);
    const p0  = conn.points[0];
    const pN  = conn.points[conn.points.length - 1];

    if (src && src.width > 0 && src.height > 0) {
      const ex = Math.round(((p0.x - src.x) / src.width)  * 100) / 100;
      const ey = Math.round(((p0.y - src.y) / src.height) * 100) / 100;
      exitStyle = `exitX=${ex};exitY=${ey};exitDx=0;exitDy=0;`;
    }

    if (tgt && tgt.width > 0 && tgt.height > 0) {
      nx = Math.round(((pN.x - tgt.x) / tgt.width)  * 100) / 100;
      ny = Math.round(((pN.y - tgt.y) / tgt.height) * 100) / 100;
      entryStyle = `entryX=${nx};entryY=${ny};entryDx=0;entryDy=0;`;
    }
  }

  const style = `${EDGE_STYLE}strokeColor=${color};strokeWidth=${width};${dash}${exitStyle}${entryStyle}`;

  // Build waypoints from ELK intermediate points.
  // For cross-container edges: if the last intermediate waypoint is outside the
  // target container, inject an extra waypoint just inside the container boundary
  // so the final segment never visually pierces the container wall.
  const INSET = 12;
  const intermediates = conn.points.slice(1, -1);

  if (edgeParent === '1' && tgtParent !== '1') {
    const cb = containerBounds.get(tgtParent);
    const lastPt = intermediates[intermediates.length - 1] ?? conn.points[0];
    if (cb) {
      if      (ny <= 0.05 && lastPt.y < cb.y)                   intermediates.push({ x: lastPt.x, y: cb.y + INSET });
      else if (ny >= 0.95 && lastPt.y > cb.y + cb.height)       intermediates.push({ x: lastPt.x, y: cb.y + cb.height - INSET });
      else if (nx <= 0.05 && lastPt.x < cb.x)                   intermediates.push({ x: cb.x + INSET, y: lastPt.y });
      else if (nx >= 0.95 && lastPt.x > cb.x + cb.width)        intermediates.push({ x: cb.x + cb.width - INSET, y: lastPt.y });
    }
  }

  const pointsXml = intermediates.length > 0
    ? `\n      <Array as="points">\n` +
      intermediates.map((p) =>
        `        <mxPoint${attr('x', Math.round(p.x - wpOffsetX))}${attr('y', Math.round(p.y - wpOffsetY))} />`
      ).join('\n') +
      `\n      </Array>`
    : '';

  const label = conn.label ?? '';
  return (
    `  <mxCell${attr('id', conn.id)}${attr('value', label)}` +
    ` style="${esc(style)}" edge="1"` +
    `${attr('source', conn.source)}${attr('target', conn.target)}${attr('parent', edgeParent)}>\n` +
    `    <mxGeometry relative="1" as="geometry">${pointsXml}\n    </mxGeometry>\n` +
    `  </mxCell>`
  );
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function renderDrawio(layout: LayoutResult, title = 'Diagram'): string {
  // Build absolute position map for all containers (clouds + projects)
  const absPos = new Map<string, { x: number; y: number }>();
  for (const c of layout.clouds)   absPos.set(c.id, { x: c.x, y: c.y });
  for (const p of layout.projects) absPos.set(p.id, { x: p.x, y: p.y });

  // All containers in one list for containment checks
  type Container = { id: string; x: number; y: number; width: number; height: number };
  const allContainers: Container[] = [
    ...layout.clouds.map((c) => ({ id: c.id, x: c.x, y: c.y, width: c.width, height: c.height })),
    ...layout.projects.map((p) => ({ id: p.id, x: p.x, y: p.y, width: p.width, height: p.height })),
  ];

  function relative(absX: number, absY: number, parentId: string | undefined): { x: number; y: number } {
    if (!parentId) return { x: absX, y: absY };
    const p = absPos.get(parentId);
    if (!p) return { x: absX, y: absY };
    return { x: absX - p.x, y: absY - p.y };
  }

  // Sort containers depth-first so parents are declared before children
  // Clouds are always depth 0; projects depth = 1 + parent depth
  const containerDepth = new Map<string, number>();
  function getProjectDepth(p: LayoutProject): number {
    if (containerDepth.has(p.id)) return containerDepth.get(p.id)!;
    const parentIsProject = layout.projects.find((pp) => pp.id === p.parent);
    const d = parentIsProject ? 1 + getProjectDepth(parentIsProject) : 1;
    containerDepth.set(p.id, d);
    return d;
  }
  for (const c of layout.clouds)   containerDepth.set(c.id, 0);
  for (const p of layout.projects) getProjectDepth(p);

  const sortedProjects = [...layout.projects].sort(
    (a, b) => (containerDepth.get(a.id) ?? 1) - (containerDepth.get(b.id) ?? 1),
  );

  // Find the smallest container that contains a resource's center
  function findResourceParent(resource: LayoutResource): string {
    const cx = resource.x + resource.width / 2;
    const cy = resource.y + resource.height / 2;
    let best: Container | null = null;
    let bestArea = Infinity;
    for (const c of allContainers) {
      if (cx >= c.x && cx <= c.x + c.width && cy >= c.y && cy <= c.y + c.height) {
        const area = c.width * c.height;
        if (area < bestArea) { best = c; bestArea = area; }
      }
    }
    return best?.id ?? '1';
  }

  const cells: string[] = [];

  // Build resource→direct-parent-container map (needed for connection parent resolution)
  const resourceParentMap = new Map<string, string>();
  for (const r of layout.resources) {
    resourceParentMap.set(r.id, findResourceParent(r));
  }

  // Clouds (always at root level)
  for (const c of layout.clouds) {
    cells.push(renderCloudCell(c, Math.round(c.x), Math.round(c.y)));
  }

  // Projects (depth-sorted so parents come first)
  for (const p of sortedProjects) {
    const rel = relative(p.x, p.y, p.parent);
    cells.push(renderProjectCell(p, Math.round(rel.x), Math.round(rel.y)));
  }

  // Resources
  for (const r of layout.resources) {
    const parentId  = findResourceParent(r);
    const parentAbs = parentId !== '1' ? absPos.get(parentId) : undefined;
    const relX = Math.round(r.x - (parentAbs?.x ?? 0));
    const relY = Math.round(r.y - (parentAbs?.y ?? 0));
    cells.push(renderResourceCell(r, relX, relY, parentId));
  }

  // Build resource→absolute-geometry map (for exit/entry point computation)
  const resourceGeom = new Map<string, { x: number; y: number; width: number; height: number }>();
  for (const r of layout.resources) {
    resourceGeom.set(r.id, { x: r.x, y: r.y, width: r.width, height: r.height });
  }

  // Build container bounds map (for cross-container waypoint boundary injection)
  const containerBounds = new Map<string, { x: number; y: number; width: number; height: number }>();
  for (const c of allContainers) {
    containerBounds.set(c.id, { x: c.x, y: c.y, width: c.width, height: c.height });
  }

  // Connections
  for (const conn of layout.connections) {
    cells.push(renderConnectionCell(conn, resourceParentMap, absPos, resourceGeom, containerBounds));
  }

  return [
    `<mxGraphModel dx="1422" dy="762" grid="1" gridSize="10" guides="1"`,
    `  tooltips="1" connect="1" arrows="1" fold="1" page="1"`,
    `  pageScale="1" pageWidth="${layout.width + 80}" pageHeight="${layout.height + 80}"`,
    `  math="0" shadow="0">`,
    `  <root>`,
    `    <mxCell id="0" />`,
    `    <mxCell id="1" parent="0" />`,
    ...cells,
    `  </root>`,
    `</mxGraphModel>`,
  ].join('\n');
}
