import sharp from 'sharp';

export interface PngExportOptions {
  /** Output DPI (default: 144 for retina) */
  dpi?: number;
  /** Scale multiplier (default: 2 for 2×) */
  scale?: number;
}

export async function svgToPng(svg: string, opts: PngExportOptions = {}): Promise<Buffer> {
  const scale = opts.scale ?? 2;
  const density = opts.dpi ?? 144;

  const buffer = Buffer.from(svg, 'utf-8');

  return sharp(buffer, { density })
    .resize({ width: undefined, height: undefined })
    .png({ compressionLevel: 9 })
    .toBuffer();
}
