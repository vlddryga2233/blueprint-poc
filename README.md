# blueprint-poc

Programmatic architecture diagram generator with **orthogonal edge routing** and **crossing minimization**.

## Stack

| Concern | Tool |
|---|---|
| Layout engine | [ELK.js](https://github.com/kieler/elkjs) — `layered` algo, `ORTHOGONAL` routing, `LAYER_SWEEP` crossing min |
| SVG rendering | Custom renderer (full style control) |
| PNG export | [sharp](https://sharp.pixelplumbing.com/) |
| Input validation | [Zod](https://zod.dev/) |

## Quick Start

```bash
npm install
npx tsx src/index.ts examples/ecommerce.json examples/
# → examples/output.svg
# → examples/output.png
```

## Input Schema

```json
{
  "title": "My Diagram",
  "width": 1200,
  "height": 900,
  "groups": [
    { "id": "vpc", "label": "VPC", "type": "vpc" }
  ],
  "nodes": [
    { "id": "api", "label": "API Service", "type": "service", "group": "vpc" },
    { "id": "db",  "label": "Postgres",    "type": "database", "group": "vpc" }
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

## Project Structure

```
src/
├── schema/          # Zod schemas + TypeScript types
├── layout/          # ELK adapter (JSON → layout positions)
├── renderer/        # SVG generator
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
