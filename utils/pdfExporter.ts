import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

// mm -> pt conversion
const mmToPt = (mm: number) => (mm * 72) / 25.4;

export type VectorPdfParams = {
  buildingWidth: number; // meters
  buildingDepth: number; // meters
  // Accept loosely typed protection data to avoid TS coupling
  protectionData?: { captors?: { x: number; y: number; rp_roof?: number }[] } | null;
  // Optional explicit captors list (will be merged with protectionData.captors if provided)
  captors?: { x: number; y: number; z?: number; rp_roof?: number }[];
  electrodeOffset?: number; // meters
  fileName?: string;
};

// Create a single‑page PDF with vector lines suitable for CAD import
export async function createVectorPdfBlob(params: VectorPdfParams): Promise<Blob> {
  const {
    buildingWidth,
    buildingDepth,
    protectionData,
    captors = [],
    electrodeOffset = 0,
    fileName = 'projeto_spda_vetorial.pdf',
  } = params;

  const pdfDoc = await PDFDocument.create();

  // A1 landscape page size in points (841 x 594 mm)
  const pageWidth = mmToPt(841);
  const pageHeight = mmToPt(594);
  const page = pdfDoc.addPage([pageWidth, pageHeight]);
  
  // A1 inner margin: 20 mm
  const margin = mmToPt(20);
  
  // Drawing area box
  const drawWidth = pageWidth - margin * 2;
  const drawHeight = pageHeight - margin * 2;

  // Collect captors list
  const captorsList = (
    (protectionData?.captors as any[]) || captors || []
  ) as Array<{ x: number; y: number; rp_roof?: number }>; 

  // Compute content bounding box (includes electrode offset and protection circles)
  const safeW = Math.max(1e-6, buildingWidth);
  const safeD = Math.max(1e-6, buildingDepth);
  let minX = -Math.max(0, electrodeOffset || 0);
  let minY = -Math.max(0, electrodeOffset || 0);
  let maxX = safeW + Math.max(0, electrodeOffset || 0);
  let maxY = safeD + Math.max(0, electrodeOffset || 0);
  for (const c of captorsList) {
    const r = Math.max(0, c.rp_roof || 0);
    minX = Math.min(minX, (c.x || 0) - r);
    maxX = Math.max(maxX, (c.x || 0) + r);
    minY = Math.min(minY, (c.y || 0) - r);
    maxY = Math.max(maxY, (c.y || 0) + r);
  }
  const contentWidth = Math.max(1e-6, maxX - minX);
  const contentHeight = Math.max(1e-6, maxY - minY);
  const scaleX = drawWidth / contentWidth;
  const scaleY = drawHeight / contentHeight;
  const scale = Math.min(scaleX, scaleY) * 0.95; // snug fit

  // Place content centered inside drawing area
  const contentLeft = margin + (drawWidth - contentWidth * scale) / 2;
  const contentBottom = margin + (drawHeight - contentHeight * scale) / 2;

  // Helper: map model units (meters) to page points
  const toX = (x: number) => contentLeft + (x - minX) * scale;
  const toY = (y: number) => contentBottom + (y - minY) * scale;

  // Frame border
  page.drawRectangle({
    x: margin / 2,
    y: margin / 2,
    width: pageWidth - margin,
    height: pageHeight - margin,
    borderColor: rgb(0, 0, 0),
    borderWidth: 1,
  });

  // Building rectangle (vector stroke)
  page.drawRectangle({
    x: toX(0),
    y: toY(0),
    width: safeW * scale,
    height: safeD * scale,
    borderColor: rgb(0, 0, 0),
    borderWidth: 1.5,
  });

  // Electrode ring offset (inflated rectangle)
  if (electrodeOffset && electrodeOffset > 0) {
    const eo = electrodeOffset * scale;
    page.drawRectangle({
      x: toX(0) - eo,
      y: toY(0) - eo,
      width: safeW * scale + eo * 2,
      height: safeD * scale + eo * 2,
      borderColor: rgb(0.2, 0.2, 0.2),
      borderWidth: 0.8,
    });
  }

  // Protection zones / captors circles (vector strokes)
  if (captorsList.length > 0) {
    for (const c of captorsList) {
      const rMeters = c.rp_roof ?? 0;
      const r = rMeters * scale;
      const cx = toX(c.x ?? 0);
      const cy = toY(c.y ?? 0);
      if (r > 0) {
        page.drawCircle({
          x: cx,
          y: cy,
          size: r * 2,
          borderColor: rgb(0, 0.3, 0.7),
          borderWidth: 0.9,
        });
      }
    }
  }

  // Center cross to aid alignment
  const cxMid = toX((minX + maxX) / 2);
  const cyMid = toY((minY + maxY) / 2);
  const halfW = (safeW / 2) * scale;
  const halfD = (safeD / 2) * scale;
  page.drawLine({
    start: { x: cxMid - halfW - 20, y: cyMid },
    end: { x: cxMid + halfW + 20, y: cyMid },
    color: rgb(0.6, 0.6, 0.6),
    thickness: 0.8,
  });
  page.drawLine({
    start: { x: cxMid, y: cyMid - halfD - 20 },
    end: { x: cxMid, y: cyMid + halfD + 20 },
    color: rgb(0.6, 0.6, 0.6),
    thickness: 0.8,
  });

  // Title text (vector text)
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const title = 'Planta Vetorial - SPDA';
  const textSize = 16;
  page.drawText(title, {
    x: margin,
    y: pageHeight - margin - textSize - 4,
    size: textSize,
    font,
    color: rgb(0, 0, 0),
  });

  // Dimension labels
  const dimSize = 12;
  page.drawText(`Largura: ${buildingWidth.toFixed(2)} m`, {
    x: margin,
    y: pageHeight - margin - textSize - 24,
    size: dimSize,
    font,
    color: rgb(0, 0, 0),
  });
  page.drawText(`Profundidade: ${buildingDepth.toFixed(2)} m`, {
    x: margin,
    y: pageHeight - margin - textSize - 42,
    size: dimSize,
    font,
    color: rgb(0, 0, 0),
  });

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

export async function downloadVectorPdf(params: VectorPdfParams) {
  const blob = await createVectorPdfBlob(params);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = params.fileName || 'projeto_spda_vetorial.pdf';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    document.body.removeChild(link);
  }, 250);
}
