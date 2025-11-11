import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

// Gera PNG (1200x630) a partir do SVG em public/og/edificio-construcao.svg
// Requer dependência 'sharp'.

async function main() {
  const svgPath = resolve('public/og/edificio-construcao.svg');
  const outPath = resolve('public/og/edificio-construcao.png');
  const outDir = dirname(outPath);
  try {
    await mkdir(outDir, { recursive: true });
    const svg = await readFile(svgPath);
    const sharp = (await import('sharp')).default;
    const pngBuffer = await sharp(svg)
      .resize(1200, 630, { fit: 'cover' })
      .png({ quality: 90 })
      .toBuffer();
    await writeFile(outPath, pngBuffer);
    console.log('OG PNG gerado em', outPath);
  } catch (err) {
    console.error('Falha ao gerar OG PNG:', err);
    process.exitCode = 1;
  }
}

main();

