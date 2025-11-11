import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

// Gera PNG (1200x630) a partir do SVG em public/og/edificio-construcao.svg
// Requer dependência 'sharp'.

async function main() {
  // Skip in CI/Vercel to avoid build failures due to native deps or permissions
  if (process.env.VERCEL === '1' || process.env.CI === 'true') {
    console.log('[og-generate] Skip in CI/Vercel environment');
    return;
  }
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
    console.warn('[og-generate] Falha ao gerar OG PNG (prosseguindo sem PNG):', err?.message || err);
    // Do not fail the build; continue gracefully
  }
}

main();
