import { z } from 'zod';

// ─── Cloud ───────────────────────────────────────────────────────────────────

export const CloudProviderSchema = z.enum([
  'gcp',
  'aws',
  'azure',
  'on-premise',
  'generic',
]);
export type CloudProvider = z.infer<typeof CloudProviderSchema>;

export const CloudSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  provider: CloudProviderSchema.default('generic'),
  /** Minimum width in px */
  minWidth: z.number().positive().optional(),
  /** Minimum height in px */
  minHeight: z.number().positive().optional(),
  /** Arbitrary ELK layout options applied directly to this compound node */
  layoutOptions: z.record(z.string(), z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type DiagramCloud = z.infer<typeof CloudSchema>;

// ─── Project ─────────────────────────────────────────────────────────────────

export const ProjectTypeSchema = z.enum([
  'vpc',
  'subnet',
  'namespace',
  'region',
  'zone',
  'generic',
  // ── Provider-specific project types ──────────────────────────
  'gcp-project',
  'gke-space',
  'aws-account',
]);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const ProjectSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: ProjectTypeSchema.default('generic'),
  /** Parent cloud id — places this project inside a cloud */
  cloud: z.string().optional(),
  /** Parent project id — enables nested projects */
  parent: z.string().optional(),
  /** Minimum width in px — translated to ELK nodeSize.minimum */
  minWidth: z.number().positive().optional(),
  /** Minimum height in px — translated to ELK nodeSize.minimum */
  minHeight: z.number().positive().optional(),
  /** Arbitrary ELK layout options applied directly to this compound node */
  layoutOptions: z.record(z.string(), z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type DiagramProject = z.infer<typeof ProjectSchema>;

// ─── Resource ────────────────────────────────────────────────────────────────

export const ResourceTypeSchema = z.enum([
  // ── Legacy generic types (kept for backward compatibility) ──
  'service',
  'database',
  'queue',
  'gateway',
  'loadbalancer',
  'storage',
  'function',
  'generic',
  // ── Compute ──────────────────────────────────────────────────
  'server',
  'container',
  // ── Serverless ───────────────────────────────────────────────
  'lambda',
  'cloud-function',
  'dataflow',
  'glue-job',
  // ── Relational Databases ─────────────────────────────────────
  'postgres',
  'mssql',
  'mysql',
  'oracle',
  // ── NoSQL / Analytical Databases ─────────────────────────────
  'bigquery',
  'redis',
  'elastic',
  'mongodb',
  'documentdb',
  'firestore',
  // ── API ──────────────────────────────────────────────────────
  'google-api',
  // ── Managed Services ─────────────────────────────────────────
  'aws-managed-service',
  'gcp-managed-service',
  // ── Network ──────────────────────────────────────────────────
  'ext-alb',
  'int-alb',
  'ext-nlb',
  'int-nlb',
  'cloud-nat',
  'nat-gateway',
  'vpc-endpoint',
  'interface-endpoint',
  'imperva',
  // ── Platform ─────────────────────────────────────────────────
  'jenkins',
  'artifact-registry',
  // ── Message Brokers ──────────────────────────────────────────
  'kafka',
  'pubsub',
  'sns',
  'sqs',
  // ── Storage ──────────────────────────────────────────────────
  'gcs-bucket',
  's3-bucket',
  'nfs',
  'netapp',
  'smb-share',
  'fsx',
]);
export type ResourceType = z.infer<typeof ResourceTypeSchema>;

export const ResourceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: ResourceTypeSchema.default('generic'),
  /** Parent project id — places this resource inside a project */
  project: z.string().optional(),
  /** Override resource dimensions */
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  /** Arbitrary metadata for the renderer (icons, colors, etc.) */
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type DiagramResource = z.infer<typeof ResourceSchema>;

// ─── Connection ──────────────────────────────────────────────────────────────

export const ConnectionSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  label: z.string().optional(),
  /** Which side of the source resource the connection leaves from */
  sourcePort: z.enum(['north', 'south', 'east', 'west']).optional(),
  /** Which side of the target resource the connection arrives at */
  targetPort: z.enum(['north', 'south', 'east', 'west']).optional(),
  /** Semantic type of the connection — drives default edge styling */
  type: z.enum(['protocol', 'permission', 'dataflow', 'workflow', 'out-of-scope']).optional(),
  /** Network protocol — further refines color when type is 'protocol' */
  protocol: z.enum(['https', 'smtp', 'smb', 'nfs', 'ssh', 'rdp', 'custom-tcp', 'custom-udp']).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type DiagramConnection = z.infer<typeof ConnectionSchema>;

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
  clouds: z.array(CloudSchema).default([]),
  projects: z.array(ProjectSchema).default([]),
  resources: z.array(ResourceSchema).min(1),
  connections: z.array(ConnectionSchema).default([]),
});
export type DiagramInput = z.infer<typeof DiagramInputSchema>;

// ─── Layout Result (output of ELK adapter) ───────────────────────────────────

export interface Point {
  x: number;
  y: number;
}

export interface LayoutResource {
  id: string;
  label: string;
  type: ResourceType;
  x: number;
  y: number;
  width: number;
  height: number;
  meta?: Record<string, unknown>;
}

export interface LayoutConnection {
  id: string;
  source: string;
  target: string;
  label?: string;
  type?: string;
  protocol?: string;
  /** Ordered list of bend points defining the orthogonal path */
  points: Point[];
  meta?: Record<string, unknown>;
}

export interface LayoutProject {
  id: string;
  label: string;
  type: ProjectType;
  x: number;
  y: number;
  width: number;
  height: number;
  parent?: string;
  meta?: Record<string, unknown>;
}

export interface LayoutCloud {
  id: string;
  label: string;
  provider: CloudProvider;
  x: number;
  y: number;
  width: number;
  height: number;
  meta?: Record<string, unknown>;
}

export interface LayoutResult {
  width: number;
  height: number;
  resources: LayoutResource[];
  connections: LayoutConnection[];
  projects: LayoutProject[];
  clouds: LayoutCloud[];
}
