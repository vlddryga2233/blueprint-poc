import { z } from 'zod';

// ─── Node ────────────────────────────────────────────────────────────────────

export const NodeTypeSchema = z.enum([
  'service',
  'database',
  'queue',
  'gateway',
  'loadbalancer',
  'storage',
  'function',
  'generic',
]);
export type NodeType = z.infer<typeof NodeTypeSchema>;

export const NodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: NodeTypeSchema.default('generic'),
  /** Parent group id — makes this node a child of that group */
  group: z.string().optional(),
  /** Override node dimensions */
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  /** Arbitrary metadata for the renderer (icons, colors, etc.) */
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type DiagramNode = z.infer<typeof NodeSchema>;

// ─── Edge ────────────────────────────────────────────────────────────────────

export const EdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  label: z.string().optional(),
  /** Which side of the source node the edge leaves from */
  sourcePort: z.enum(['north', 'south', 'east', 'west']).optional(),
  /** Which side of the target node the edge arrives at */
  targetPort: z.enum(['north', 'south', 'east', 'west']).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type DiagramEdge = z.infer<typeof EdgeSchema>;

// ─── Group ───────────────────────────────────────────────────────────────────

export const GroupTypeSchema = z.enum([
  'vpc',
  'subnet',
  'namespace',
  'region',
  'zone',
  'generic',
]);
export type GroupType = z.infer<typeof GroupTypeSchema>;

export const GroupSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: GroupTypeSchema.default('generic'),
  /** Parent group id — enables nested groups */
  parent: z.string().optional(),
  /** Minimum width in px — translated to ELK nodeSize.minimum */
  minWidth: z.number().positive().optional(),
  /** Minimum height in px — translated to ELK nodeSize.minimum */
  minHeight: z.number().positive().optional(),
  /** Arbitrary ELK layout options applied directly to this compound node */
  layoutOptions: z.record(z.string(), z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type DiagramGroup = z.infer<typeof GroupSchema>;

// ─── Diagram Input ───────────────────────────────────────────────────────────

export const DiagramInputSchema = z.object({
  title: z.string().optional(),
  /** Hint for output canvas size. ELK may produce a larger layout. */
  width: z.number().positive().default(1200),
  height: z.number().positive().default(900),
  /**
   * Primary flow direction for the layered layout.
   * - RIGHT (default): layers are columns flowing left → right (good for pipelines)
   * - DOWN: layers are rows flowing top → bottom (good for hub-and-spoke, wider diagrams)
   */
  direction: z.enum(['RIGHT', 'DOWN', 'LEFT', 'UP']).default('RIGHT'),
  /** Arbitrary ELK layout option overrides merged on top of defaults (root graph only). */
  layoutOverrides: z.record(z.string(), z.string()).optional(),
  nodes: z.array(NodeSchema).min(1),
  edges: z.array(EdgeSchema).default([]),
  groups: z.array(GroupSchema).default([]),
});
export type DiagramInput = z.infer<typeof DiagramInputSchema>;

// ─── Layout Result (output of ELK adapter) ───────────────────────────────────

export interface Point {
  x: number;
  y: number;
}

export interface LayoutNode {
  id: string;
  label: string;
  type: NodeType;
  x: number;
  y: number;
  width: number;
  height: number;
  meta?: Record<string, unknown>;
}

export interface LayoutEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  /** Ordered list of bend points defining the orthogonal path */
  points: Point[];
  meta?: Record<string, unknown>;
}

export interface LayoutGroup {
  id: string;
  label: string;
  type: GroupType;
  x: number;
  y: number;
  width: number;
  height: number;
  parent?: string;
  meta?: Record<string, unknown>;
}

export interface LayoutResult {
  width: number;
  height: number;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  groups: LayoutGroup[];
}
