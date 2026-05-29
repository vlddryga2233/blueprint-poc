import type { LayoutResult, LayoutNode, LayoutEdge, LayoutGroup, NodeType, GroupType } from '../schema/index.js';

// ─── Color palettes ───────────────────────────────────────────────────────────

const NODE_COLORS: Record<NodeType, { fill: string; stroke: string; icon: string }> = {
  service:      { fill: '#DBEAFE', stroke: '#3B82F6', icon: '⬡' },
  database:     { fill: '#D1FAE5', stroke: '#10B981', icon: '🗄' },
  queue:        { fill: '#FEF3C7', stroke: '#F59E0B', icon: '⇶' },
  gateway:      { fill: '#EDE9FE', stroke: '#8B5CF6', icon: '⬡' },
  loadbalancer: { fill: '#FCE7F3', stroke: '#EC4899', icon: '⚖' },
  storage:      { fill: '#E0F2FE', stroke: '#0EA5E9', icon: '🗂' },
  function:     { fill: '#FFF7ED', stroke: '#F97316', icon: 'λ' },
  generic:      { fill: '#F3F4F6', stroke: '#6B7280', icon: '□' },
};

const GROUP_COLORS: Record<GroupType, { fill: string; stroke: string }> = {
  vpc:       { fill: '#FEF9C3', stroke: '#CA8A04' },
  subnet:    { fill: '#F0FDF4', stroke: '#16A34A' },
  namespace: { fill: '#EFF6FF', stroke: '#2563EB' },
  region:    { fill: '#FDF4FF', stroke: '#9333EA' },
  zone:      { fill: '#FFF7ED', stroke: '#EA580C' },
  generic:   { fill: '#F9FAFB', stroke: '#9CA3AF' },
};

// ─── SVG primitives ───────────────────────────────────────────────────────────

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderGroup(group: LayoutGroup): string {
  const colors = GROUP_COLORS[group.type] ?? GROUP_COLORS.generic;
  const r = 8; // corner radius

  return `
  <g class="group" data-id="${escapeXml(group.id)}">
    <rect
      x="${group.x}" y="${group.y}"
      width="${group.width}" height="${group.height}"
      rx="${r}" ry="${r}"
      fill="${colors.fill}" stroke="${colors.stroke}"
      stroke-width="1.5" stroke-dasharray="6 3"
    />
    <text
      x="${group.x + 10}" y="${group.y + 16}"
      font-family="monospace" font-size="11" font-weight="600"
      fill="${colors.stroke}" opacity="0.85"
    >${escapeXml(group.label)}</text>
  </g>`.trim();
}

function renderNode(node: LayoutNode): string {
  const colors = NODE_COLORS[node.type] ?? NODE_COLORS.generic;
  const r = 6;
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  const labelY = cy + 5;

  return `
  <g class="node" data-id="${escapeXml(node.id)}">
    <rect
      x="${node.x}" y="${node.y}"
      width="${node.width}" height="${node.height}"
      rx="${r}" ry="${r}"
      fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="1.5"
      filter="url(#shadow)"
    />
    <text
      x="${cx}" y="${labelY}"
      text-anchor="middle" dominant-baseline="middle"
      font-family="sans-serif" font-size="12" font-weight="500"
      fill="#1F2937"
    >${escapeXml(node.label)}</text>
  </g>`.trim();
}

function pointsToPolyline(points: { x: number; y: number }[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function renderEdge(edge: LayoutEdge): string {
  if (edge.points.length < 2) return '';

  const pts = pointsToPolyline(edge.points);
  const last = edge.points[edge.points.length - 1];
  const prev = edge.points[edge.points.length - 2];

  // Compute arrowhead angle from last segment
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  const parts: string[] = [];

  // Edge line
  parts.push(`
  <polyline
    points="${pts}"
    fill="none" stroke="#6B7280" stroke-width="1.5"
    marker-end="url(#arrowhead)"
    class="edge"
    data-id="${escapeXml(edge.id)}"
  />`);

  // Edge label (midpoint)
  if (edge.label) {
    const mid = edge.points[Math.floor(edge.points.length / 2)];
    parts.push(`
  <text
    x="${mid.x + 4}" y="${mid.y - 5}"
    font-family="sans-serif" font-size="10" fill="#6B7280"
  >${escapeXml(edge.label)}</text>`);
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

  // Background
  parts.push(`<rect width="${vw}" height="${vh}" fill="${background}" />`);

  // Offset group to apply padding
  parts.push(`<g transform="translate(${padding}, ${padding})">`);

  // Render in z-order: groups depth-first (parents before children) → edges → nodes (top)
  const groupDepth = new Map<string, number>();
  function getDepth(g: LayoutGroup): number {
    if (groupDepth.has(g.id)) return groupDepth.get(g.id)!;
    const d = g.parent
      ? 1 + getDepth(layout.groups.find((p) => p.id === g.parent)!)
      : 0;
    groupDepth.set(g.id, d);
    return d;
  }
  const sortedGroups = [...layout.groups].sort((a, b) => getDepth(a) - getDepth(b));

  for (const group of sortedGroups) {
    parts.push(renderGroup(group));
  }
  for (const edge of layout.edges) {
    parts.push(renderEdge(edge));
  }
  for (const node of layout.nodes) {
    parts.push(renderNode(node));
  }

  parts.push('</g>');
  parts.push('</svg>');

  return parts.join('\n');
}
