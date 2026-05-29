/**
 * Generates diagrams for every combination of ELK layout algorithm,
 * node-placement strategy, layering strategy, and edge routing.
 *
 * Outputs PNGs to examples/combinations/ and writes an HTML report.
 *
 * Usage:  tsx scripts/test-combinations.ts [diagram.json]
 */

import * as fs from 'fs';
import * as path from 'path';
import { DiagramInputSchema } from '../src/schema/index.js';
import { computeLayout } from '../src/layout/index.js';
import { renderSvg } from '../src/renderer/index.js';
import { svgToPng } from '../src/exporter/index.js';

// ─── Combination axes ─────────────────────────────────────────────────────────

const ALGORITHMS = ['layered'] as const;

// Only meaningful for `layered`
const NODE_PLACEMENTS = [
  'BRANDES_KOEPF',
  'NETWORK_SIMPLEX',
  'LINEAR_SEGMENTS',
  'SIMPLE',
] as const;

// Only meaningful for `layered`
const LAYERING_STRATEGIES = [
  'LONGEST_PATH',
  'COFFMAN_GRAHAM',
] as const;

const EDGE_ROUTINGS = ['ORTHOGONAL'] as const;

// ─── Types ────────────────────────────────────────────────────────────────────

interface Combination {
  algorithm: string;
  nodePlacement: string | null;
  layering: string | null;
  routing: string;
  key: string;
  overrides: Record<string, string>;
}

interface Result {
  combo: Combination;
  status: 'ok' | 'error';
  dimensions?: string;
  error?: string;
  file?: string;
  durationMs: number;
}

// ─── Build combinations ───────────────────────────────────────────────────────

function buildCombinations(): Combination[] {
  const combos: Combination[] = [];

  for (const algo of ALGORITHMS) {
    for (const routing of EDGE_ROUTINGS) {
      if (algo === 'layered') {
        for (const placement of NODE_PLACEMENTS) {
          for (const layering of LAYERING_STRATEGIES) {
            const key = `${algo}__${placement}__${layering}__${routing}`;
            combos.push({
              algorithm: algo,
              nodePlacement: placement,
              layering,
              routing,
              key,
              overrides: {
                'elk.algorithm': algo,
                'elk.edgeRouting': routing,
                'elk.layered.nodePlacement.strategy': placement,
                'elk.layered.layering.strategy': layering,
              },
            });
          }
        }
      } else {
        const key = `${algo}__${routing}`;
        combos.push({
          algorithm: algo,
          nodePlacement: null,
          layering: null,
          routing,
          key,
          overrides: {
            'elk.algorithm': algo,
            'elk.edgeRouting': routing,
          },
        });
      }
    }
  }

  return combos;
}

// ─── HTML report ─────────────────────────────────────────────────────────────

function renderHtml(results: Result[]): string {
  const ok = results.filter((r) => r.status === 'ok');
  const errors = results.filter((r) => r.status === 'error');

  const cards = results
    .map((r) => {
      const { combo: c } = r;
      const label = [
        `<strong>${c.algorithm}</strong>`,
        c.nodePlacement ? `placement: ${c.nodePlacement}` : null,
        c.layering ? `layering: ${c.layering}` : null,
        `routing: ${c.routing}`,
      ]
        .filter(Boolean)
        .join('<br>');

      if (r.status === 'error') {
        return `
        <div class="card error">
          <div class="meta">${label}<br><span class="dim">${r.durationMs}ms</span></div>
          <div class="err">⚠️ ${r.error}</div>
        </div>`;
      }

      return `
      <div class="card">
        <img src="${path.basename(r.file!)}" loading="lazy" alt="${c.key}">
        <div class="meta">${label}<br><span class="dim">${r.dimensions} · ${r.durationMs}ms</span></div>
      </div>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>ELK Combination Report</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f0f0f; color: #e0e0e0; margin: 0; padding: 24px; }
    h1 { margin: 0 0 4px; }
    .summary { color: #aaa; margin-bottom: 24px; font-size: 14px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 16px; }
    .card { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 8px; overflow: hidden; }
    .card img { width: 100%; display: block; background: #fff; }
    .card.error { border-color: #5a2020; }
    .meta { padding: 10px 12px; font-size: 12px; line-height: 1.6; }
    .dim { color: #666; }
    .err { padding: 12px; color: #f87171; font-size: 12px; }
    .filters { margin-bottom: 16px; display: flex; gap: 8px; flex-wrap: wrap; }
    button { background: #2a2a2a; border: 1px solid #444; color: #e0e0e0; padding: 4px 12px;
             border-radius: 4px; cursor: pointer; font-size: 12px; }
    button.active { background: #3b82f6; border-color: #3b82f6; }
  </style>
</head>
<body>
  <h1>ELK Combination Report</h1>
  <p class="summary">${ok.length} succeeded · ${errors.length} failed · ${results.length} total</p>
  <div class="filters" id="filters"></div>
  <div class="grid" id="grid">${cards}</div>
  <script>
    const cards = [...document.querySelectorAll('.card')];
    const algos = [...new Set(cards.map(c => c.querySelector('.meta strong')?.textContent))];
    const filters = document.getElementById('filters');
    let active = 'all';
    function render() {
      cards.forEach(c => {
        const algo = c.querySelector('.meta strong')?.textContent;
        c.style.display = (active === 'all' || algo === active) ? '' : 'none';
      });
      [...filters.querySelectorAll('button')].forEach(b => {
        b.classList.toggle('active', b.dataset.v === active);
      });
    }
    ['all', ...algos].forEach(v => {
      const b = document.createElement('button');
      b.textContent = v; b.dataset.v = v;
      b.onclick = () => { active = v; render(); };
      filters.appendChild(b);
    });
    render();
  </script>
</body>
</html>`;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const inputArg = process.argv[2] ?? 'examples/genai-platform.json';
  const inputPath = path.resolve(inputArg);
  const outDir = path.resolve(path.dirname(inputPath), 'combinations');

  fs.mkdirSync(outDir, { recursive: true });

  const raw = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
  const baseInput = DiagramInputSchema.parse(raw);

  const combos = buildCombinations();
  console.log(`\nTesting ${combos.length} combinations → ${outDir}\n`);

  const results: Result[] = [];
  let done = 0;

  for (const combo of combos) {
    const t0 = Date.now();
    const input = { ...baseInput, layoutOverrides: combo.overrides };

    try {
      const layout = await computeLayout(input);
      const svg = renderSvg(layout);
      const png = await svgToPng(svg);
      const file = path.join(outDir, `${combo.key}.png`);
      fs.writeFileSync(file, png);

      results.push({
        combo,
        status: 'ok',
        dimensions: `${Math.round(layout.width)}×${Math.round(layout.height)}`,
        file,
        durationMs: Date.now() - t0,
      });
    } catch (err: any) {
      results.push({
        combo,
        status: 'error',
        error: String(err?.message ?? err),
        durationMs: Date.now() - t0,
      });
    }

    done++;
    const pct = Math.round((done / combos.length) * 100);
    process.stdout.write(`\r  [${pct.toString().padStart(3)}%] ${done}/${combos.length}  ${combo.key.padEnd(70)}`);
  }

  console.log('\n');

  const ok = results.filter((r) => r.status === 'ok').length;
  const fail = results.filter((r) => r.status === 'error').length;
  console.log(`✅ ${ok} succeeded  ❌ ${fail} failed`);

  if (fail > 0) {
    console.log('\nFailed combinations:');
    results
      .filter((r) => r.status === 'error')
      .forEach((r) => console.log(`  ${r.combo.key}: ${r.error}`));
  }

  const htmlPath = path.join(outDir, 'index.html');
  fs.writeFileSync(htmlPath, renderHtml(results));
  console.log(`\n📊 Report → ${htmlPath}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
