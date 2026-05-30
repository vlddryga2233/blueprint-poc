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
  service:      { fill: '#DBEAFE', stroke: '#3B82F6', icon: '⬡' },
  database:     { fill: '#D1FAE5', stroke: '#10B981', icon: '🗄' },
  queue:        { fill: '#FEF3C7', stroke: '#F59E0B', icon: '⇶' },
  gateway:      { fill: '#EDE9FE', stroke: '#8B5CF6', icon: '⬡' },
  loadbalancer: { fill: '#FCE7F3', stroke: '#EC4899', icon: '⚖' },
  storage:      { fill: '#E0F2FE', stroke: '#0EA5E9', icon: '🗂' },
  function:     { fill: '#FFF7ED', stroke: '#F97316', icon: 'λ' },
  generic:      { fill: '#F3F4F6', stroke: '#6B7280', icon: '□' },
};

const PROJECT_COLORS: Record<ProjectType, { fill: string; stroke: string }> = {
  vpc:       { fill: '#FEF9C3', stroke: '#CA8A04' },
  subnet:    { fill: '#F0FDF4', stroke: '#16A34A' },
  namespace: { fill: '#EFF6FF', stroke: '#2563EB' },
  region:    { fill: '#FDF4FF', stroke: '#9333EA' },
  zone:      { fill: '#FFF7ED', stroke: '#EA580C' },
  generic:   { fill: '#F9FAFB', stroke: '#9CA3AF' },
};

const CLOUD_COLORS: Record<CloudProvider, { fill: string; stroke: string }> = {
  gcp:          { fill: '#FEF9C3', stroke: '#CA8A04' },
  aws:          { fill: '#FFF7ED', stroke: '#F97316' },
  azure:        { fill: '#EFF6FF', stroke: '#2563EB' },
  'on-premise': { fill: '#F0FDF4', stroke: '#16A34A' },
  generic:      { fill: '#F9FAFB', stroke: '#9CA3AF' },
};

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
  const last = conn.points[conn.points.length - 1];
  const prev = conn.points[conn.points.length - 2];

  // Compute arrowhead angle from last segment
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  const parts: string[] = [];

  parts.push(`
  <polyline
    points="${pts}"
    fill="none" stroke="#6B7280" stroke-width="1.5"
    marker-end="url(#arrowhead)"
    class="connection"
    data-id="${escapeXml(conn.id)}"
  />`);

  if (conn.label) {
    const mid = conn.points[Math.floor(conn.points.length / 2)];
    parts.push(`
  <text
    x="${mid.x + 4}" y="${mid.y - 5}"
    font-family="sans-serif" font-size="10" fill="#6B7280"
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
