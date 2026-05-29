# blueprint-poc

Programmatic architecture diagram generator with **orthogonal edge routing** and **crossing minimization**.

## Stack

| Concern | Tool |
|---|---|
| Layout engine | [ELK.js](https://github.com/kieler/elkjs) — `layered` algo, `ORTHOGONAL` routing, `LAYER_SWEEP` crossing min |
| SVG rendering | Custom renderer (full style control) |
| PNG export | [sharp](https://sharp.pixelplumbing.com/) |
| draw.io export | Custom renderer → `.drawio` XML |
| Input validation | [Zod](https://zod.dev/) |

## Quick Start

```bash
npm install
npx tsx src/index.ts examples/ecommerce.json examples/
# → examples/output.svg
# → examples/output.png
# → examples/output.drawio
```

## Input Schema

```json
{
  "title": "My Diagram",
  "width": 1200,
  "height": 900,
  "direction": "RIGHT",
  "groups": [
    { "id": "vpc", "label": "VPC", "type": "vpc" },
    { "id": "subnet", "label": "App Subnet", "type": "subnet", "parent": "vpc" }
  ],
  "nodes": [
    { "id": "api", "label": "API Service", "type": "service", "group": "subnet" },
    { "id": "db",  "label": "Postgres",    "type": "database", "group": "subnet" }
  ],
  "edges": [
    { "id": "e1", "source": "api", "target": "db", "label": "SQL" }
  ]
}
```

### Node types
`service` · `database` · `queue` · `gateway` · `loadbalancer` · `storage` · `function` · `generic`

### Group types
`vpc` · `subnet` · `namespace` · `region` · `zone` · `generic`

### Nested groups
Groups support arbitrary nesting via the `parent` field. Useful for layered diagrams (e.g. External / Cloud / Data layers).

### Layout direction
`"direction": "RIGHT"` (default, left→right pipeline) or `"DOWN"` (top→bottom hub-and-spoke).

### Layout overrides
Arbitrary ELK options on the root graph:
```json
"layoutOverrides": {
  "org.eclipse.elk.partitioning.activate": "true"
}
```

Per-group ELK options:
```json
{ "id": "external", "layoutOptions": { "org.eclipse.elk.partitioning.partition": "0" } }
```

## draw.io Export

Every run produces `output.drawio` alongside SVG and PNG. Open it directly in [diagrams.net](https://app.diagrams.net/) or the draw.io desktop app.

The draw.io file carries:
- All ELK-computed positions and sizes (coordinates are exact, not approximated)
- Nested group hierarchy with correct parent references
- Orthogonal edge waypoints from ELK routing
- Type-based default styles (colors, shapes, dashed borders)

### Customising styles after export

The `.drawio` XML is plain text. You can edit style strings directly, or use the draw.io GUI to apply any style from its built-in libraries.

### GCP shapes in draw.io

To use draw.io's native GCP icon stencils, add `meta.drawioShape` to any node. The shape string replaces the default shape while keeping the fill/stroke colors.

```json
{ "id": "postgres", "type": "database",
  "meta": { "drawioShape": "shape=mxgraph.gcp2.cloud_sql;" } }
```

**Common GCP stencil strings:**

| Service | `meta.drawioShape` value |
|---------|--------------------------|
| GKE | `shape=mxgraph.gcp2.gke_on_prem;` |
| Cloud SQL | `shape=mxgraph.gcp2.cloud_sql;` |
| Memorystore (Redis) | `shape=mxgraph.gcp2.memorystore;` |
| BigQuery | `shape=mxgraph.gcp2.bigquery;` |
| Cloud Storage | `shape=mxgraph.gcp2.cloud_storage;` |
| Cloud IAM | `shape=mxgraph.gcp2.cloud_iam;` |
| AI Platform | `shape=mxgraph.gcp2.ai_platform;` |
| Pub/Sub | `shape=mxgraph.gcp2.pubsub;` |
| Cloud Run | `shape=mxgraph.gcp2.cloud_run;` |
| Vertex AI | `shape=mxgraph.gcp2.vertexai;` |

> **Note**: GCP stencils require the GCP shape library to be enabled in draw.io  
> (`Extras → Edit Diagram` or enable via the shape panel sidebar).

## Project Structure

```
src/
├── schema/          # Zod schemas + TypeScript types
├── layout/          # ELK adapter (JSON → layout positions)
├── renderer/        # SVG + draw.io renderers
├── exporter/        # SVG → PNG via sharp
└── index.ts         # CLI entry point
examples/
└── ecommerce.json   # 22-node e-commerce infra demo
```

## ELK Layout Options

The layout uses:
- `elk.algorithm: layered` — Sugiyama-style hierarchical layout
- `elk.edgeRouting: ORTHOGONAL` — all edges axis-aligned (no diagonals)
- `elk.layered.crossingMinimization.strategy: LAYER_SWEEP` — iterative multi-pass crossing reduction
- `elk.layered.nodePlacement.strategy: BRANDES_KOEPF` — compact node placement

## Build

```bash
npm run build   # tsc → dist/
npm run dev     # tsx (no compile step)
```
