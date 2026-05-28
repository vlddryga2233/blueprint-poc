import type { LayoutResult, LayoutNode, LayoutEdge, LayoutGroup, LayoutZone, CloudPanel } from '../schema/index.js';
import { type Theme, type ThemeName, resolveTheme } from './themes.js';

// ─── SVG primitives ───────────────────────────────────────────────────────────

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderGroup(group: LayoutGroup, theme: Theme): string {
  const colors = theme.groups[group.type] ?? theme.groups.generic;
  const textColor = colors.textColor ?? colors.stroke;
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
      font-family="${theme.headerFont}" font-size="11" font-weight="600"
      fill="${textColor}" opacity="0.85"
    >${escapeXml(group.label)}</text>
  </g>`.trim();
}

function renderNode(node: LayoutNode, theme: Theme): string {
  const colors = theme.nodes[node.type] ?? theme.nodes.generic;
  const textColor = colors.textColor ?? theme.nodeLabelColor;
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
      font-family="${theme.labelFont}" font-size="12" font-weight="500"
      fill="${textColor}"
    >${escapeXml(node.label)}</text>
  </g>`.trim();
}

function pointsToPolyline(points: { x: number; y: number }[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function renderEdge(edge: LayoutEdge, theme: Theme): string {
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
    fill="none" stroke="${theme.edgeColor}" stroke-width="1.5"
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
    font-family="${theme.labelFont}" font-size="10" fill="${theme.edgeLabelColor}"
  >${escapeXml(edge.label)}</text>`);
  }

  return parts.join('');
}

// ─── Defs (reusable SVG elements) ────────────────────────────────────────────

/**
 * Renders a full-width horizontal swim-lane band.
 * When `hasCloudPanels` is true for the cloud tier, the band renders as a plain
 * background strip (no accent bar or label) because cloud panels provide the
 * per-provider visual identity.
 */
function renderZone(zone: LayoutZone, totalWidth: number, padding: number, hasCloudPanels: boolean, theme: Theme): string {
  const colors = theme.zones[zone.id];
  const bx = 0;
  const by = zone.y + padding;
  const bw = totalWidth;
  const bh = zone.height;

  if (zone.id === 'cloud' && hasCloudPanels) {
    // Subtle background only — cloud panels render on top with their own labels
    return `
  <g class="zone" data-tier="cloud">
    <rect x="${bx}" y="${by}" width="${bw}" height="${bh}"
      fill="${colors.fill}" opacity="0.4" />
  </g>`.trim();
  }

  const labelX = 14;
  const labelY = by + 22;

  return `
  <g class="zone" data-tier="${zone.id}">
    <rect x="${bx}" y="${by}" width="${bw}" height="${bh}"
      fill="${colors.fill}" />
    <rect x="${bx}" y="${by}" width="6" height="${bh}"
      fill="${colors.stripe}" />
    <text x="${labelX}" y="${labelY}"
      font-family="${theme.headerFont}" font-size="12" font-weight="700" letter-spacing="2"
      fill="${colors.label}" opacity="0.7" text-anchor="start"
    >${escapeXml(zone.label.toUpperCase())}</text>
  </g>`.trim();
}

/**
 * Renders a cloud provider panel box (appears inside the cloud zone band).
 * Each provider (GCP, AWS) gets its own colored rectangle with a header label.
 */
function renderCloudPanel(panel: CloudPanel, padding: number, theme: Theme): string {
  const colors = theme.cloudPanels[panel.providerType] ?? { fill: '#EFF6FF', stroke: '#4285F4', label: '#1E40AF' };
  const r = 10;
  const px = panel.x + padding;
  const py = panel.y + padding;

  return `
  <g class="cloud-panel" data-provider="${escapeXml(panel.providerType)}" data-primary="${panel.isPrimary}">
    <rect x="${px}" y="${py}" width="${panel.width}" height="${panel.height}"
      rx="${r}" ry="${r}"
      fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="2"
    />
    <text x="${px + 16}" y="${py + 26}"
      font-family="${theme.headerFont}" font-size="13" font-weight="700" letter-spacing="1"
      fill="${colors.label}"
    >${escapeXml(panel.label)}</text>
  </g>`.trim();
}

function renderDefs(theme: Theme): string {
  return `
  <defs>
    <marker id="arrowhead" markerWidth="8" markerHeight="6"
            refX="8" refY="3" orient="auto" fill="${theme.edgeColor}">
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
  /** Built-in theme name or a custom Theme object. Defaults to 'light'. */
  theme?: ThemeName | Theme;
}

export function renderSvg(layout: LayoutResult, opts: RenderOptions = {}): string {
  const theme = resolveTheme(opts.theme);
  const padding = opts.padding ?? 20;
  const background = opts.background ?? theme.background;

  const vw = layout.width + padding * 2;
  const vh = layout.height + padding * 2;
  const hasCloudPanels = (layout.cloudPanels?.length ?? 0) > 0;

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}">`,
  );
  parts.push(renderDefs(theme));

  // Background
  parts.push(`<rect width="${vw}" height="${vh}" fill="${background}" />`);

  // Zone bands render outside the padding-translate so they span full width
  if (layout.zones) {
    for (const zone of layout.zones) {
      parts.push(renderZone(zone, vw, padding, hasCloudPanels, theme));
    }
  }

  // Cloud provider panels render on top of the cloud zone band, also outside
  // the padding-translate (their coordinates already include padding offset)
  if (layout.cloudPanels) {
    for (const panel of layout.cloudPanels) {
      parts.push(renderCloudPanel(panel, padding, theme));
    }
  }

  // Offset group to apply padding
  parts.push(`<g transform="translate(${padding}, ${padding})">`);

  // Render in z-order: groups (bottom) → edges → nodes (top)
  for (const group of layout.groups) {
    parts.push(renderGroup(group, theme));
  }
  for (const edge of layout.edges) {
    parts.push(renderEdge(edge, theme));
  }
  for (const node of layout.nodes) {
    parts.push(renderNode(node, theme));
  }

  parts.push('</g>');
  parts.push('</svg>');

  return parts.join('\n');
}
