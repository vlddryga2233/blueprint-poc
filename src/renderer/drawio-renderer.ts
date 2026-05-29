import type { LayoutResult, LayoutNode, LayoutEdge, LayoutGroup, NodeType, GroupType } from '../schema/index.js';

// ─── Style maps ───────────────────────────────────────────────────────────────

const NODE_SHAPE: Record<NodeType, string> = {
  service:      'rounded=1;arcSize=10;',
  database:     'shape=cylinder3;direction=south;',
  queue:        'shape=mxgraph.flowchart.queue;',
  gateway:      'rhombus;',
  loadbalancer: 'triangle;direction=south;',
  storage:      'shape=mxgraph.flowchart.direct_data;',
  function:     'rounded=1;arcSize=50;',
  generic:      'rounded=1;arcSize=10;',
};

const NODE_COLORS: Record<NodeType, { fill: string; stroke: string }> = {
  service:      { fill: '#DBEAFE', stroke: '#3B82F6' },
  database:     { fill: '#D1FAE5', stroke: '#10B981' },
  queue:        { fill: '#FEF3C7', stroke: '#F59E0B' },
  gateway:      { fill: '#EDE9FE', stroke: '#8B5CF6' },
  loadbalancer: { fill: '#FCE7F3', stroke: '#EC4899' },
  storage:      { fill: '#E0F2FE', stroke: '#0EA5E9' },
  function:     { fill: '#FFF7ED', stroke: '#F97316' },
  generic:      { fill: '#F3F4F6', stroke: '#6B7280' },
};

const GROUP_COLORS: Record<GroupType, { fill: string; stroke: string; dashed: boolean }> = {
  vpc:       { fill: '#FEF9C3', stroke: '#CA8A04', dashed: true  },
  subnet:    { fill: '#F0FDF4', stroke: '#16A34A', dashed: true  },
  namespace: { fill: '#EFF6FF', stroke: '#2563EB', dashed: false },
  region:    { fill: '#FDF4FF', stroke: '#9333EA', dashed: true  },
  zone:      { fill: '#FFF7ED', stroke: '#EA580C', dashed: true  },
  generic:   { fill: '#F9FAFB', stroke: '#9CA3AF', dashed: true  },
};

// ─── Style string builders ────────────────────────────────────────────────────

function buildNodeStyle(node: LayoutNode): string {
  const meta = (node.meta ?? {}) as Record<string, unknown>;

  // Allow full style override via meta.drawioShape (e.g. GCP stencil strings)
  if (typeof meta.drawioShape === 'string') {
    const fill   = typeof meta.fill   === 'string' ? meta.fill   : NODE_COLORS[node.type]?.fill   ?? '#F3F4F6';
    const stroke = typeof meta.stroke === 'string' ? meta.stroke : NODE_COLORS[node.type]?.stroke ?? '#6B7280';
    return `${meta.drawioShape}fillColor=${fill};strokeColor=${stroke};fontColor=#1F2937;fontSize=12;fontFamily=Helvetica;whiteSpace=wrap;`;
  }

  const shape  = NODE_SHAPE[node.type]  ?? NODE_SHAPE.generic;
  const colors = NODE_COLORS[node.type] ?? NODE_COLORS.generic;
  const fill   = typeof meta.fill   === 'string' ? meta.fill   : colors.fill;
  const stroke = typeof meta.stroke === 'string' ? meta.stroke : colors.stroke;

  return `${shape}fillColor=${fill};strokeColor=${stroke};fontColor=#1F2937;fontSize=12;fontFamily=Helvetica;whiteSpace=wrap;`;
}

function buildGroupStyle(group: LayoutGroup): string {
  const colors  = GROUP_COLORS[group.type] ?? GROUP_COLORS.generic;
  const meta    = (group.meta ?? {}) as Record<string, unknown>;
  const fill    = typeof meta.fill   === 'string' ? meta.fill   : colors.fill;
  const stroke  = typeof meta.stroke === 'string' ? meta.stroke : colors.stroke;
  const dashed  = colors.dashed ? 'dashed=1;dashPattern=8 3;' : 'dashed=0;';

  return [
    'rounded=1;arcSize=3;',
    `fillColor=${fill};strokeColor=${stroke};`,
    dashed,
    'verticalAlign=top;align=left;spacingLeft=8;',
    'fontSize=11;fontStyle=1;fontFamily=Helvetica;',
    'swimlaneLine=0;container=1;collapsible=0;',
  ].join('');
}

const EDGE_STYLE =
  'edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;';

const BACKWARD_EDGE_STYLE =
  'edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;' +
  'dashed=1;dashPattern=6 3;strokeColor=#9CA3AF;strokeWidth=1.5;';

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

function renderGroupCell(group: LayoutGroup, relX: number, relY: number): string {
  const parent = group.parent ?? '1';
  const style  = buildGroupStyle(group);
  return (
    `  <mxCell${attr('id', group.id)}${attr('value', group.label)}` +
    ` style="${esc(style)}" vertex="1"${attr('parent', parent)}>\n` +
    `    <mxGeometry${attr('x', relX)}${attr('y', relY)}` +
    `${attr('width', group.width)}${attr('height', group.height)} as="geometry" />\n` +
    `  </mxCell>`
  );
}

function renderNodeCell(node: LayoutNode, relX: number, relY: number, parentId: string): string {
  const style = buildNodeStyle(node);
  return (
    `  <mxCell${attr('id', node.id)}${attr('value', node.label)}` +
    ` style="${esc(style)}" vertex="1"${attr('parent', parentId)}>\n` +
    `    <mxGeometry${attr('x', relX)}${attr('y', relY)}` +
    `${attr('width', node.width)}${attr('height', node.height)} as="geometry" />\n` +
    `  </mxCell>`
  );
}

interface EdgeRenderContext {
  /** Absolute center Y of each node — used to detect backward edges */
  nodeCenterY: Map<string, number>;
  /** Right-side routing channel X, incremented per backward edge to avoid overlap */
  rightChannelX: () => number;
}

function renderEdgeCell(edge: LayoutEdge, ctx: EdgeRenderContext): string {
  const meta  = (edge.meta ?? {}) as Record<string, unknown>;
  const label = edge.label ?? '';

  const srcCY = ctx.nodeCenterY.get(edge.source);
  const tgtCY = ctx.nodeCenterY.get(edge.target);
  const isBackward = srcCY !== undefined && tgtCY !== undefined && srcCY > tgtCY;

  let style: string;
  let waypoints: { x: number; y: number }[];

  if (isBackward) {
    // Discard ELK's left-side waypoints; route via a dedicated right-margin channel
    const channelX = ctx.rightChannelX();
    style = BACKWARD_EDGE_STYLE;
    waypoints = [
      { x: channelX, y: Math.round(srcCY) },
      { x: channelX, y: Math.round(tgtCY) },
    ];
  } else {
    const color = typeof meta.color === 'string' ? meta.color : '#6B7280';
    const width = typeof meta.width === 'number' ? meta.width : 1.5;
    const dash  = typeof meta.dash  === 'string' ? `dashed=1;dashPattern=${meta.dash};` : '';
    style = `${EDGE_STYLE}strokeColor=${color};strokeWidth=${width};${dash}`;
    waypoints = edge.points.slice(1, -1);
  }

  const pointsXml = waypoints.length > 0
    ? `\n      <Array as="points">\n` +
      waypoints.map((p) => `        <mxPoint${attr('x', Math.round(p.x))}${attr('y', Math.round(p.y))} />`).join('\n') +
      `\n      </Array>`
    : '';

  return (
    `  <mxCell${attr('id', edge.id)}${attr('value', label)}` +
    ` style="${esc(style)}" edge="1"` +
    `${attr('source', edge.source)}${attr('target', edge.target)} parent="1">\n` +
    `    <mxGeometry relative="1" as="geometry">${pointsXml}\n    </mxGeometry>\n` +
    `  </mxCell>`
  );
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function renderDrawio(layout: LayoutResult, title = 'Diagram'): string {
  // Build absolute position map for all groups (for relativization)
  const absPos = new Map<string, { x: number; y: number }>();
  for (const g of layout.groups) absPos.set(g.id, { x: g.x, y: g.y });

  // Relativize coords: subtract direct parent's absolute position
  function relative(absX: number, absY: number, parentId: string | undefined): { x: number; y: number } {
    if (!parentId) return { x: absX, y: absY };
    const p = absPos.get(parentId);
    if (!p) return { x: absX, y: absY };
    return { x: absX - p.x, y: absY - p.y };
  }

  // Sort groups depth-first so parents are declared before children
  const groupDepth = new Map<string, number>();
  function getDepth(g: LayoutGroup): number {
    if (groupDepth.has(g.id)) return groupDepth.get(g.id)!;
    const d = g.parent ? 1 + getDepth(layout.groups.find((p) => p.id === g.parent)!) : 0;
    groupDepth.set(g.id, d);
    return d;
  }
  const sortedGroups = [...layout.groups].sort((a, b) => getDepth(a) - getDepth(b));

  // Build a node→parentGroupId map
  // (we re-derive from absolute positions: node belongs to the group whose bounds contain it most tightly)
  // Simpler: use the LayoutGroup absPos to find which group each node is directly inside.
  // The ELK adapter already stores parent on groups; for nodes we need to find the smallest containing group.
  // Approach: for each node, find the group with smallest area that contains the node's center.
  function findNodeParent(node: LayoutNode): string {
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;
    let best: LayoutGroup | null = null;
    let bestArea = Infinity;
    for (const g of layout.groups) {
      if (cx >= g.x && cx <= g.x + g.width && cy >= g.y && cy <= g.y + g.height) {
        const area = g.width * g.height;
        if (area < bestArea) { best = g; bestArea = area; }
      }
    }
    return best?.id ?? '1';
  }

  const cells: string[] = [];

  // Groups
  for (const g of sortedGroups) {
    const rel = relative(g.x, g.y, g.parent);
    cells.push(renderGroupCell(g, Math.round(rel.x), Math.round(rel.y)));
  }

  // Nodes
  for (const n of layout.nodes) {
    const parentId = findNodeParent(n);
    const parentAbs = parentId !== '1' ? absPos.get(parentId) : undefined;
    const relX = Math.round(n.x - (parentAbs?.x ?? 0));
    const relY = Math.round(n.y - (parentAbs?.y ?? 0));
    cells.push(renderNodeCell(n, relX, relY, parentId));
  }

  // Edges — build routing context first
  const nodeCenterY = new Map<string, number>();
  for (const n of layout.nodes) nodeCenterY.set(n.id, n.y + n.height / 2);

  // Allocate right-side channels for backward edges (right padding is ~60px → start at rightEdge-20)
  const rightEdge = layout.width - 20;
  let nextChannelX = rightEdge;
  const rightChannelX = (): number => {
    const x = nextChannelX;
    nextChannelX -= 18; // each backward edge gets its own lane
    return x;
  };

  const edgeCtx: EdgeRenderContext = { nodeCenterY, rightChannelX };

  for (const e of layout.edges) {
    cells.push(renderEdgeCell(e, edgeCtx));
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
