import * as fs from 'fs';
import * as path from 'path';
import { DiagramInputSchema } from './schema/index.js';
import { computeLayout } from './layout/index.js';
import { renderSvg, renderDrawio } from './renderer/index.js';
import { svgToPng } from './exporter/index.js';
import type { DiagramInput } from './schema/index.js';

async function generate(inputPath: string, outputDir: string): Promise<void> {
  const raw = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
  const input: DiagramInput = DiagramInputSchema.parse(raw);

  console.log(`Laying out "${input.title ?? 'diagram'}" (${input.resources.length} resources, ${input.connections.length} connections)…`);

  const layout = await computeLayout(input);

  console.log(`Layout: ${layout.width}×${layout.height}px`);

  const svg = renderSvg(layout);
  const svgPath = path.join(outputDir, 'output.svg');
  fs.writeFileSync(svgPath, svg, 'utf-8');
  console.log(`SVG    → ${svgPath}`);

  const png = await svgToPng(svg);
  const pngPath = path.join(outputDir, 'output.png');
  fs.writeFileSync(pngPath, png);
  console.log(`PNG    → ${pngPath}`);

  const drawio = renderDrawio(layout, input.title);
  const drawioPath = path.join(outputDir, 'output.drawio');
  fs.writeFileSync(drawioPath, drawio, 'utf-8');
  console.log(`drawio → ${drawioPath}`);
}

const [, , inputArg, outputArg] = process.argv;

if (!inputArg) {
  console.error('Usage: tsx src/index.ts <diagram.json> [output-dir]');
  process.exit(1);
}

generate(
  path.resolve(inputArg),
  path.resolve(outputArg ?? path.dirname(inputArg)),
).catch((err) => {
  console.error(err);
  process.exit(1);
});
