import DxfWriter from 'dxf-writer';
import { Dimension } from '../types';

type ProtectionCaptor = {
  id: string;
  x: number;
  y?: number;
  h: number;
  h_total?: number;
  rp?: number;
  rp_roof?: number;
};

type ProtectionData = {
  captors: ProtectionCaptor[];
  connections?: Array<{ id: string; hp: number | null }>;
};

export function createDxfBlob(params: {
  buildingWidth: number;
  buildingDepth: number;
  protectionData: ProtectionData;
  planDimensions: Dimension[];
}): Blob {
  const { buildingWidth, buildingDepth, protectionData, planDimensions } = params;

  // Instanciar writer pelo export default (mapeado no importmap)
  const writer: any = new (DxfWriter as any)();

  const safeCall = (name: string, ...args: any[]) => {
    const fn = (writer as any)[name];
    if (typeof fn === 'function') {
      try {
        return fn.apply(writer, args);
      } catch (err) {
        console.warn(`DXF: falha ao chamar ${name}`, err);
      }
    } else {
      console.warn(`DXF: método ausente ${name}`);
    }
  };

  // Compat helper: add polyline regardless of library method name
  const addPolylineCompat = (pts: Array<[number, number]>, opts?: { closed?: boolean }) => {
    const w: any = writer as any;
    const closed = !!opts?.closed;
    if (typeof w.addLwpolyline === 'function') {
      return w.addLwpolyline(pts, { closed });
    }
    if (typeof w.addPolyline === 'function') {
      return w.addPolyline(pts, { closed });
    }
    if (typeof w.addLWPolyline === 'function') {
      return w.addLWPolyline(pts, { closed });
    }
    // Fallback: draw segment-by-segment with lines
    if (typeof w.addLine === 'function') {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        w.addLine(x1, y1, x2, y2);
      }
      if (closed && pts.length > 2) {
        const [x1, y1] = pts[pts.length - 1];
        const [x2, y2] = pts[0];
        w.addLine(x1, y1, x2, y2);
      }
      return;
    }
    // If all else fails, do nothing to avoid crash.
  };

  // Use CIE color indexes directly to avoid relying on library constants.
  // 7 = White, 2 = Yellow, 4 = Cyan, 6 = Magenta
  safeCall('addLayer', 'EDIFICACAO', 7, 'CONTINUOUS');
  safeCall('addLayer', 'CAPTORES', 2, 'CONTINUOUS');
  safeCall('addLayer', 'ZONA_PROTECAO_PLANTA', 4, 'DASHDOT');
  safeCall('addLayer', 'DIMENSOES', 6, 'CONTINUOUS');

  // --- VISTA EM PLANTA ---
  const x_offset = -buildingWidth / 2;
  const y_offset = -buildingDepth / 2;

  // Desenhar edificação (retângulo) com LWPOLYLINE fechada (API estável).
  safeCall('setActiveLayer', 'EDIFICACAO');
  addPolylineCompat(
    [
      [x_offset, y_offset],
      [x_offset + buildingWidth, y_offset],
      [x_offset + buildingWidth, y_offset + buildingDepth],
      [x_offset, y_offset + buildingDepth],
    ],
    { closed: true }
  );

  // Desenhar captores e zonas de proteção (planta)
  // Usar optional chaining para evitar erro quando protectionData estiver indefinido
  for (const c of (protectionData?.captors || [])) {
    const captorX = c.x + x_offset;
    const captorY = (c.y ?? 0) + y_offset;

    safeCall('setActiveLayer', 'CAPTORES');
    safeCall('addCircle', captorX, captorY, 0.25);

    safeCall('setActiveLayer', 'ZONA_PROTECAO_PLANTA');
    if (c.rp_roof && c.rp_roof > 0) {
      safeCall('addCircle', captorX, captorY, c.rp_roof);
    }
  }

  // Adicionar cotas simples (segmento LWPOLYLINE + texto ao centro)
  safeCall('setActiveLayer', 'DIMENSOES');
  for (const dim of planDimensions || []) {
    addPolylineCompat(
      [
        [dim.p1.x, dim.p1.y],
        [dim.p2.x, dim.p2.y],
      ],
      { closed: false }
    );
    const midX = (dim.p1.x + dim.p2.x) / 2;
    const midY = (dim.p1.y + dim.p2.y) / 2;
    safeCall('addText', midX, midY, 1.0, 0, `${dim.distance.toFixed(2)} m`);
  }

  const dxfString =
    typeof writer.stringify === 'function'
      ? writer.stringify()
      : typeof (writer as any).toDxfString === 'function'
      ? (writer as any).toDxfString()
      : '';
  // Se por algum motivo vier vazio, gerar um DXF mínimo para evitar arquivo 0 bytes
  const fallbackMinimal = '0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n';
  return new Blob([dxfString && dxfString.length > 0 ? dxfString : fallbackMinimal], { type: 'application/dxf' });
}

export async function downloadDxfBlob(blob: Blob, filename = 'projeto_spda.dxf'): Promise<'picker' | 'link'> {
  // Prefer File System Access API when available (Chrome/Edge on secure contexts like localhost)
  const w = window as unknown as { showSaveFilePicker?: Function };
  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: 'DXF file',
            // Incluir 'application/octet-stream' para maior compatibilidade
            accept: { 'application/dxf': ['.dxf'], 'application/octet-stream': ['.dxf'] },
          },
        ],
        excludeAcceptAllOption: true,
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return 'picker';
    } catch (err) {
      // Se o usuário cancelar, ou se não houver ativação de usuário, cair para o fallback
      console.warn('showSaveFilePicker falhou, usando fallback de download por link:', err);
    }
  }
  // Fallback: object URL + programmatic click
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  // Garantir que o navegador tenha tempo de iniciar o download antes de revogar a URL
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  // Remover o elemento e revogar a URL com um pequeno atraso
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 250);
  return 'link';
}

// Versão forçada: sempre baixa via link, ignorando o seletor de salvar
export async function downloadDxfBlobLinkOnly(blob: Blob, filename = 'projeto_spda.dxf'): Promise<'link'> {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 250);
  return 'link';
}
