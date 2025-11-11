import React, { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import PlanViewVisualizer from './PlanViewVisualizer';
import ProtectionVisualizer, { ViewBox } from './ProtectionVisualizer';
import A4TechnicalSheets from './A4TechnicalSheets';
import { Captor, ProtectionLevel } from '../types';
import { generateReportData, ReportData } from '../utils/materials';
import { SPHERE_RADII } from '../constants';
import MaterialsConfigModal, { MaterialsOverrides } from './MaterialsConfigModal';

interface TechnicalSheetProps {
  level: ProtectionLevel;
  buildingWidth: number;
  buildingDepth: number;
  buildingHeight: number;
  captors: Captor[];
  protectionData: any;
  effectiveDownConductors: number;
  electrodeOffset: number;
  electrodeDepth: number;
  rodsRequired: number;
  rodsXCount: number;
  rodsYCount: number;
  horizontalLengthRequired: number;
  onExportDxf: () => void;
  onExportDxfDirect?: () => void;
  onExportVectorPdf?: () => void;
  exportStatus?: string;
  // Dados de carimbo
  clientName?: string;
  projectName?: string;
  siteName?: string; // Cidade/UF
  responsibleName?: string;
  responsibleCrea?: string;
  revision?: string;
  sheetNumber?: string;
  // Navegação discreta
  onBack?: () => void;
  // Persistência das posições das descidas (compartilhado com a aba Descidas)
  downConductorsPositions?: { x: number; y: number }[] | null;
  onDownConductorsPositionsChange?: (pts: { x: number; y: number }[] | null) => void;
  // Cotas medidas nas etapas anteriores (1–4), para exibição na prancha
  initialPlanDimensions?: Array<{ id: string; p1: { x: number; y: number }; p2: { x: number; y: number }; distance: number }>;
}

const TechnicalSheet: React.FC<TechnicalSheetProps> = (props) => {
  const {
    level,
    buildingWidth,
    buildingDepth,
    buildingHeight,
    captors,
    protectionData,
    effectiveDownConductors,
    electrodeOffset,
    electrodeDepth,
    rodsRequired,
    rodsXCount,
    rodsYCount,
    horizontalLengthRequired,
    onExportDxf,
    onExportDxfDirect,
    onExportVectorPdf,
    exportStatus,
    clientName = '',
    projectName = 'SPDA - Detalhes Executivos',
    siteName = '',
    responsibleName = '',
    responsibleCrea = '',
    revision = '0',
    sheetNumber = '1/1',
    onBack,
    downConductorsPositions,
    onDownConductorsPositionsChange,
  } = props;

  // Configuração de materiais (informada pelo usuário)
  const [materialsOverrides, setMaterialsOverrides] = useState<MaterialsOverrides>({});

  // Materials data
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

  // Raio da esfera para vista lateral conforme nível
  const sphereRadius = useMemo(() => SPHERE_RADII[level], [level]);

  // Local viewBoxes for each panel
  const [planZonesVB, setPlanZonesVB] = useState<ViewBox>({ x: -62.5, y: -62.5, width: 125, height: 125 });
  const [planDG_VB, setPlanDG_VB] = useState<ViewBox>({ x: -62.5, y: -62.5, width: 125, height: 125 });

  // Medições (cotas) por painel
  const [isMeasuringZones, setIsMeasuringZones] = useState(false);
  const [dimensionsZones, setDimensionsZones] = useState<Array<{ id: string; p1: { x: number; y: number }; p2: { x: number; y: number }; distance: number }>>([]);
  const [selectedDimIdZones, setSelectedDimIdZones] = useState<string | null>(null);

  const [isMeasuringDG, setIsMeasuringDG] = useState(false);
  const [dimensionsDG, setDimensionsDG] = useState<Array<{ id: string; p1: { x: number; y: number }; p2: { x: number; y: number }; distance: number }>>([]);
  const [selectedDimIdDG, setSelectedDimIdDG] = useState<string | null>(null);

  // Modal de configuração de materiais
  const [isMaterialsModalOpen, setIsMaterialsModalOpen] = useState(false);

  const addDim = (listSetter: typeof setDimensionsZones) => (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
    const dx = p2.x - p1.x; const dy = p2.y - p1.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    listSetter(prev => [...prev, { id, p1, p2, distance: dist }]);
  };
  const clearDims = (listSetter: typeof setDimensionsZones) => () => listSetter([]);

  // Medida dos contêineres para barra de escala
  const zonesRef = useRef<HTMLDivElement>(null);
  const dgRef = useRef<HTMLDivElement>(null);
  const [zonesWidthPx, setZonesWidthPx] = useState<number>(0);
  const [dgWidthPx, setDgWidthPx] = useState<number>(0);

  useEffect(() => {
    const updateSizes = () => {
      setZonesWidthPx(zonesRef.current?.clientWidth ?? 0);
      setDgWidthPx(dgRef.current?.clientWidth ?? 0);
    };
    updateSizes();
    window.addEventListener('resize', updateSizes);
    return () => window.removeEventListener('resize', updateSizes);
  }, []);

  // Barra de escala simples baseada no viewBox (metros) e largura do contêiner (px)
  const ScaleBar: React.FC<{ viewBoxWidth: number; containerWidth: number; label?: string }>
    = ({ viewBoxWidth, containerWidth, label = '10 m' }) => {
      const meters = 10; // comprimento padrão da barra
      const pxPerMeter = viewBoxWidth > 0 && containerWidth > 0 ? (containerWidth / viewBoxWidth) : 0;
      const barPx = Math.max(40, Math.min(containerWidth * 0.5, pxPerMeter * meters));
      const segmentCount = 5; // 5 segmentos (2 m cada)
      const segPx = barPx / segmentCount;
      const labels = Array.from({ length: segmentCount + 1 }, (_, i) => `${i * (meters/segmentCount)}`);
      // Estimativa de escala textual (1:N) usando 96dpi ≈ 0.26458 mm/px
      const MM_PER_PX = 0.2645833333;
      const paperWidthMeters = containerWidth > 0 ? (containerWidth * MM_PER_PX) / 1000 : 0;
      const approxRatio = viewBoxWidth > 0 && paperWidthMeters > 0 ? Math.max(1, Math.round(viewBoxWidth / paperWidthMeters)) : 0;
      return (
        <div className="mt-2 px-1">
          <svg width={barPx} height={18}>
            <line x1={0} y1={12} x2={barPx} y2={12} stroke="currentColor" strokeWidth={2} />
            {labels.map((t, i) => (
              <g key={i}>
                <line x1={i*segPx} y1={8} x2={i*segPx} y2={16} stroke="currentColor" strokeWidth={1} />
                <text x={i*segPx} y={7} fontSize={10} textAnchor="middle" fill="currentColor">{t}</text>
              </g>
            ))}
          </svg>
          <div className="text-[11px] text-sky-300 print:text-black">Escala gráfica: {label}</div>
          <div className="text-[11px] text-sky-300 print:text-black">Escala textual aprox.: {approxRatio ? `1:${approxRatio}` : '—'}</div>
        </div>
      );
    };

  // Get initial viewbox including protection zones (for captação)
  const getInitialPlanVBIncludeZones = useCallback((): ViewBox => {
    const PADDING = 1.20;
    if (buildingWidth <= 0 || buildingDepth <= 0) {
      return { x: -50, y: -50, width: 100, height: 100 };
    }
    const x_offset = -buildingWidth / 2;
    const y_offset = -buildingDepth / 2;
    let minX = x_offset;
    let maxX = x_offset + buildingWidth;
    let minY = y_offset;
    let maxY = y_offset + buildingDepth;

    const captorsForPlan = protectionData?.captors ?? [];
    if (captorsForPlan.length > 0) {
      for (const c of captorsForPlan) {
        const cx = c.x + x_offset;
        const cy = (c.y ?? 0) + y_offset;
        const r = Math.max(c.rp ?? 0, c.rp_roof ?? 0);
        minX = Math.min(minX, cx - r);
        maxX = Math.max(maxX, cx + r);
        minY = Math.min(minY, cy - r);
        maxY = Math.max(maxY, cy + r);
      }
    }

    const contentWidth = Math.max(1e-6, maxX - minX);
    const contentHeight = Math.max(1e-6, maxY - minY);
    const width = contentWidth * PADDING;
    const height = contentHeight * PADDING;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    return { x: cx - width / 2, y: cy - height / 2, width, height };
  }, [buildingWidth, buildingDepth, protectionData]);

  // Get initial viewbox focusing only the building (for descidas/aterramento)
  const getInitialPlanVBBasic = useCallback((): ViewBox => {
    const PADDING = 1.15;
    if (buildingWidth <= 0 || buildingDepth <= 0) {
      return { x: -50, y: -50, width: 100, height: 100 };
    }
    const x_offset = -buildingWidth / 2;
    const y_offset = -buildingDepth / 2;
    const width = buildingWidth * PADDING;
    const height = buildingDepth * PADDING;
    return { x: x_offset - (width - buildingWidth) / 2, y: y_offset - (height - buildingDepth) / 2, width, height };
  }, [buildingWidth, buildingDepth]);

  // Ajuste automático de escala para manter a A1 inteira visível na janela
  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState<number>(1);

  useEffect(() => {
    const recompute = () => {
      const vp = viewportRef.current;
      const sh = sheetRef.current;
      if (!vp || !sh) return;
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      // Medidas reais do conteúdo da prancha (sem considerar o transform)
      const sw = sh.scrollWidth;
      const shh = sh.scrollHeight;
      const scale = Math.min(vw / Math.max(1, sw), vh / Math.max(1, shh), 1);
      setFitScale(scale);
    };
    recompute();
    const roVp = new ResizeObserver(recompute);
    const roSh = new ResizeObserver(recompute);
    if (viewportRef.current) roVp.observe(viewportRef.current);
    if (sheetRef.current) roSh.observe(sheetRef.current);
    window.addEventListener('resize', recompute);
    return () => {
      window.removeEventListener('resize', recompute);
      roVp.disconnect();
      roSh.disconnect();
    };
  }, []);

  return (
    <div className="w-full h-full">
      {/* Novo layout: três páginas A4 retrato */}
      <A4TechnicalSheets
        onBack={onBack}
        level={level}
        buildingWidth={buildingWidth}
        buildingDepth={buildingDepth}
        buildingHeight={buildingHeight}
        protectionData={protectionData}
        captors={captors}
        effectiveDownConductors={effectiveDownConductors}
        electrodeOffset={electrodeOffset}
        electrodeDepth={electrodeDepth}
        rodsRequired={rodsRequired}
        rodsXCount={rodsXCount}
        rodsYCount={rodsYCount}
        horizontalLengthRequired={horizontalLengthRequired}
        materialsOverrides={materialsOverrides}
        downConductorsPositions={downConductorsPositions}
        onDownConductorsPositionsChange={onDownConductorsPositionsChange}
        clientName={clientName}
        projectName={projectName}
        siteName={siteName}
        responsibleName={responsibleName}
        responsibleCrea={responsibleCrea}
        revision={revision}
        sheetNumber={sheetNumber}
        initialPlanDimensions={props.initialPlanDimensions}
      />

      {/* Modal de Configuração de Materiais */}
      <MaterialsConfigModal
        isOpen={isMaterialsModalOpen}
        onClose={() => setIsMaterialsModalOpen(false)}
        initialOverrides={materialsOverrides}
        onSave={(ov) => { setMaterialsOverrides(ov); setIsMaterialsModalOpen(false); }}
      />
    </div>
  );
};

export default TechnicalSheet;
