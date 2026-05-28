import * as fs from 'fs';
import * as path from 'path';
import { DiagramInputSchema } from './schema/index.js';
import { computeLayout } from './layout/index.js';
import { renderSvg } from './renderer/index.js';
import { svgToPng } from './exporter/index.js';
import type { DiagramInput } from './schema/index.js';
import type { ThemeName } from './renderer/index.js';

async function generate(inputPath: string, outputDir: string, theme: ThemeName = 'light'): Promise<void> {
  const raw = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
  const input: DiagramInput = DiagramInputSchema.parse(raw);

  console.log(`Laying out "${input.title ?? 'diagram'}" (${input.nodes.length} nodes, ${input.edges.length} edges) [theme: ${theme}]…`);

  const layout = await computeLayout(input);

  console.log(`Layout: ${layout.width}×${layout.height}px`);

  const svg = renderSvg(layout, { theme });
  const svgPath = path.join(outputDir, 'output.svg');
  fs.writeFileSync(svgPath, svg, 'utf-8');
  console.log(`SVG  → ${svgPath}`);

  const png = await svgToPng(svg);
  const pngPath = path.join(outputDir, 'output.png');
  fs.writeFileSync(pngPath, png);
  console.log(`PNG  → ${pngPath}`);
}

const args = process.argv.slice(2);

// Parse --theme flag
let themeArg: ThemeName = 'light';
const themeIdx = args.findIndex((a) => a === '--theme' || a === '-t');
if (themeIdx !== -1 && args[themeIdx + 1]) {
  themeArg = args.splice(themeIdx, 2)[1] as ThemeName;
}

const [inputArg, outputArg] = args;

if (!inputArg) {
  console.error('Usage: tsx src/index.ts <diagram.json> [output-dir] [--theme light|dark|blueprint]');
  process.exit(1);
}

generate(
  path.resolve(inputArg),
  path.resolve(outputArg ?? path.dirname(inputArg)),
  themeArg,
).catch((err) => {
  console.error(err);
  process.exit(1);
});
