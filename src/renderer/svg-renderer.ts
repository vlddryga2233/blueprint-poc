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

// ─── Color palettes ───────────────────────────────────────────────────────────

const RESOURCE_COLORS: Record<ResourceType, { fill: string; stroke: string; icon: string }> = {
  // ── Legacy generic types ──────────────────────────────────────────────────
  service:      { fill: '#DBEAFE', stroke: '#3B82F6', icon: '⬡' },
  database:     { fill: '#D1FAE5', stroke: '#10B981', icon: '🗄' },
  queue:        { fill: '#FEF3C7', stroke: '#F59E0B', icon: '⇶' },
  gateway:      { fill: '#EDE9FE', stroke: '#8B5CF6', icon: '⬡' },
  loadbalancer: { fill: '#FCE7F3', stroke: '#EC4899', icon: '⚖' },
  storage:      { fill: '#E0F2FE', stroke: '#0EA5E9', icon: '🗂' },
  function:     { fill: '#FFF7ED', stroke: '#F97316', icon: 'λ' },
  generic:      { fill: '#F3F4F6', stroke: '#6B7280', icon: '□' },
  // ── Compute ───────────────────────────────────────────────────────────────
  server:       { fill: '#F3F4F6', stroke: '#02111B', icon: '🖥' },
  container:    { fill: '#EFF6FF', stroke: '#2563EB', icon: '⬡' },
  // ── Serverless ────────────────────────────────────────────────────────────
  lambda:              { fill: '#FFF7ED', stroke: '#F97316', icon: 'λ' },
  'cloud-function':    { fill: '#FFF7ED', stroke: '#F97316', icon: 'λ' },
  dataflow:            { fill: '#EDE9FE', stroke: '#7C3AED', icon: '⇶' },
  'glue-job':          { fill: '#FEF3C7', stroke: '#D97706', icon: '⚙' },
  // ── Relational Databases ──────────────────────────────────────────────────
  postgres:     { fill: '#FCE0EE', stroke: '#CC0066', icon: '🗄' },
  mssql:        { fill: '#ECFCCB', stroke: '#76B041', icon: '🗄' },
  mysql:        { fill: '#CCFBF1', stroke: '#17BEBB', icon: '🗄' },
  oracle:       { fill: '#FEE9E2', stroke: '#E4572E', icon: '🗄' },
  // ── NoSQL / Analytical Databases ──────────────────────────────────────────
  bigquery:     { fill: '#E0F0FB', stroke: '#90C2E7', icon: '🗄' },
  redis:        { fill: '#E0EFF5', stroke: '#4E8098', icon: '🗄' },
  elastic:      { fill: '#D4EDEB', stroke: '#0B5351', icon: '🗄' },
  mongodb:      { fill: '#F3F4F6', stroke: '#02111B', icon: '🗄' },
  documentdb:   { fill: '#EDE8E3', stroke: '#8F8073', icon: '🗄' },
  firestore:    { fill: '#EDE8E3', stroke: '#8F8073', icon: '🗄' },
  // ── API ───────────────────────────────────────────────────────────────────
  'google-api': { fill: '#FEF9C3', stroke: '#4285F4', icon: '⬡' },
  // ── Managed Services ──────────────────────────────────────────────────────
  'aws-managed-service': { fill: '#FFF7ED', stroke: '#FF9900', icon: '☁' },
  'gcp-managed-service': { fill: '#FEF9C3', stroke: '#4285F4', icon: '☁' },
  // ── Network ───────────────────────────────────────────────────────────────
  'ext-alb':            { fill: '#FCE7F3', stroke: '#EC4899', icon: '⚖' },
  'int-alb':            { fill: '#FCE7F3', stroke: '#EC4899', icon: '⚖' },
  'ext-nlb':            { fill: '#F5E9FE', stroke: '#9333EA', icon: '⚖' },
  'int-nlb':            { fill: '#F5E9FE', stroke: '#9333EA', icon: '⚖' },
  'cloud-nat':          { fill: '#F0FDF4', stroke: '#16A34A', icon: '⇶' },
  'nat-gateway':        { fill: '#FFF7ED', stroke: '#FF9900', icon: '⇶' },
  'vpc-endpoint':       { fill: '#EFF6FF', stroke: '#2563EB', icon: '⬡' },
  'interface-endpoint': { fill: '#EFF6FF', stroke: '#2563EB', icon: '⬡' },
  imperva:              { fill: '#FEF2F2', stroke: '#DC2626', icon: '🛡' },
  // ── Platform ──────────────────────────────────────────────────────────────
  jenkins:             { fill: '#FFF7ED', stroke: '#F0D6B0', icon: '⚙' },
  'artifact-registry': { fill: '#EFF6FF', stroke: '#4285F4', icon: '🗂' },
  // ── Message Brokers ───────────────────────────────────────────────────────
  kafka:  { fill: '#FEF3C7', stroke: '#F4AC32', icon: '⇶' },
  pubsub: { fill: '#F3F4F6', stroke: '#02111B', icon: '⇶' },
  sns:    { fill: '#F3F4F6', stroke: '#02111B', icon: '⇶' },
  sqs:    { fill: '#F3F4F6', stroke: '#02111B', icon: '⇶' },
  // ── Storage ───────────────────────────────────────────────────────────────
  'gcs-bucket': { fill: '#FDE8F8', stroke: '#C084A8', icon: '🗂' },
  's3-bucket':  { fill: '#EDE0DD', stroke: '#764134', icon: '🗂' },
  nfs:          { fill: '#EAE5EE', stroke: '#372248', icon: '🗂' },
  netapp:       { fill: '#EAE5EE', stroke: '#372248', icon: '🗂' },
  'smb-share':  { fill: '#EAE5EE', stroke: '#372248', icon: '🗂' },
  fsx:          { fill: '#EAE5EE', stroke: '#372248', icon: '🗂' },
};

const PROJECT_COLORS: Record<ProjectType, { fill: string; stroke: string }> = {
  vpc:          { fill: '#FEF9C3', stroke: '#CA8A04' },
  subnet:       { fill: '#F0FDF4', stroke: '#16A34A' },
  namespace:    { fill: '#EFF6FF', stroke: '#2563EB' },
  region:       { fill: '#FDF4FF', stroke: '#9333EA' },
  zone:         { fill: '#FFF7ED', stroke: '#EA580C' },
  generic:      { fill: '#F9FAFB', stroke: '#9CA3AF' },
  // ── Provider-specific ────────────────────────────────────────────────────
  'gcp-project': { fill: '#FEF9C3', stroke: '#02111B' },
  'gke-space':   { fill: '#EFF6FF', stroke: '#02111B' },
  'aws-account': { fill: '#FFF7ED', stroke: '#02111B' },
};

const CLOUD_COLORS: Record<CloudProvider, { fill: string; stroke: string }> = {
  gcp:          { fill: '#FEF9C3', stroke: '#4285F4' },
  aws:          { fill: '#FFF7ED', stroke: '#FF9900' },
  azure:        { fill: '#EFF6FF', stroke: '#2563EB' },
  'on-premise': { fill: '#F0FDF4', stroke: '#16A34A' },
  generic:      { fill: '#F9FAFB', stroke: '#9CA3AF' },
};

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

function resolveConnectionColor(conn: LayoutConnection): string {
  if (conn.protocol && PROTOCOL_COLORS[conn.protocol]) return PROTOCOL_COLORS[conn.protocol];
  if (conn.type    && CONNECTION_TYPE_COLORS[conn.type]) return CONNECTION_TYPE_COLORS[conn.type];
  const meta = conn.meta ?? {};
  if (typeof meta.color === 'string') return meta.color;
  return '#6B7280';
}

// ─── SVG primitives ───────────────────────────────────────────────────────────

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCloud(cloud: LayoutCloud): string {
  const colors = CLOUD_COLORS[cloud.provider] ?? CLOUD_COLORS.generic;
  const r = 8;

  return `
  <g class="cloud" data-id="${escapeXml(cloud.id)}">
    <rect
      x="${cloud.x}" y="${cloud.y}"
      width="${cloud.width}" height="${cloud.height}"
      rx="${r}" ry="${r}"
      fill="${colors.fill}" stroke="${colors.stroke}"
      stroke-width="1.5" stroke-dasharray="6 3"
    />
    <text
      x="${cloud.x + 10}" y="${cloud.y + 16}"
      font-family="monospace" font-size="11" font-weight="600"
      fill="${colors.stroke}" opacity="0.85"
    >${escapeXml(cloud.label)}</text>
  </g>`.trim();
}

function renderProject(project: LayoutProject): string {
  const colors = PROJECT_COLORS[project.type] ?? PROJECT_COLORS.generic;
  const r = 8;

  return `
  <g class="project" data-id="${escapeXml(project.id)}">
    <rect
      x="${project.x}" y="${project.y}"
      width="${project.width}" height="${project.height}"
      rx="${r}" ry="${r}"
      fill="${colors.fill}" stroke="${colors.stroke}"
      stroke-width="1.5" stroke-dasharray="6 3"
    />
    <text
      x="${project.x + 10}" y="${project.y + 16}"
      font-family="monospace" font-size="11" font-weight="600"
      fill="${colors.stroke}" opacity="0.85"
    >${escapeXml(project.label)}</text>
  </g>`.trim();
}

function renderResource(resource: LayoutResource): string {
  const colors = RESOURCE_COLORS[resource.type] ?? RESOURCE_COLORS.generic;
  const r = 6;
  const cx = resource.x + resource.width / 2;
  const cy = resource.y + resource.height / 2;
  const labelY = cy + 5;

  return `
  <g class="resource" data-id="${escapeXml(resource.id)}">
    <rect
      x="${resource.x}" y="${resource.y}"
      width="${resource.width}" height="${resource.height}"
      rx="${r}" ry="${r}"
      fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="1.5"
      filter="url(#shadow)"
    />
    <text
      x="${cx}" y="${labelY}"
      text-anchor="middle" dominant-baseline="middle"
      font-family="sans-serif" font-size="12" font-weight="500"
      fill="#1F2937"
    >${escapeXml(resource.label)}</text>
  </g>`.trim();
}

function pointsToPolyline(points: { x: number; y: number }[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function renderConnection(conn: LayoutConnection): string {
  if (conn.points.length < 2) return '';

  const pts = pointsToPolyline(conn.points);
  const color = resolveConnectionColor(conn);
  const isOutOfScope = conn.type === 'out-of-scope';
  const strokeDasharray = isOutOfScope ? ' stroke-dasharray="8 4"' : '';

  const parts: string[] = [];

  parts.push(`
  <polyline
    points="${pts}"
    fill="none" stroke="${color}" stroke-width="1.5"${strokeDasharray}
    marker-end="url(#arrowhead)"
    class="connection"
    data-id="${escapeXml(conn.id)}"
  />`);

  if (conn.label) {
    const mid = conn.points[Math.floor(conn.points.length / 2)];
    parts.push(`
  <text
    x="${mid.x + 4}" y="${mid.y - 5}"
    font-family="sans-serif" font-size="10" fill="${color}"
  >${escapeXml(conn.label)}</text>`);
  }

  return parts.join('');
}

// ─── Defs (reusable SVG elements) ────────────────────────────────────────────

function renderDefs(): string {
  return `
  <defs>
    <marker id="arrowhead" markerWidth="8" markerHeight="6"
            refX="8" refY="3" orient="auto" fill="#6B7280">
      <polygon points="0 0, 8 3, 0 6" />
    </marker>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="1" stdDeviation="2" flood-color="#00000018" />
    </filter>
  </defs>`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface RenderOptions {
  padding?: number;
  background?: string;
}

export function renderSvg(layout: LayoutResult, opts: RenderOptions = {}): string {
  const padding = opts.padding ?? 20;
  const background = opts.background ?? '#FFFFFF';

  const vw = layout.width + padding * 2;
  const vh = layout.height + padding * 2;

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}">`,
  );
  parts.push(renderDefs());

  parts.push(`<rect width="${vw}" height="${vh}" fill="${background}" />`);
  parts.push(`<g transform="translate(${padding}, ${padding})">`);

  // Render in z-order: clouds → projects (depth-sorted) → connections → resources (top)
  const projectDepth = new Map<string, number>();
  function getProjectDepth(p: LayoutProject): number {
    if (projectDepth.has(p.id)) return projectDepth.get(p.id)!;
    const parentProject = layout.projects.find((pp) => pp.id === p.parent);
    const d = parentProject ? 1 + getProjectDepth(parentProject) : 1;
    projectDepth.set(p.id, d);
    return d;
  }
  const sortedProjects = [...layout.projects].sort(
    (a, b) => getProjectDepth(a) - getProjectDepth(b),
  );

  for (const cloud of layout.clouds) {
    parts.push(renderCloud(cloud));
  }
  for (const project of sortedProjects) {
    parts.push(renderProject(project));
  }
  for (const conn of layout.connections) {
    parts.push(renderConnection(conn));
  }
  for (const resource of layout.resources) {
    parts.push(renderResource(resource));
  }

  parts.push('</g>');
  parts.push('</svg>');

  return parts.join('\n');
}
