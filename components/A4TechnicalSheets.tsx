import React, { useEffect, useMemo, useRef, useState } from 'react';
import PlanViewVisualizer from './PlanViewVisualizer';
import ProtectionVisualizer, { ViewBox } from './ProtectionVisualizer';
import { SPHERE_RADII } from '../constants';
import { Captor, ProtectionLevel, Dimension, Point } from '../types';
import { generateReportData, ReportData } from '../utils/materials';

interface A4TechnicalSheetsProps {
  level: ProtectionLevel;
  buildingWidth: number;
  buildingDepth: number;
  buildingHeight: number;
  protectionData: any;
  captors: Captor[];
  effectiveDownConductors: number;
  electrodeOffset: number;
  electrodeDepth: number;
  rodsRequired: number;
  rodsXCount: number;
  rodsYCount: number;
  horizontalLengthRequired: number;
  materialsOverrides?: Record<string, any>;
  downConductorsPositions?: { x: number; y: number }[] | null;
  onDownConductorsPositionsChange?: (pts: { x: number; y: number }[] | null) => void;
  // Carimbo
  clientName?: string;
  projectName?: string;
  siteName?: string;
  responsibleName?: string;
  responsibleCrea?: string;
  revision?: string;
  sheetNumber?: string;
  // Navegação
  onBack?: () => void;
  // Cotas medidas previamente (etapas 1–4) para serem exibidas na prancha
  initialPlanDimensions?: Dimension[];
}

const A4TechnicalSheets: React.FC<A4TechnicalSheetsProps> = (props) => {
  const {
    level,
    buildingWidth,
    buildingDepth,
    buildingHeight,
    protectionData,
    captors,
    effectiveDownConductors,
    electrodeOffset,
    electrodeDepth,
    rodsRequired,
    rodsXCount,
    rodsYCount,
    horizontalLengthRequired,
    materialsOverrides = {},
    downConductorsPositions,
    onDownConductorsPositionsChange,
    clientName = '',
    projectName = 'SPDA - Detalhes Executivos',
    siteName = '',
    responsibleName = '',
    responsibleCrea = '',
    revision = '0',
    sheetNumber = '1/3',
    onBack,
  } = props;

  const sphereRadius = useMemo(() => SPHERE_RADII[level], [level]);

  // Dimensão física A4 retrato em px @96dpi
  const A4_WIDTH_PX = Math.round(210 * 3.7795275591);
  const A4_HEIGHT_PX = Math.round(297 * 3.7795275591);

  // Fit-to-viewport scale (mesmo para 3 páginas)
  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  useEffect(() => {
    const recompute = () => {
      const vp = viewportRef.current; const sh = sheetRef.current;
      if (!vp || !sh) return;
      const vw = vp.clientWidth; const vh = vp.clientHeight;
      const sw = sh.scrollWidth; const shh = sh.scrollHeight;
      const scale = Math.min(vw / Math.max(1, sw), vh / Math.max(1, shh), 1);
      setFitScale(scale);
    };
    recompute();
    const roVp = new ResizeObserver(recompute);
    const roSh = new ResizeObserver(recompute);
    if (viewportRef.current) roVp.observe(viewportRef.current);
    if (sheetRef.current) roSh.observe(sheetRef.current);
    window.addEventListener('resize', recompute);
    return () => { window.removeEventListener('resize', recompute); roVp.disconnect(); roSh.disconnect(); };
  }, []);

  // ViewBoxes locais
  const [planVB, setPlanVB] = useState<ViewBox>({ x: -62.5, y: -62.5, width: 125, height: 125 });
  const [elevFrontVB, setElevFrontVB] = useState<ViewBox>({ x: -62.5, y: -62.5, width: 125, height: 125 });

  // Cotas/medições na planta (Página 1)
  const [isMeasuringPlan, setIsMeasuringPlan] = useState<boolean>(false);
  const [dimensionsPlan, setDimensionsPlan] = useState<Dimension[]>(() => props.initialPlanDimensions ?? []);
  const [selectedDimPlanId, setSelectedDimPlanId] = useState<string | null>(null);

  const addPlanDimension = (p1: Point, p2: Point) => {
    const dx = p2.x - p1.x; const dy = p2.y - p1.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    setDimensionsPlan(prev => [...prev, { id, p1, p2, distance: dist }]);
    setSelectedDimPlanId(id);
  };
  const clearPlanDimensions = () => {
    setDimensionsPlan([]);
    setSelectedDimPlanId(null);
  };

  // Materiais (nova folha 3)
  const materials: ReportData = useMemo(() => generateReportData({
    level,
    buildingWidth,
    buildingHeight,
    buildingDepth,
    electrodeOffset,
    numCols: Math.max(1, new Set(captors.map(c => c.x)).size),
    numRows: Math.max(1, new Set(captors.map(c => c.y ?? 0)).size),
    captors,
    overrides: materialsOverrides,
  }), [level, buildingWidth, buildingHeight, buildingDepth, electrodeOffset, captors, materialsOverrides]);

  // Lateral simplificada (corte ao longo da profundidade)
  const LateralCut: React.FC = () => {
    const width = buildingDepth;
    const height = buildingHeight;
    const PADDING = 1.15;
    const viewBox: ViewBox = { x: -width / 2 - (width * (PADDING - 1)) / 2, y: -height - (height * (PADDING - 1)) * 0.3, width: width * PADDING, height: height * PADDING };
    const STROKE = viewBox.width / 150;
    // Mapear captores pela coordenada Y como "posição" lateral
    const yVals = captors.map(c => (c.y ?? 0));
    const minY = Math.min(...yVals, -buildingDepth / 2);
    const maxY = Math.max(...yVals, buildingDepth / 2);
    const norm = (y: number) => {
      const x = (y - minY) / Math.max(1e-6, (maxY - minY));
      return (x - 0.5) * width; // posiciona ao longo da largura do corte
    };
    return (
      <div className="w-full h-full bg-slate-950/50 rounded-lg p-2 overflow-hidden relative">
        <h2 className="absolute top-2 left-3 text-xs font-semibold text-sky-300 bg-slate-900/50 px-2 py-1 rounded">Vista Lateral (Corte)</h2>
        <svg width="100%" height="100%" viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`} preserveAspectRatio="xMidYMid meet">
          <g transform="scale(1, -1)">
            {/* Edificação */}
            <rect x={-width/2} y={0} width={width} height={height} fill="rgba(15, 74, 39, 0.8)" stroke="#ffffff" strokeWidth={STROKE * 0.6} />
            <rect x={-width/2} y={0} width={width} height={height} fill="none" stroke="#ffffff" strokeWidth={STROKE * 0.6} />
            {/* Chão */}
            <line x1={viewBox.x - viewBox.width * 50} y1={0} x2={viewBox.x + viewBox.width * 51} y2={0} stroke="#64748b" strokeWidth={4} vectorEffect="non-scaling-stroke" />
            {/* Eletrodo */}
            <line x1={-width/2 - electrodeOffset} y1={-electrodeDepth} x2={width/2 + electrodeOffset} y2={-electrodeDepth} stroke="#22c55e" strokeWidth={STROKE * 0.9} strokeDasharray={`${STROKE*3} ${STROKE*3}`} />
            {/* Descidas (marcas simples) */}
            {Array.from({ length: effectiveDownConductors }).map((_, i) => {
              const x = -width/2 + (i + 1) * (width / (effectiveDownConductors + 1));
              return <line key={i} x1={x} y1={0} x2={x} y2={-height*0.05} stroke="#e2e8f0" strokeWidth={STROKE * 0.8} />;
            })}
            {/* Captores com alturas ao longo da profundidade (sem cálculo de zonas) */}
            {captors.map((c, idx) => (
              <g key={idx}>
                <line x1={norm(c.y ?? 0)} y1={height} x2={norm(c.y ?? 0)} y2={c.h_total} stroke="#e2e8f0" strokeWidth={STROKE} />
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  };

  return (
    <div ref={viewportRef} className="w-full h-full p-2 print:p-0 overflow-auto">
      {/* Controles padrão */}
      <div className="flex items-center justify-between mb-3 print:hidden">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              aria-label="Voltar"
            >
              ← Voltar
            </button>
          )}
          <h1 className="text-lg font-bold text-white">Pranchas Técnicas — A4 (Retrato)</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsMeasuringPlan(v => !v)}
            className={`px-2 py-1 rounded border ${isMeasuringPlan ? 'bg-sky-600 text-white border-sky-700' : 'bg-white text-slate-800 border-slate-400 hover:bg-slate-50'}`}
          >
            Cotar
          </button>
          <button
            onClick={clearPlanDimensions}
            className="px-2 py-1 rounded bg-white text-slate-800 border border-slate-400 hover:bg-slate-50"
          >
            Limpar cotas
          </button>
          <button onClick={() => window.print()} className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white border border-sky-700">Salvar PDF (A4)</button>
        </div>
      </div>

      {/* Container das páginas A4 com escala única (lado a lado na tela) */}
      <div
        ref={sheetRef}
        className="pages-grid flex flex-nowrap items-start justify-center gap-6 mx-auto"
        style={{ transform: `scale(${fitScale})`, transformOrigin: 'top center' }}
      >
        {/* Página 1 */}
        <div className="a4-page flex-none shrink-0 relative overflow-hidden bg-white rounded-none w-[794px] h-[1123px] p-6 print:p-10 break-after-page">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-sky-700 print:text-black text-sm font-semibold">Planta — Captação, Descidas e Aterramento</div>
            <div className="text-[11px] text-slate-900 print:text-black">{projectName} • NP {level}</div>
          </div>
          
          <div className="h-[800px]">
            <PlanViewVisualizer
              key="a4-plan"
              buildingWidth={buildingWidth}
              buildingDepth={buildingDepth}
              captors={protectionData?.captors}
              selectedIds={new Set<string>()}
              onSelectCaptor={() => {}}
              isMeasuring={false}
              onToggleMeasurement={() => setIsMeasuringPlan(v => !v)}
              onAddDimension={addPlanDimension}
              onClearDimensions={clearPlanDimensions}
              dimensions={[]}
              selectedDimensionId={selectedDimPlanId}
              onSelectDimension={setSelectedDimPlanId}
              viewBox={planVB}
              onViewBoxChange={setPlanVB}
              getInitialViewBox={() => ({ x: -buildingWidth/2 - buildingWidth*0.1, y: -buildingDepth/2 - buildingDepth*0.1, width: buildingWidth*1.2, height: buildingDepth*1.2 })}
              hasUnprotectedZones={false}
              showCaptors={true}
              showProtectionZones={false}
              showStatusOverlay={false}
              showGroundElectrode={false}
              electrodeOffset={electrodeOffset}
              supplementType={rodsRequired > 0 ? 'vertical' : null}
              verticalRodCount={rodsRequired}
              verticalRodCountX={rodsXCount}
              verticalRodCountY={rodsYCount}
              horizontalLength={horizontalLengthRequired}
              showDownConductors={true}
              downConductorsCount={effectiveDownConductors}
              downConductorsPositions={downConductorsPositions}
              onDownConductorsPositionsChange={onDownConductorsPositionsChange}
              fitKey={'a4-plan'}
              hideControls={true}
              hideHeader={true}
              lineWeightFactor={1.6}
              buildingFillColor="none"
              autoDimensions={false}
            />
          </div>
          {/* Legenda discreta de símbolos */}
          <div className="mt-2 mb-1 text-[11px] text-slate-900 print:text-black">
            <div className="inline-flex items-center gap-4 px-2 py-1 rounded bg-white/70 border border-slate-300 print:border-black">
              <div className="flex items-center gap-1">
                <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
                  <circle cx="7" cy="7" r="4" fill="none" stroke="#0f172a" strokeWidth="1.2" />
                  <line x1="7" y1="4" x2="7" y2="10" stroke="#0f172a" strokeWidth="1" />
                  <line x1="4" y1="7" x2="10" y2="7" stroke="#0f172a" strokeWidth="1" />
                </svg>
                <span>Captor</span>
              </div>
              <div className="flex items-center gap-1">
                <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
                  <line x1="9" y1="3" x2="9" y2="11" stroke="#0f172a" strokeWidth="1.4" strokeDasharray="3 2" />
                </svg>
                <span>Descida</span>
              </div>
              <div className="flex items-center gap-1">
                <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden="true">
                  <line x1="2" y1="7" x2="26" y2="7" stroke="#22c55e" strokeWidth="2" strokeDasharray="4 3" />
                </svg>
                <span>Eletrodo de aterramento</span>
            </div>
          </div>

          {/* Métricas textuais abaixo do desenho */}
          {(() => {
            const fmt = (v: number | null | undefined) =>
              typeof v === 'number' && isFinite(v)
                ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m'
                : '—';

            const toPoints = (list: any[] | undefined | null) =>
              (list ?? []).map((c: any) => ({ x: Number(c.x) || 0, y: Number(c.y ?? 0) || 0 }));

            const cps = toPoints(protectionData?.captors ?? captors);
            const dps = toPoints(downConductorsPositions);

            const span = (arr: number[]) => arr.length ? Math.max(...arr) - Math.min(...arr) : null;
            const diagMax = (pts: {x:number;y:number}[]) => {
              if (pts.length < 2) return null;
              let m = 0;
              for (let i = 0; i < pts.length; i++) {
                for (let j = i + 1; j < pts.length; j++) {
                  const dx = pts[j].x - pts[i].x; const dy = pts[j].y - pts[i].y;
                  const d = Math.sqrt(dx*dx + dy*dy);
                  if (d > m) m = d;
                }
              }
              return m;
            };
            const quant = (v: number) => Math.round(v * 1000) / 1000;
            const uniqCount = (vals: number[]) => {
              const set = new Set(vals.map(v => quant(v).toFixed(3)));
              return set.size;
            };

            const captorX = span(cps.map(p => p.x));
            const captorY = span(cps.map(p => p.y));
            const captorDiag = diagMax(cps);
            const downX = span(dps.map(p => p.x));
            const downY = span(dps.map(p => p.y));
            const colunas = uniqCount(cps.map(p => p.x));
            const linhas = uniqCount(cps.map(p => p.y));

            const items: Array<{ label: string; value: string }> = [
              { label: 'Captores — distância entre captores em X', value: fmt(captorX) },
              { label: 'Captores — distância entre captores em Y', value: fmt(captorY) },
              { label: 'Captores — distância diagonal máxima entre captores', value: fmt(captorDiag) },
              { label: 'Descidas — distância entre descidas em X', value: fmt(downX) },
              { label: 'Descidas — distância entre descidas em Y', value: fmt(downY) },
            ];
            const mid = Math.ceil(items.length / 2);
            const left = items.slice(0, mid);
            const right = items.slice(mid);

            return (
              <div className="mt-3 text-[12px] text-slate-900 print:text-black">
                <div className="font-semibold">Métricas de implantação</div>
                <div className="grid grid-cols-2 gap-x-6">
                  <ul className="list-disc ml-4">
                    {left.map((it, i) => (
                      <li key={`met-left-${i}`}>{it.label}: {it.value}</li>
                    ))}
                  </ul>
                  <ul className="list-disc ml-4">
                    {right.map((it, i) => (
                      <li key={`met-right-${i}`}>{it.label}: {it.value}</li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })()}
        </div>
          <div className="mt-3 text-[11px] text-slate-900 print:text-black">Unidades em metros • {buildingWidth} × {buildingDepth} × {buildingHeight} m • Afastamento do anel: {electrodeOffset} m • Profundidade: {electrodeDepth} m</div>
          {/* Carimbo compacto */}
          <div className="mt-4 grid grid-cols-[120px_minmax(0,1fr)] gap-y-1 text-xs text-slate-900 print:text-black">
            <div className="uppercase text-[11px]">Cliente</div><div className="font-medium">{clientName || '—'}</div>
            <div className="uppercase text-[11px]">Local</div><div className="font-medium">{siteName || '—'}</div>
            <div className="uppercase text-[11px]">Responsável</div><div className="font-medium">{responsibleName || '—'}{responsibleCrea ? ` • CREA ${responsibleCrea}` : ''}</div>
            <div className="uppercase text-[11px]">Revisão</div><div className="font-medium">{revision}</div>
            <div className="uppercase text-[11px]">Folha</div><div className="font-medium">1/2</div>
          </div>
        </div>

        {/* Página 3 */}
        <div className="a4-page flex-none shrink-0 relative overflow-hidden bg-white rounded-none w-[794px] h-[1123px] p-6 print:p-10">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-sky-700 print:text-black text-sm font-semibold">Lista de Materiais</div>
            <div className="text-[11px] text-slate-900 print:text-black">{projectName} • NP {level}</div>
          </div>
          <div className="h-[900px] overflow-auto">
            <table className="w-full text-left text-xs text-slate-900 print:text-black">
              <thead className="bg-slate-700/10 print:bg-black/5 text-[11px] text-slate-900 print:text-black uppercase">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">Modelo</th>
                  <th className="px-3 py-2 text-center">Quant.</th>
                  <th className="px-3 py-2 text-center">Un.</th>
                  <th className="px-3 py-2 text-right">Preço Unit.</th>
                  <th className="px-3 py-2 text-right">Preço Total</th>
                </tr>
              </thead>
              <tbody>
                {materials.items.map(item => (
                  <tr key={item.id} className="border-b border-slate-300 print:border-black/30">
                    <td className="px-3 py-2">{item.description}</td>
                    <td className="px-3 py-2 text-slate-900 print:text-black font-mono font-medium">{item.model}</td>
                    <td className="px-3 py-2 text-center">{item.quantity}</td>
                    <td className="px-3 py-2 text-center text-slate-900 print:text-black">{item.unit}</td>
                    <td className="px-3 py-2 text-right">{item.unitPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                    <td className="px-3 py-2 text-right font-semibold">{item.totalPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold text-sm">
                  <td colSpan={5} className="text-right px-3 py-3">Total Geral:</td>
                  <td className="text-right px-3 py-3">{materials.totalProjectPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="mt-4 grid grid-cols-[120px_minmax(0,1fr)] gap-y-1 text-xs text-slate-900 print:text-black">
            <div className="uppercase text-[11px]">Projeto</div><div className="font-medium">{projectName}</div>
            <div className="uppercase text-[11px]">Folha</div><div className="font-medium">2/2</div>
          </div>
        </div>
      </div>

      {/* CSS de impressão: A4 retrato e quebras de página */}
      <style>{`
        @page { size: A4 portrait; margin: 10mm; }
        @media print {
          html, body, #root { height: auto; }
          .break-after-page { page-break-after: always; }
          /* Remover escala na impressão (para não truncar) */
          [style*='transform'] { transform: none !important; }
          /* No papel, exibir cada página isolada (sem grid lado a lado) */
          .pages-grid { display: block !important; }
          .pages-grid > div { page-break-after: always; }
          .pages-grid > div:last-child { page-break-after: auto; }
          /* Garantir que nenhum container use barras de rolagem na impressão */
          .overflow-auto, .overflow-hidden { overflow: visible !important; }
          .pages-grid, .pages-grid * { overflow: visible !important; }
          body { margin: 0 !important; }
          #root { width: auto !important; height: auto !important; }
          /* Remover quaisquer bordas nas páginas ao imprimir */
          .a4-page { border: none !important; box-shadow: none !important; }

          /* Garantir formato exato da página A4 e evitar cortes */
          .a4-page { width: 210mm !important; height: 297mm !important; overflow: visible !important; page-break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          /* Não permitir que conteúdos internos criem barras de rolagem no papel */
          .a4-page .overflow-auto, .a4-page .overflow-hidden { overflow: visible !important; }
          /* Evitar que elementos internos sejam quebrados de forma incorreta */
          .a4-page * { page-break-inside: avoid; }
        }
        /* Em tela, cada página cria contexto de empilhamento para evitar sobreposição interna */
        .a4-page { isolation: isolate; }
      `}</style>
    </div>
  );
};

export default A4TechnicalSheets;
