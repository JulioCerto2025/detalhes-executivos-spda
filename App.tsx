import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { createDxfBlob, downloadDxfBlob, downloadDxfBlobLinkOnly } from './utils/dxfExporter';
import { downloadVectorPdf } from './utils/pdfExporter';
import { ProtectionLevel, Captor, Point, Dimension } from './types';
import { SPHERE_RADII } from './constants';
import ProtectionVisualizer, { ViewBox } from './components/ProtectionVisualizer';
import PlanViewVisualizer from './components/PlanViewVisualizer';
import ReportModal from './components/ReportModal';
import TechnicalSheet from './components/TechnicalSheet';
import GoogleAiOneMastro from './components/GoogleAIApps/AppOneMastro';
import GoogleAiDoisMastros from './components/GoogleAIApps/AppDoisMastros';
import IAParametersPanel, { IAOneParams, IATwoParams } from './components/GoogleAIApps/IAParametersPanel';
import { LightningIcon } from './components/icons/LightningIcon';
import { WarningIcon } from './components/icons/WarningIcon';
import { DownloadIcon } from './components/icons/DownloadIcon';
import { generateReportData, ReportData } from './utils/materials';

// Aceita números com vírgula decimal (pt-BR) e ponto (en-US)
function parseLocaleNumber(raw: string): number | null {
  if (raw == null) return null;
  const s = raw.trim().replace(/\s+/g, '');
  if (s === '') return null;
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  let normalized = s;
  if (hasComma && !hasDot) {
    // Formato BR: 1.234,56 → remove milhar e troca vírgula por ponto
    normalized = s.replace(/\./g, '').replace(',', '.');
  } else if (hasDot && !hasComma) {
    // Formato US: 1234.56
    normalized = s;
  } else if (hasComma && hasDot) {
    // Decisor: último separador é o decimal
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastComma > lastDot) {
      // Provável BR: 1.234,56
      normalized = s.replace(/\./g, '').replace(',', '.');
    } else {
      // Provável US: 1,234.56
      normalized = s.replace(/,/g, '');
    }
  }
  const num = parseFloat(normalized);
  return Number.isNaN(num) ? null : num;
}

function App() {
  // ---- Tabs (páginas) ----
  const TABS = useMemo(() => [
    'Desenho Técnico',
    'Captação',
    'Descidas',
    'Aterramento',
    'IA: 1 Mastro',
    'IA: 2 Mastros',
    'Prancha',
    'Resultados',
  ], []);
  // Etapas consideradas no contador (exclui "Resultados")
  const ETAPAS = useMemo(() => [
    'Desenho Técnico',
    'Captação',
    'Descidas',
    'Aterramento',
    'IA: 1 Mastro',
    'IA: 2 Mastros',
    'Prancha',
  ], []);
  const [activeTab, setActiveTab] = useState<number>(0);
  const isDimensionTab = useMemo(() => {
    const current = TABS[activeTab];
    return current === 'Desenho Técnico' || current === 'Aterramento';
  }, [TABS, activeTab]);
  const isAterramentoTab = useMemo(() => TABS[activeTab] === 'Aterramento', [TABS, activeTab]);
  const isDescidasTab = useMemo(() => TABS[activeTab] === 'Descidas', [TABS, activeTab]);
  const isDistanciaSegurancaTab = useMemo(() => TABS[activeTab] === 'Distância de Segurança', [TABS, activeTab]);
  const isDPSsTab = useMemo(() => TABS[activeTab] === 'DPSs', [TABS, activeTab]);
  const isPranchaTab = useMemo(() => TABS[activeTab] === 'Prancha', [TABS, activeTab]);
  const isResultadosTab = useMemo(() => TABS[activeTab] === 'Resultados', [TABS, activeTab]);
  const isAITab = useMemo(() => {
    const current = TABS[activeTab];
    return current === 'IA: 1 Mastro' || current === 'IA: 2 Mastros';
  }, [TABS, activeTab]);
  const isCaptacaoTab = useMemo(() => TABS[activeTab] === 'Captação', [TABS, activeTab]);
  const isDesenhoTecnicoTab = useMemo(() => TABS[activeTab] === 'Desenho Técnico', [TABS, activeTab]);
  const etapaIndex = useMemo(() => ETAPAS.indexOf(TABS[activeTab]), [ETAPAS, TABS, activeTab]);
  const goPrevTab = useCallback(() => setActiveTab(t => Math.max(0, t - 1)), []);
  const goNextTab = useCallback(() => setActiveTab(t => Math.min(TABS.length - 1, t + 1)), [TABS.length]);

  const [level, setLevel] = useState<ProtectionLevel>(ProtectionLevel.IV);
  
const [buildingWidth, setBuildingWidth] = useState<number>(23);
const [buildingHeight, setBuildingHeight] = useState<number>(29.5);
const [buildingDepth, setBuildingDepth] = useState<number>(22.5);
  // Draft inputs para permitir digitação com vírgula sem travar (pt-BR)
const [buildingWidthInput, setBuildingWidthInput] = useState<string>(() => (23).toLocaleString('pt-BR'));
const [buildingDepthInput, setBuildingDepthInput] = useState<string>(() => (22.5).toLocaleString('pt-BR'));
const [buildingHeightInput, setBuildingHeightInput] = useState<string>(() => (29.5).toLocaleString('pt-BR'));
  useEffect(() => { setBuildingWidthInput(buildingWidth.toLocaleString('pt-BR')); }, [buildingWidth]);
  useEffect(() => { setBuildingDepthInput(buildingDepth.toLocaleString('pt-BR')); }, [buildingDepth]);
  useEffect(() => { setBuildingHeightInput(buildingHeight.toLocaleString('pt-BR')); }, [buildingHeight]);

  const [numCols, setNumCols] = useState(4);
  const [numRows, setNumRows] = useState(4);
  const [standardCaptorHeight, setStandardCaptorHeight] = useState(0.6);
  const [heightOverrides, setHeightOverrides] = useState<Record<string, number>>({});
  const [standardCaptorHeightInput, setStandardCaptorHeightInput] = useState<string>(() => (0.6).toLocaleString('pt-BR'));
  const [heightOverrideInputs, setHeightOverrideInputs] = useState<Record<string, string>>({});
  
  const [selectedCaptorIds, setSelectedCaptorIds] = useState<Set<string>>(new Set());

  // ---- IA parameters (controlled for embedded panel) ----
  const [iaOneParams, setIaOneParams] = useState<IAOneParams>({
    mastHeight: 15,
    showObject: true,
    objectWidth: 5,
    objectHeight: 5,
    objectOffsetX: 7.5,
    equipotentialDistance: 5,
    sliderMin: -20,
    sliderMax: 20,
  });
  const [iaOneComputed, setIaOneComputed] = useState<{ protectionRadius?: number; lengthL?: number; requiredSafetyDistance?: number } | null>(null);

  const [iaTwoParams, setIaTwoParams] = useState<IATwoParams>({
    mastHeight: 2.5,
    distance: 7,
    showObject: true,
    objectWidth: 2,
    objectHeight: 2.15,
    objectDepth: 2,
    objectOffsetX: 0,
    conductorLengthL: 2,
    sliderMin: -10,
    sliderMax: 10,
  });
  const [iaTwoComputed, setIaTwoComputed] = useState<{ protectionRadius1?: number; protectionRadius2?: number } | null>(null);
  
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [planDimensions, setPlanDimensions] = useState<Dimension[]>([]);
  const [selectedDimensionId, setSelectedDimensionId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string>('');
  // Dev helpers: removidos painel/botão de Logs
  const isDev = import.meta.env.DEV;

  // ——— Dados para carimbo da prancha técnica (etapa 5) ———
  const [titleClient, setTitleClient] = useState<string>('Residencial Multifamiliar');
  const [titleProject, setTitleProject] = useState<string>('SPDA - Detalhes Executivos');
  const [titleSite, setTitleSite] = useState<string>('Joinville/SC'); // Cidade/UF
  const [titleResponsible, setTitleResponsible] = useState<string>('Júlio Certo');
  const [titleCrea, setTitleCrea] = useState<string>('SP - 123456789/D');
  const [titleRevision, setTitleRevision] = useState<string>('0');
  const [titleSheet, setTitleSheet] = useState<string>('1/1');

  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  // Parâmetros do eletrodo perimetral (aba 5)
  const electrodeOffset = 1; // m
  const electrodeDepth = 0.5; // m
  const electrodeWidth = useMemo(() => buildingWidth + 2 * electrodeOffset, [buildingWidth]);
  const electrodeDepthDim = useMemo(() => buildingDepth + 2 * electrodeOffset, [buildingDepth]);
  const electrodePerimeter = useMemo(() => 2 * (electrodeWidth + electrodeDepthDim), [electrodeWidth, electrodeDepthDim]);
  const electrodeArea = useMemo(() => electrodeWidth * electrodeDepthDim, [electrodeWidth, electrodeDepthDim]);
  const electrodeEquivalentRadius = useMemo(() => Math.sqrt(electrodeArea / Math.PI), [electrodeArea]);
  // Comparação com raio equivalente mínimo (conforme quando calc ≥ min)
  const [minEquivalentRadius, setMinEquivalentRadius] = useState<number>(5);
  const [minEquivalentRadiusInput, setMinEquivalentRadiusInput] = useState<string>(() => (5).toLocaleString('pt-BR'));
  const radiusMeetsNorm = useMemo(() => electrodeEquivalentRadius >= minEquivalentRadius, [electrodeEquivalentRadius, minEquivalentRadius]);
  useEffect(() => { setMinEquivalentRadiusInput(minEquivalentRadius.toLocaleString('pt-BR')); }, [minEquivalentRadius]);
  // Campos normativos para verificação de suficiência (NBR 5419-3)
  const [soilResistivity, setSoilResistivity] = useState<number>(100); // ρ (Ω·m)
  const [targetResistance, setTargetResistance] = useState<number>(10); // R_target (Ω)
  const [soilResistivityInput, setSoilResistivityInput] = useState<string>(() => (100).toLocaleString('pt-BR'));
  const [targetResistanceInput, setTargetResistanceInput] = useState<string>(() => (10).toLocaleString('pt-BR'));
  useEffect(() => { setSoilResistivityInput(soilResistivity.toLocaleString('pt-BR')); }, [soilResistivity]);
  useEffect(() => { setTargetResistanceInput(targetResistance.toLocaleString('pt-BR')); }, [targetResistance]);
  // Modelo simplificado: anel como condutor circular enterrado a profundidade h
  const ringResistance = useMemo(() => {
    const r = Math.max(electrodeEquivalentRadius, 0.001);
    const h = Math.max(electrodeDepth, 0.01);
    const term = Math.log((8 * r) / h) - 2; // aproximação clássica para anel/círculo
    const base = soilResistivity / (2 * Math.PI * r);
    const R = base * term;
    return Math.max(R, 0);
  }, [soilResistivity, electrodeEquivalentRadius, electrodeDepth]);
  const ringMeetsTarget = useMemo(() => ringResistance <= targetResistance, [ringResistance, targetResistance]);
  // Parâmetros editáveis das hastes verticais
  const [rodLength, setRodLength] = useState<number>(2.4);
  const [rodDiameter, setRodDiameter] = useState<number>(0.016);
  const [rodLengthInput, setRodLengthInput] = useState<string>(() => (2.4).toLocaleString('pt-BR'));
  const [rodDiameterInput, setRodDiameterInput] = useState<string>(() => (0.016).toLocaleString('pt-BR'));
  useEffect(() => { setRodLengthInput(rodLength.toLocaleString('pt-BR')); }, [rodLength]);
  useEffect(() => { setRodDiameterInput(rodDiameter.toLocaleString('pt-BR')); }, [rodDiameter]);
  const [rodsXCount, setRodsXCount] = useState<number>(0);
  const [rodsYCount, setRodsYCount] = useState<number>(0);
const [downConductors, setDownConductors] = useState<number>(6);
// Entrada livre para descidas: não formatar enquanto digita
const [downConductorsInput, setDownConductorsInput] = useState<string>(() => (6).toLocaleString('pt-BR'));
useEffect(() => {
  // Sincroniza visual com estado numérico quando este muda por lógica interna
  setDownConductorsInput(downConductors > 0 ? downConductors.toLocaleString('pt-BR') : '');
}, [downConductors]);
  const [syncWithDownConductors, setSyncWithDownConductors] = useState<boolean>(false);
  // Escolha de complementação
  const [supplementChoice, setSupplementChoice] = useState<'vertical' | 'horizontal'>('vertical');
  // Recomendações de eletrodos complementares
  const singleRodResistance = useMemo(() => {
    const L = Math.max(rodLength, 0.1);
    const d = Math.max(rodDiameter, 0.001);
    const term = Math.log((8 * L) / d) - 1;
    return (soilResistivity / (2 * Math.PI * L)) * Math.max(term, 0.1);
  }, [soilResistivity, rodLength, rodDiameter]);
  const rodsRequired = useMemo(() => {
    if (ringMeetsTarget) return 0;
    const denom = (1 / targetResistance) - (1 / Math.max(ringResistance, 1e-6));
    if (denom <= 0) return 0;
    const n = Math.ceil(singleRodResistance * denom);
    return Math.max(n, 0);
  }, [ringMeetsTarget, targetResistance, ringResistance, singleRodResistance]);
  const horizontalLengthRequired = useMemo(() => {
    if (ringMeetsTarget) return 0;
    const denom = (1 / targetResistance) - (1 / Math.max(ringResistance, 1e-6));
    if (denom <= 0) return 0;
    // Aproximação para condutor horizontal enterrado: R_h ≈ ρ / (2π L)
    const Lreq = soilResistivity / (2 * Math.PI * denom);
    return Math.max(Lreq, 0);
  }, [ringMeetsTarget, targetResistance, ringResistance, soilResistivity]);

  // Sincroniza X/Y com número de descidas (estimado) quando habilitado
  useEffect(() => {
    if (!syncWithDownConductors) return;
    const n = Math.max(4, Math.floor(downConductors || 0));
    const remainder = n - 4; // cantos já garantidos
    const perSide = Math.max(0, Math.floor(remainder / 4));
    setRodsXCount(perSide);
    setRodsYCount(perSide);
  }, [syncWithDownConductors, downConductors]);

  // Descidas: recomendação por NP (NBR 5419/IEC 62305 — espaçamento máximo típico)
  const downConductorSpacing = useMemo(() => {
    switch (level) {
      case ProtectionLevel.I: return 10; // m
      case ProtectionLevel.II: return 15; // m
      case ProtectionLevel.III:
      case ProtectionLevel.IV:
      default: return 20; // m
    }
  }, [level]);
  const perimeter = useMemo(() => 2 * (buildingWidth + buildingDepth), [buildingWidth, buildingDepth]);
  const recommendedDownConductors = useMemo(() => Math.max(4, Math.ceil(perimeter / downConductorSpacing)), [perimeter, downConductorSpacing]);
  const effectiveDownConductors = useMemo(() => Math.max(4, Math.floor(downConductors || recommendedDownConductors)), [downConductors, recommendedDownConductors]);

  // Posições persistentes das descidas (para não perder ao trocar de abas)
  const [downConductorsPositions, setDownConductorsPositions] = useState<{ x: number; y: number }[] | null>(null);

  const sphereRadius = useMemo(() => SPHERE_RADII[level], [level]);
  const maxTotalHeight = useMemo(() => sphereRadius * 2, [sphereRadius]);
  
  const [captorHeightError, setCaptorHeightError] = useState('');

  // --- Independent ViewBoxes for Plan and Elevation (no cross-zoom) ---
  const [planViewBox, setPlanViewBox] = useState<ViewBox>({ x: -62.5, y: -62.5, width: 125, height: 125 });
  const [elevationViewBox, setElevationViewBox] = useState<ViewBox>({ x: -62.5, y: -62.5, width: 125, height: 125 });

  const getInitialPlanViewBox = useCallback((): ViewBox => {
      const PADDING = 1.25;
      if (buildingWidth <= 0 || buildingDepth <= 0) {
          return { x: -50, y: -50, width: 100, height: 100 };
      }
      const x_offset = -buildingWidth / 2;
      const y_offset = -buildingDepth / 2;
      let minX = x_offset;
      let maxX = x_offset + buildingWidth;
      let minY = y_offset;
      let maxY = y_offset + buildingDepth;

      const includeZones = !isDimensionTab && !isDescidasTab && !isDistanciaSegurancaTab && !isDPSsTab && !isPranchaTab && !isResultadosTab;
      const captorsForPlan = protectionData?.captors ?? [];
      if (includeZones && captorsForPlan.length > 0) {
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
  }, [buildingWidth, buildingDepth, isDimensionTab, isDescidasTab, isDistanciaSegurancaTab, isDPSsTab, isPranchaTab, isResultadosTab]);

  useEffect(() => {
    // Reset plan viewbox when building dimensions change significantly
    setPlanViewBox(getInitialPlanViewBox());
  }, [getInitialPlanViewBox]);

  // Fit ao mudar de aba (janela): centraliza e ajusta zoom para conteúdo
  useEffect(() => {
    setPlanViewBox(getInitialPlanViewBox());
  }, [activeTab, getInitialPlanViewBox]);

  // Removidos pings e captura de logs para simplificar UI em dev


  const captors = useMemo<Captor[]>(() => {
    const newCaptors: Captor[] = [];
    const total = Math.max(1, numCols) * Math.max(1, numRows);

    // Distribuição especial para 6 captores conforme o desenho:
    // Cantos (4) + centros das bordas superior e inferior (2).
    if (total === 6 && numCols >= 2 && numRows >= 2) {
      const W = Math.max(0, buildingWidth);
      const D = Math.max(0, buildingDepth);
      const positions: Array<{ id: string; x: number; y: number }> = [
        { id: 'canto-nw', x: 0, y: D },
        { id: 'meio-n', x: W / 2, y: D },
        { id: 'canto-ne', x: W, y: D },
        { id: 'canto-sw', x: 0, y: 0 },
        { id: 'meio-s', x: W / 2, y: 0 },
        { id: 'canto-se', x: W, y: 0 },
      ];
      positions.forEach((p) => {
        const h = heightOverrides[p.id] ?? standardCaptorHeight;
        newCaptors.push({ id: p.id, x: p.x, y: p.y, h });
      });
      return newCaptors;
    }

    // Padrão: grade uniforme por nº de colunas/linhas
    if (numCols > 1 && numRows > 1) {
      for (let i = 0; i < numRows; i++) {
        for (let j = 0; j < numCols; j++) {
          const id = `${i}-${j}`;
          const x = j * (buildingWidth / (numCols - 1));
          const y = i * (buildingDepth / (numRows - 1));
          const h = heightOverrides[id] ?? standardCaptorHeight;
          newCaptors.push({ id, x, y, h });
        }
      }
    } else {
      for (let i = 0; i < numRows; i++) {
        for (let j = 0; j < numCols; j++) {
          const id = `${i}-${j}`;
          const x = numCols === 1 ? buildingWidth / 2 : j * (buildingWidth / (numCols - 1));
          const y = numRows === 1 ? buildingDepth / 2 : i * (buildingDepth / (numRows - 1));
          const h = heightOverrides[id] ?? standardCaptorHeight;
          newCaptors.push({ id, x, y, h });
        }
      }
    }
    return newCaptors;
  }, [numRows, numCols, buildingWidth, buildingDepth, standardCaptorHeight, heightOverrides]);
  
  const selectedCaptors = useMemo(() => 
    captors.filter(c => selectedCaptorIds.has(c.id))
           .sort((a,b) => a.id.localeCompare(b.id)),
  [captors, selectedCaptorIds]);

  // Sincroniza rascunhos de alturas individuais com alterações externas
  useEffect(() => {
    setHeightOverrideInputs(prev => {
      const next = { ...prev };
      selectedCaptors.forEach((c) => {
        const h = heightOverrides[c.id] ?? standardCaptorHeight;
        if (!(c.id in next)) {
          next[c.id] = h.toLocaleString('pt-BR');
        }
      });
      return next;
    });
  }, [selectedCaptors, heightOverrides, standardCaptorHeight]);

  const handleHeightOverride = (id: string, value: number) => {
    setHeightOverrides(prev => ({...prev, [id]: value}));
  };
  
  const handleCaptorSelection = (id: string) => {
    if (isMeasuring) return;
    setSelectedCaptorIds(prev => {
        const newSelection = new Set(prev);
        if (newSelection.has(id)) {
            newSelection.delete(id);
        } else {
            newSelection.add(id);
        }
        return newSelection;
    });
  };
  
  const toggleMeasurementMode = () => {
    setIsMeasuring(prev => !prev);
    setSelectedCaptorIds(new Set());
    setSelectedDimensionId(null);
  };

  const addPlanDimension = (p1: Point, p2: Point) => {
    const distance = Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
    const newDimension: Dimension = {
      id: `dim-${Date.now()}`,
      p1,
      p2,
      distance,
    };
    setPlanDimensions(prev => [...prev, newDimension]);
  };

  const clearPlanDimensions = () => {
    setPlanDimensions([]);
    setSelectedDimensionId(null);
  };

  useEffect(() => {
    const hasError = captors.some(c => c.h + buildingHeight > maxTotalHeight);
    const expectedCaptorError = hasError ? `Altura total deve ser <= 2R (${maxTotalHeight.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}m)` : '';
    if (captorHeightError !== expectedCaptorError) {
      setCaptorHeightError(expectedCaptorError);
    }
  }, [captors, buildingHeight, maxTotalHeight, captorHeightError]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDimensionId) {
            setPlanDimensions(prev => prev.filter(d => d.id !== selectedDimensionId));
            setSelectedDimensionId(null);
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedDimensionId]);

  const calculation = useMemo(() => {
    const R = sphereRadius;
    if (captors.length === 0) {
        return { 
            protectionData: { captors: [], connections: [] }, 
            errorMessage: 'Corrija os erros ou adicione um captor.',
            hasUnprotectedZones: false,
        };
    }
    const protectionCaptors = captors.map(c => {
        const h_total = c.h + buildingHeight;
        const individual_rp_ground = Math.sqrt(h_total * (2 * R - h_total));
        const individual_rp_roof = Math.sqrt(c.h * (2 * R - c.h));
        return { ...c, h_total, rp: individual_rp_ground, rp_roof: individual_rp_roof };
    });
    const firstRowY = protectionCaptors.length > 0 ? protectionCaptors[0].y : undefined;
    const firstRowCaptors = firstRowY !== undefined 
        ? protectionCaptors.filter(c => c.y === firstRowY).sort((a, b) => a.x - b.x)
        : [];
    const connections = [];
    for (let i = 0; i < firstRowCaptors.length - 1; i++) {
        const c1 = firstRowCaptors[i];
        const c2 = firstRowCaptors[i+1];
        const d = c2.x - c1.x;
        const h_c1 = c1.h;
        const h_c2 = c2.h;
        const conditionTerm = R ** 2 - (d / 2) ** 2 - ((h_c1 - h_c2) / 2) ** 2;
        let hp = null;
        if (conditionTerm >= 0) {
             const hp_from_roof = (h_c1 + h_c2) / 2 + Math.sqrt(conditionTerm) - R;
             hp = buildingHeight + hp_from_roof;
        }
        connections.push({ id: `${c1.id}-${c2.id}`, hp });
    }

    let isUnprotected = false;
    // Check for unprotected zones based on the rolling sphere method between a 2x2 captor grid.
    if (numCols > 1 && numRows > 1) {
        const colSpacing = buildingWidth / (numCols - 1);
        const rowSpacing = buildingDepth / (numRows - 1);
        // Distance from the center of a grid cell to any of its 4 corner captors.
        // This is the most vulnerable point.
        const distanceToCellCenter = Math.sqrt(Math.pow(colSpacing / 2, 2) + Math.pow(rowSpacing / 2, 2));

        // For simplicity, we check against the standard captor height's protection radius.
        // This is a good approximation that covers the default case and uniform height adjustments.
        const h = standardCaptorHeight;
        if (h > 0 && (2 * R - h) > 0) {
            const rp_roof = Math.sqrt(h * (2 * R - h));
            // If the distance to the center is greater than the protection radius, the sphere "touches" the roof.
            if (distanceToCellCenter > rp_roof) {
                isUnprotected = true;
            }
        } else {
            // A captor with zero or negative height offers no protection area.
            isUnprotected = true;
        }
    }

    return { 
        protectionData: { captors: protectionCaptors, connections }, 
        errorMessage: null,
        hasUnprotectedZones: isUnprotected
    };
  }, [sphereRadius, buildingHeight, captors, captorHeightError, numCols, numRows, buildingWidth, buildingDepth, standardCaptorHeight]);
  
  const { protectionData, hasUnprotectedZones } = calculation;

  const handleGenerateReport = () => {
    const data = generateReportData({
      level,
      buildingWidth,
      buildingHeight,
      buildingDepth,
      numCols,
      numRows,
      captors,
    });
    setReportData(data);
    setIsReportModalOpen(true);
  };

  const handleExportDxf = useCallback(async () => {
    try {
      setExportStatus('Gerando DXF...');
      const blob = createDxfBlob({
        buildingWidth,
        buildingDepth,
        protectionData,
        planDimensions,
      });
      const method = await downloadDxfBlob(blob, 'projeto_spda.dxf');
      setExportStatus(method === 'picker' ? 'DXF salvo com sucesso.' : 'DXF baixado com sucesso.');
      setTimeout(() => setExportStatus(''), 4000);
    } catch (err) {
      console.error('DXF export failed:', err);
      setExportStatus('Falha ao gerar/baixar DXF. Verifique o console.');
    }
  }, [buildingWidth, buildingDepth, protectionData, planDimensions]);

  const handleExportDxfDirect = useCallback(async () => {
    try {
      setExportStatus('Gerando DXF (download direto)...');
      const blob = createDxfBlob({
        buildingWidth,
        buildingDepth,
        protectionData,
        planDimensions,
      });
      await downloadDxfBlobLinkOnly(blob, 'projeto_spda.dxf');
      setExportStatus('DXF baixado com sucesso.');
      setTimeout(() => setExportStatus(''), 4000);
    } catch (err) {
      console.error('DXF direct export failed:', err);
      setExportStatus('Falha ao baixar DXF. Verifique o console.');
    }
  }, [buildingWidth, buildingDepth, protectionData, planDimensions]);

  const handleExportVectorPdf = useCallback(async () => {
    try {
      setExportStatus('Gerando PDF vetorial...');
      await downloadVectorPdf({
        buildingWidth,
        buildingDepth,
        protectionData,
        // Use processed captors (com rp_roof) para desenhar zonas
        captors: protectionData?.captors,
        electrodeOffset,
        fileName: 'projeto_spda_vetorial.pdf',
      });
      setExportStatus('PDF vetorial baixado com sucesso.');
      setTimeout(() => setExportStatus(''), 4000);
    } catch (err) {
      console.error('Vector PDF export failed:', err);
      setExportStatus('Falha ao gerar/baixar PDF vetorial. Verifique o console.');
    }
  }, [buildingWidth, buildingDepth, protectionData, electrodeOffset]);

  // Disparo automático via querystring: ?auto=report | ?auto=dxf | ?auto=pdf
  const [autoTriggered, setAutoTriggered] = useState(false);
  useEffect(() => {
    if (autoTriggered) return;
    try {
      const params = new URLSearchParams(window.location.search || '');
      const auto = (params.get('auto') || '').toLowerCase();
      if (!auto) return;
      setAutoTriggered(true);
      if (auto === 'report') {
        handleGenerateReport();
      } else if (auto === 'dxf') {
        // Para acionamento automático, usar download direto por link (maior compatibilidade)
        // Pequeno atraso para garantir que o React tenha montado tudo
        setTimeout(() => {
          handleExportDxfDirect();
        }, 300);
      } else if (auto === 'pdf') {
        handleExportVectorPdf();
      }
    } catch (err) {
      console.warn('Falha ao processar auto ação por querystring:', err);
    }
  }, [autoTriggered, handleExportVectorPdf, handleExportDxfDirect]);
  
  return (
    <>
  <main className="h-screen overflow-hidden bg-transparent text-slate-200 font-sans">

      <div className={"h-full w-full max-w-[1920px] mx-auto grid grid-cols-1 " + (isPranchaTab ? "lg:grid-cols-1" : "lg:grid-cols-[380px_1fr]") + " gap-4 p-4"}>
        {!isPranchaTab && (
        <aside className="h-full flex flex-col gap-4 overflow-hidden pr-2 text-sm">
          <header>
            <div className="flex items-center gap-2">
              <button
                aria-label="Aba anterior"
                onClick={goPrevTab}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50"
                disabled={activeTab === 0}
              >
                ←
              </button>
              <LightningIcon className="w-5 h-5 text-yellow-400" />
              <h1 className="step-title text-xl font-bold flex items-center gap-2">
                <span>SPDA</span>
                <span>-</span>
                <span className="whitespace-nowrap">{(TABS[activeTab] || '').replace(/^IA:\s*/, '')}</span>
                <span>-</span>
                {etapaIndex >= 0 && (
                  <span>{etapaIndex + 1}/{ETAPAS.length}</span>
                )}
              </h1>
              <div className="flex-1" />
              <button
                aria-label="Próxima aba"
                onClick={goNextTab}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50"
                disabled={activeTab === TABS.length - 1}
              >
                →
              </button>
            </div>
          </header>
          <div className="flex-grow flex flex-col gap-4">
            {/* Cabeçalho restaurado na sidebar */}

            {hasUnprotectedZones && (
              <div className="bg-fuchsia-900/50 border border-fuchsia-600 p-3 rounded-lg flex items-center gap-3">
                <WarningIcon className="w-8 h-8 text-fuchsia-300 flex-shrink-0" />
                <p className="text-sm font-semibold text-fuchsia-200">
                    Alerta: Zonas desprotegidas detectadas! Aumente a altura dos captores ou adicione mais para cobrir as áreas em vermelho.
                </p>
              </div>
            )}

            {isAITab && (
              <IAParametersPanel
                mode={TABS[activeTab] === 'IA: 1 Mastro' ? 'one' : 'two'}
                one={TABS[activeTab] === 'IA: 1 Mastro' ? iaOneParams : undefined}
                two={TABS[activeTab] === 'IA: 2 Mastros' ? iaTwoParams : undefined}
                onChange={(next) => {
                  if (TABS[activeTab] === 'IA: 1 Mastro') {
                    setIaOneParams((prev) => ({ ...prev, ...next } as IAOneParams));
                  } else {
                    setIaTwoParams((prev) => ({ ...prev, ...next } as IATwoParams));
                  }
                }}
                protectionLevel={level}
                computedOne={TABS[activeTab] === 'IA: 1 Mastro' ? iaOneComputed : undefined}
                onGenerateReport={handleGenerateReport}
              />
            )}

            {isDimensionTab ? (
              <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
                {!isAterramentoTab && (
                  <h2 className="text-base font-semibold text-sky-400 mb-4 border-b border-slate-700 pb-2">Parâmetros de Entrada</h2>
                )}
                {!isAterramentoTab ? (
                  <>
                    <div className="mb-4">
                      <label htmlFor="protectionLevel" className="block text-xs font-medium text-slate-300 mb-1">Nível de Proteção</label>
                      <select id="protectionLevel" value={level} onChange={(e) => setLevel(e.target.value as ProtectionLevel)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition">
                        <option value="I">{`Nível I (R = ${SPHERE_RADII['I']}m)`}</option>
                        <option value="II">{`Nível II (R = ${SPHERE_RADII['II']}m)`}</option>
                        <option value="III">{`Nível III (R = ${SPHERE_RADII['III']}m)`}</option>
                        <option value="IV">{`Nível IV (R = ${SPHERE_RADII['IV']}m)`}</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="buildingWidth" className="text-slate-400 text-xs">Largura (m)</label>
                        <input id="buildingWidth" aria-label="Largura (m)" placeholder="Largura (m)" type="text" value={buildingWidthInput} onChange={(e) => { const v = e.target.value; setBuildingWidthInput(v); const n = parseLocaleNumber(v); if (n !== null) setBuildingWidth(n); }} onBlur={() => { const n = parseLocaleNumber(buildingWidthInput); setBuildingWidthInput((n ?? buildingWidth).toLocaleString('pt-BR')); }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="buildingDepth" className="text-slate-400 text-xs">Profundidade (m)</label>
                        <input id="buildingDepth" aria-label="Profundidade (m)" placeholder="Profundidade (m)" type="text" value={buildingDepthInput} onChange={(e) => { const v = e.target.value; setBuildingDepthInput(v); const n = parseLocaleNumber(v); if (n !== null) setBuildingDepth(n); }} onBlur={() => { const n = parseLocaleNumber(buildingDepthInput); setBuildingDepthInput((n ?? buildingDepth).toLocaleString('pt-BR')); }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="buildingHeight" className="text-slate-400 text-xs">Altura (m)</label>
                        <input id="buildingHeight" aria-label="Altura (m)" placeholder="Altura (m)" type="text" value={buildingHeightInput} onChange={(e) => { const v = e.target.value; setBuildingHeightInput(v); const n = parseLocaleNumber(v); if (n !== null) setBuildingHeight(n); }} onBlur={() => { const n = parseLocaleNumber(buildingHeightInput); setBuildingHeightInput((n ?? buildingHeight).toLocaleString('pt-BR')); }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm" />
                      </div>
                    </div>
                  </>
                ) : null}
                {isAterramentoTab && (
                  <div className="mt-4 bg-slate-900/50 border border-slate-700 rounded-lg p-3 space-y-2">
                    <h3 className="text-sm font-semibold text-green-400">Eletrodo de Aterramento (Anel Perimetral)</h3>
                    <p className="text-xs text-slate-300">Afastado 1,0 m do perímetro e enterrado 0,5 m.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="bg-slate-800/50 rounded p-2">
                        <span className="block text-slate-400">R_eq(calc)</span>
                        <span className="block text-white font-semibold">{electrodeEquivalentRadius.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m</span>
                        <div className="mt-2 text-[11px] text-slate-300">
                          <span className="block">Perímetro: {electrodePerimeter.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m</span>
                          <span className="block">Área: {electrodeArea.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²</span>
                        </div>
                      </div>
                      <div className={`rounded p-2 ${radiusMeetsNorm ? 'bg-green-900/30 border border-green-700/50' : 'bg-red-900/30 border border-red-700/50'}`}>
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <label className="text-slate-300 truncate" htmlFor="minEqRadius">R_eq(min) (m)</label>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${radiusMeetsNorm ? 'border-emerald-500 text-emerald-400 bg-emerald-900/20' : 'border-rose-500 text-rose-400 bg-rose-900/20'}`}>{radiusMeetsNorm ? 'Atende a norma' : 'Não atende a norma'}</span>
                        </div>
                        <input id="minEqRadius" type="text" value={minEquivalentRadiusInput}
                          onChange={(e) => { const v = e.target.value; setMinEquivalentRadiusInput(v); const n = parseLocaleNumber(v); if (n !== null) setMinEquivalentRadius(n); }}
                          onBlur={() => { const n = parseLocaleNumber(minEquivalentRadiusInput); setMinEquivalentRadiusInput((n ?? minEquivalentRadius).toLocaleString('pt-BR')); }}
                          className="mt-2 w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-white text-xs" placeholder="Ex.: 5,0" />
                        <span className="block text-slate-400 text-[11px] mt-2">Regra: calc ≥ min</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mt-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-slate-400 whitespace-nowrap" htmlFor="soilResistivityInput">ρ solo (Ω·m)</label>
                        <input id="soilResistivityInput" aria-label="ρ (Ω·m)" placeholder="Ex.: 100,0" type="text" value={soilResistivityInput}
                          onChange={(e) => { const v = e.target.value; setSoilResistivityInput(v); const n = parseLocaleNumber(v); if (n !== null) setSoilResistivity(n); }}
                          onBlur={() => { const n = parseLocaleNumber(soilResistivityInput); setSoilResistivityInput((n ?? soilResistivity).toLocaleString('pt-BR')); }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-xs" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-slate-400" htmlFor="targetResistanceInput">R_target (Ω)</label>
                        <input id="targetResistanceInput" aria-label="R_target (Ω)" placeholder="Ex.: 10,0" type="text" value={targetResistanceInput}
                          onChange={(e) => { const v = e.target.value; setTargetResistanceInput(v); const n = parseLocaleNumber(v); if (n !== null) setTargetResistance(n); }}
                          onBlur={() => { const n = parseLocaleNumber(targetResistanceInput); setTargetResistanceInput((n ?? targetResistance).toLocaleString('pt-BR')); }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-xs" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                      <div className="bg-slate-800/50 rounded p-2">
                        <span className="block text-slate-400">R_anel estimado</span>
                        <span className="block text-white font-semibold">{ringResistance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Ω</span>
                      </div>
                      <div className={`rounded p-2 ${ringMeetsTarget ? 'bg-green-900/30 border border-green-700/50' : 'bg-red-900/30 border border-red-700/50'}`}>
                        <span className="block text-slate-400">Suficiência vs R_target</span>
                        <span className={`block font-semibold ${ringMeetsTarget ? 'text-green-400' : 'text-red-400'}`}>{ringMeetsTarget ? 'Anel atende' : 'Anel não atende'}</span>
                      </div>
                    </div>
                    {!ringMeetsTarget && (
                      <div className="mt-3 bg-slate-800/40 border border-slate-700 rounded-lg p-3 space-y-2">
                        <h4 className="text-xs font-semibold text-sky-400">Eletrodos complementares (opções)</h4>
                        <div className="flex items-center gap-4 text-xs">
                          <label className="flex items-center gap-1">
                            <input type="radio" name="supplement" checked={supplementChoice==='vertical'} onChange={()=>setSupplementChoice('vertical')} />
                            Vertical (hastes)
                          </label>
                          <label className="flex items-center gap-1">
                            <input type="radio" name="supplement" checked={supplementChoice==='horizontal'} onChange={()=>setSupplementChoice('horizontal')} />
                            Horizontal (condutor)
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-slate-900/40 rounded p-2">
                            <span className="block text-slate-400">Hastes verticais</span>
                            <div className="grid grid-cols-2 gap-2 mt-1">
                              <div className="flex flex-col gap-1">
                                <label className="text-slate-400" htmlFor="rodLength">Comprimento L (m)</label>
                                <input id="rodLength" type="text" value={rodLengthInput}
                                  onChange={(e)=>{ const v = e.target.value; setRodLengthInput(v); const n = parseLocaleNumber(v); if (n !== null) setRodLength(n); }}
                                  onBlur={() => { const n = parseLocaleNumber(rodLengthInput); setRodLengthInput((n ?? rodLength).toLocaleString('pt-BR')); }}
                                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-white text-xs" placeholder="Ex.: 2,40" />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-slate-400" htmlFor="rodDiameter">Diâmetro d (m)</label>
                                <input id="rodDiameter" type="text" value={rodDiameterInput}
                                  onChange={(e)=>{ const v = e.target.value; setRodDiameterInput(v); const n = parseLocaleNumber(v); if (n !== null) setRodDiameter(n); }}
                                  onBlur={() => { const n = parseLocaleNumber(rodDiameterInput); setRodDiameterInput((n ?? rodDiameter).toLocaleString('pt-BR')); }}
                                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-white text-xs" placeholder="Ex.: 0,016" />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 mt-2">
                              <div className="flex flex-col gap-1">
                                <label className="text-slate-400" htmlFor="downConductors">Descidas (estimadas)</label>
                                <input id="downConductors" type="text" value={downConductorsInput}
                                  onChange={(e)=>{ setDownConductorsInput(e.target.value); }}
                                  onBlur={() => { const n = parseLocaleNumber(downConductorsInput); if (n === null) { setDownConductors(0); setDownConductorsInput(''); } else { const normalized = Math.max(0, Math.floor(n)); setDownConductors(normalized); setDownConductorsInput(normalized.toLocaleString('pt-BR')); } }}
                                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-white text-xs" />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-slate-400">Sincronizar X/Y com descidas</label>
                                <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                                  <input type="checkbox" checked={syncWithDownConductors} onChange={(e)=> setSyncWithDownConductors(e.target.checked)} />
                                  Automático
                                </label>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 mt-2">
                              <div className="flex flex-col gap-1">
                                <label className="text-slate-400" htmlFor="rodsXCount">Hastes em X (por lado)</label>
                                <input id="rodsXCount" type="text" value={rodsXCount} onChange={(e)=>{ const n = parseLocaleNumber(e.target.value); setRodsXCount(Math.max(0, Math.floor(n ?? 0))); }} disabled={syncWithDownConductors} className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-white text-xs disabled:opacity-60 disabled:cursor-not-allowed" />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-slate-400" htmlFor="rodsYCount">Hastes em Y (por lado)</label>
                                <input id="rodsYCount" type="text" value={rodsYCount} onChange={(e)=>{ const n = parseLocaleNumber(e.target.value); setRodsYCount(Math.max(0, Math.floor(n ?? 0))); }} disabled={syncWithDownConductors} className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-white text-xs disabled:opacity-60 disabled:cursor-not-allowed" />
                              </div>
                            </div>
                            {syncWithDownConductors && (
                              <span className="block text-[11px] text-slate-400">Distribuição automática: cantos garantidos; demais equidistantes por lado.</span>
                            )}
                            <span className="block text-slate-400">Haste única R ≈ {singleRodResistance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Ω</span>
                            <span className="block text-white font-semibold">Quantidade recomendada: {rodsRequired}</span>
                            <span className="block text-[11px] text-slate-400 mt-1">Considera espaçamento ≥ L e associação em paralelo.</span>
                          </div>
                          <div className="bg-slate-900/40 rounded p-2">
                            <span className="block text-slate-400">Condutor horizontal</span>
                            <span className="block text-slate-400">Modelo R_h ≈ ρ/(2π·L)</span>
                            <span className="block text-white font-semibold">Comprimento adicional: {horizontalLengthRequired.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m</span>
                            <span className="block text-[11px] text-slate-400 mt-1">Instalar em valas radiais/loop complementar, enterrado a ~0,5 m.</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-400">Equivalência em paralelo: R_total = 1 / (1/R_anel + N/R_haste + 1/R_horizontal). Recomendação calculada para atingir R_target considerando contribuições adicionais.</p>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400 mt-2">Nota técnica: a necessidade de eletrodo complementar depende de medições de resistência e da resistividade do solo (NBR 5419-3). Informe esses dados para recomendação detalhada.</p>
                  </div>
                )}
                {!isAterramentoTab && (
                  <div className="mt-4 bg-slate-900/50 border border-slate-700 rounded-lg p-3 space-y-2">
                    <h3 className="text-sm font-semibold text-sky-400">Dados para Carimbo (Prancha Técnica)</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-300">Cliente</span>
                        <input type="text" value={titleClient} onChange={(e)=>setTitleClient(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white" placeholder="Ex.: ACME Construções Ltda." />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-300">Obra / Projeto</span>
                        <input type="text" value={titleProject} onChange={(e)=>setTitleProject(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white" placeholder="Ex.: SPDA - Detalhes Executivos" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-300">Local (Cidade/UF)</span>
                        <input type="text" value={titleSite} onChange={(e)=>setTitleSite(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white" placeholder="Ex.: São Paulo/SP" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-300">Responsável Técnico</span>
                        <input type="text" value={titleResponsible} onChange={(e)=>setTitleResponsible(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white" placeholder="Ex.: João Silva" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-300">CREA</span>
                        <input type="text" value={titleCrea} onChange={(e)=>setTitleCrea(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white" placeholder="Ex.: CREA 123456" />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-300">Revisão</span>
                          <input type="text" value={titleRevision} onChange={(e)=>setTitleRevision(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white" placeholder="Ex.: 0" />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-300">Folha</span>
                          <input type="text" value={titleSheet} onChange={(e)=>setTitleSheet(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white" placeholder="Ex.: 1/1" />
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              isDesenhoTecnicoTab && (
                <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
                  <h2 className="text-base font-semibold text-sky-400 mb-4 border-b border-slate-700 pb-2">Parâmetros de Entrada</h2>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="protectionLevel" className="block text-xs font-medium text-slate-300 mb-1">Nível de Proteção</label>
                      <select id="protectionLevel" value={level} onChange={(e) => setLevel(e.target.value as ProtectionLevel)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition">
                        <option value="I">{`Nível I (R = ${SPHERE_RADII['I']}m)`}</option>
                        <option value="II">{`Nível II (R = ${SPHERE_RADII['II']}m)`}</option>
                        <option value="III">{`Nível III (R = ${SPHERE_RADII['III']}m)`}</option>
                        <option value="IV">{`Nível IV (R = ${SPHERE_RADII['IV']}m)`}</option>
                      </select>
                    </div>
                  </div>
                </div>
              )
            )}

            {!isDimensionTab && !isDescidasTab && !isAITab && (
            <div className="bg-slate-800/50 border border-slate-700/50 p-2 rounded-lg h-1/2 flex flex-col overflow-y-auto">
              <h2 className="text-base font-semibold text-yellow-400 mb-3 border-b border-slate-700 pb-2">Configuração dos Captores</h2>
              <div className='space-y-3'>
                <div className="grid grid-cols-2 gap-2">
                    <label className='flex flex-col text-xs font-medium text-slate-300'>
                        Nº de Colunas (eixo X)
                        <input type="text" value={numCols} onChange={(e) => { const n = parseLocaleNumber(e.target.value); setNumCols(Math.max(1, Math.round((n ?? 1)))); }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white" />
                    </label>
                     <label className='flex flex-col text-xs font-medium text-slate-300'>
                        Nº de Linhas (eixo Y)
                        <input type="text" value={numRows} onChange={(e) => { const n = parseLocaleNumber(e.target.value); setNumRows(Math.max(1, Math.round((n ?? 1)))); }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white" />
                    </label>
                </div>
                 <label className='flex flex-col text-xs font-medium text-slate-300'>
                    Altura Padrão dos Captores (h)
                    <input type="text" value={standardCaptorHeightInput} onChange={(e) => { const v = e.target.value; setStandardCaptorHeightInput(v); const n = parseLocaleNumber(v); if (n !== null) setStandardCaptorHeight(n); }} onBlur={() => { const n = parseLocaleNumber(standardCaptorHeightInput); setStandardCaptorHeightInput((n ?? standardCaptorHeight).toLocaleString('pt-BR')); }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white" placeholder="Ex.: 2,0" />
                </label>
              </div>

              <h3 className="text-sm font-semibold text-slate-300 mt-4 pt-3 border-t border-slate-700">Ajustes Individuais de Altura</h3>
              <div className="grid grid-cols-[auto_1fr_1fr_1.2fr] gap-x-2 gap-y-1 text-center text-xs text-slate-400 my-2 px-1">
                <span>ID</span>
                <span>X (m)</span>
                <span>Y (m)</span>
                <span>h (m)</span>
              </div>
              {selectedCaptors.length > 0 ? (
                selectedCaptors.map((captor) => (
                  <div key={captor.id} className="grid grid-cols-[auto_1fr_1fr_1.2fr] gap-2 items-center text-xs">
                    <span className="text-slate-400 text-center font-mono text-[10px] bg-slate-700/50 rounded px-1 py-0.5">{captor.id}</span>
                    <input type="text" readOnly value={Number(captor.x).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} className="w-full bg-slate-950/50 border border-slate-700/50 rounded-md px-2 py-1 text-slate-400 text-center" />
                    <input type="text" readOnly value={captor.y !== undefined ? Number(captor.y).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''} className="w-full bg-slate-950/50 border border-slate-700/50 rounded-md px-2 py-1 text-slate-400 text-center" />
                    <input type="text" value={heightOverrideInputs[captor.id] ?? (heightOverrides[captor.id] ?? standardCaptorHeight).toLocaleString('pt-BR')} onChange={e => { const v = e.target.value; setHeightOverrideInputs(prev => ({...prev, [captor.id]: v})); const n = parseLocaleNumber(v); if (n !== null) handleHeightOverride(captor.id, n); }} onBlur={() => { const v = heightOverrideInputs[captor.id] ?? ''; const n = parseLocaleNumber(v); const formatted = (n ?? (heightOverrides[captor.id] ?? standardCaptorHeight)).toLocaleString('pt-BR'); setHeightOverrideInputs(prev => ({...prev, [captor.id]: formatted})); }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-white text-center" placeholder="Ex.: 2,0" />
                  </div>
                ))
              ) : null}
              {captorHeightError && <p className="text-xs text-red-400 mt-2">{captorHeightError}</p>}
            </div>
            )}

            {!isDimensionTab && isDescidasTab && (
              <div className="bg-slate-800/50 border border-slate-700/50 p-2 rounded-lg h-1/2 flex flex-col overflow-y-auto">
                <h2 className="text-base font-semibold text-emerald-400 mb-3 border-b border-slate-700 pb-2">Descidas do SPDA</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-900/40 rounded p-2">
                    <span className="block text-slate-400">Nível de Proteção (NP)</span>
                    <span className="block text-white font-semibold">Nível {level}</span>
                    <span className="block text-slate-400 mt-2">Espaçamento alvo</span>
                    <span className="block text-white font-semibold">{downConductorSpacing.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m</span>
                  </div>
                  <div className="bg-slate-900/40 rounded p-2">
                    <span className="block text-slate-400">Perímetro da edificação</span>
                    <span className="block text-white font-semibold">{perimeter.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m</span>
                    <span className="block text-slate-400 mt-2">Descidas recomendadas</span>
                    <span className="block text-white font-semibold">{recommendedDownConductors.toLocaleString('pt-BR')}</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-xs">
                  <label className="flex flex-col font-medium text-slate-300">
                    Descidas (definidas)
                    <input type="text" value={downConductorsInput} onChange={(e)=> { setDownConductorsInput(e.target.value); }} onBlur={() => { const n = parseLocaleNumber(downConductorsInput); if (n === null) { setDownConductors(0); setDownConductorsInput(''); } else { const normalized = Math.max(4, Math.floor(n)); setDownConductors(normalized); setDownConductorsInput(normalized.toLocaleString('pt-BR')); } }} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white" />
                    <span className="text-[11px] text-slate-400 mt-1">Mínimo 4 (quinas). Se vazio, usa recomendação por NP.</span>
                  </label>
                  <div className="flex flex-col justify-center">
                    <span className="text-slate-400">Distribuição</span>
                    <span className="text-white font-semibold">Cantos + equidistantes por lado</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">Referência prática NBR 5419/IEC 62305: espaçamentos máximos típicos de descidas por NP — I: 10 m; II: 15 m; III/IV: 20 m.</p>
              </div>
            )}


            {isResultadosTab && (
              <div className="mt-auto pt-2 space-y-2">
                <button onClick={handleGenerateReport} className="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 px-4 rounded-lg shadow-lg shadow-sky-600/30 transition">
                  Finalizar e Gerar Relatório
                </button>
                <button 
                  onClick={handleExportDxf} 
                  className="w-full flex items-center justify-center gap-2 bg-slate-600 hover:bg-slate-500 text-white font-bold py-3 px-4 rounded-lg transition"
                >
                  <DownloadIcon className="w-5 h-5" />
                  Exportar para DXF (AutoCAD)
                </button>
                {exportStatus && (
                  <p className="text-xs text-slate-400 text-center">{exportStatus}</p>
                )}
              </div>
            )}
          </div>
        </aside>
        )}
        
        <div className="flex flex-col gap-4 h-full min-h-0">
          {isPranchaTab ? (
            <TechnicalSheet
              level={level}
              buildingWidth={buildingWidth}
              buildingDepth={buildingDepth}
              buildingHeight={buildingHeight}
              captors={captors}
              protectionData={protectionData}
              effectiveDownConductors={effectiveDownConductors}
              electrodeOffset={electrodeOffset}
              electrodeDepth={electrodeDepth}
              rodsRequired={rodsRequired}
              rodsXCount={rodsXCount}
              rodsYCount={rodsYCount}
              horizontalLengthRequired={horizontalLengthRequired}
              onExportDxf={handleExportDxf}
              onExportDxfDirect={handleExportDxfDirect}
              onExportVectorPdf={handleExportVectorPdf}
              exportStatus={exportStatus}
              // Carimbo
              clientName={titleClient}
              projectName={titleProject}
              siteName={titleSite}
              responsibleName={titleResponsible}
              responsibleCrea={titleCrea}
              revision={titleRevision}
              sheetNumber={titleSheet}
              // Navegar discretamente
              onBack={goPrevTab}
              // Persistência das descidas compartilhada com a prancha técnica
              downConductorsPositions={downConductorsPositions}
              onDownConductorsPositionsChange={setDownConductorsPositions}
              // Cotas medidas nas etapas 1–4
              initialPlanDimensions={planDimensions}
            />
          ) : isAITab ? (
            <div className="w-full h-full">
              {TABS[activeTab] === 'IA: 1 Mastro' ? (
                <GoogleAiOneMastro
                  onBack={goPrevTab}
                  onNext={goNextTab}
                  protectionLevel={level}
                  stepLabel={TABS[activeTab]}
                  stepNumber={activeTab + 1}
                  // Controlled values from left panel
                  mastHeight={iaOneParams.mastHeight}
                  showObject={iaOneParams.showObject}
                  objectWidth={iaOneParams.objectWidth}
                  objectHeight={iaOneParams.objectHeight}
                  objectOffsetX={iaOneParams.objectOffsetX}
                  equipotentialDistance={iaOneParams.equipotentialDistance}
                  hideLeftPanel={true}
                  onDataChange={(data) => {
                    setIaOneComputed((prev) => {
                      const next = {
                        protectionRadius: data.protectionRadius,
                        lengthL: (data as any).lengthL,
                        requiredSafetyDistance: (data as any).requiredSafetyDistance,
                      };
                      const same =
                        prev?.protectionRadius === next.protectionRadius &&
                        prev?.lengthL === next.lengthL &&
                        prev?.requiredSafetyDistance === next.requiredSafetyDistance;
                      return same ? prev : next;
                    });
                    const radius = data.protectionRadius || 10;
                    const min = -radius * 1.5;
                    const max = radius * 1.5;
                    setIaOneParams((prev) => {
                      if (prev.sliderMin === min && prev.sliderMax === max) return prev;
                      return { ...prev, sliderMin: min, sliderMax: max };
                    });
                  }}
                />
              ) : (
                <GoogleAiDoisMastros
                  onBack={goPrevTab}
                  onNext={goNextTab}
                  protectionLevel={level}
                  stepLabel={TABS[activeTab]}
                  stepNumber={activeTab + 1}
                  // Controlled values from left panel
                  mastHeight={iaTwoParams.mastHeight}
                  distance={iaTwoParams.distance}
                  showObject={iaTwoParams.showObject}
                  objectWidth={iaTwoParams.objectWidth}
                  objectHeight={iaTwoParams.objectHeight}
                  objectDepth={iaTwoParams.objectDepth}
                  objectOffsetX={iaTwoParams.objectOffsetX}
                  conductorLengthL={iaTwoParams.conductorLengthL}
                  hideSidebar={true}
                  onDataChange={(data) => {
                    setIaTwoComputed((prev) => {
                      const same = (prev?.protectionRadius1 === data.protectionRadius1) && (prev?.protectionRadius2 === data.protectionRadius2);
                      if (same) return prev;
                      return { protectionRadius1: data.protectionRadius1, protectionRadius2: data.protectionRadius2 };
                    });
                    const maxR = Math.max(data.protectionRadius1 || 0, data.protectionRadius2 || 0);
                    const totalW = (data.distance || iaTwoParams.distance) / 2 + maxR;
                    const min = -totalW * 1.2;
                    const max = totalW * 1.2;
                    setIaTwoParams((prev) => {
                      if (prev.sliderMin === min && prev.sliderMax === max) return prev;
                      return { ...prev, sliderMin: min, sliderMax: max };
                    });
                  }}
                />
              )}
            </div>
          ) : !isResultadosTab ? (
            <>
              <div className="flex-[23] flex flex-col min-h-0 bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
                <h2 className="px-2 pb-2 text-sm font-semibold text-sky-400 border-b border-slate-700 w-full">Vista Aérea (Planta)</h2>
                  <PlanViewVisualizer
                    key={`plan-building`}
                    buildingWidth={buildingWidth}
                    buildingDepth={buildingDepth}
                    captors={protectionData?.captors}
                    selectedIds={selectedCaptorIds}
                    onSelectCaptor={handleCaptorSelection}
                    isMeasuring={isMeasuring}
                    onToggleMeasurement={toggleMeasurementMode}
                    onAddDimension={addPlanDimension}
                    onClearDimensions={clearPlanDimensions}
                    dimensions={planDimensions}
                    selectedDimensionId={selectedDimensionId}
                    onSelectDimension={setSelectedDimensionId}
                  viewBox={planViewBox}
                  onViewBoxChange={setPlanViewBox}
                  getInitialViewBox={getInitialPlanViewBox}
                  fitKey={activeTab}
                  hasUnprotectedZones={hasUnprotectedZones}
                    showCaptors={!isDimensionTab}
                    showProtectionZones={!isDimensionTab && !isDescidasTab && !isDistanciaSegurancaTab && !isDPSsTab && !isPranchaTab && !isResultadosTab}
                    showStatusOverlay={!isDimensionTab}
                    showGroundElectrode={isAterramentoTab}
                    electrodeOffset={electrodeOffset}
                    supplementType={isAterramentoTab ? (ringMeetsTarget ? null : supplementChoice) : null}
                    verticalRodCount={rodsRequired}
                    verticalRodCountX={rodsXCount}
                    verticalRodCountY={rodsYCount}
                    horizontalLength={horizontalLengthRequired}
                    showDownConductors={isDescidasTab || isDistanciaSegurancaTab || isAterramentoTab}
                    isDescidasStage={isDescidasTab}
                    downConductorsCount={effectiveDownConductors}
                    downConductorsPositions={downConductorsPositions}
                    onDownConductorsPositionsChange={setDownConductorsPositions}
                  hideHeader={true}
                  />
              </div>
              <div className="flex-[9] flex flex-col min-h-0 bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
                <h2 className="px-2 pb-2 text-sm font-semibold text-sky-400 border-b border-slate-700 w-full">Vista Frontal (Elevação)</h2>
                <ProtectionVisualizer
                        key={`elevation-building`}
                        buildingWidth={buildingWidth}
                        buildingHeight={buildingHeight}
                        protectionData={protectionData}
                        sphereRadius={sphereRadius}
                        viewBox={elevationViewBox}
                        onViewBoxChange={setElevationViewBox}
                        fitKey={activeTab}
                        showCaptors={!isDimensionTab && !isDescidasTab}
                        showProtectionZones={!isDimensionTab && !isDescidasTab && !isDistanciaSegurancaTab && !isDPSsTab && !isPranchaTab && !isResultadosTab}
                        showBuildingFill={!isDistanciaSegurancaTab}
                        showGroundElectrode={isAterramentoTab}
                        electrodeOffset={electrodeOffset}
                        electrodeDepth={electrodeDepth}
                        hideHeader={true}
                    />
              </div>
            </>
          ) : (
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
                <h2 className="text-base font-semibold text-sky-400 mb-3 border-b border-slate-700 pb-2">Resumo do Projeto</h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="block text-slate-400">Nível de Proteção</span>
                    <span className="block text-white font-semibold">Nível {level} (R = {sphereRadius.toLocaleString('pt-BR')} m)</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Dimensões da Edificação</span>
                    <span className="block text-white font-semibold">{buildingWidth.toLocaleString('pt-BR')} × {buildingDepth.toLocaleString('pt-BR')} × {buildingHeight.toLocaleString('pt-BR')} m</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Captores</span>
                    <span className="block text-white font-semibold">Selecionados {selectedCaptors.length} / Total {(protectionData?.captors?.length ?? 0)}</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Zonas desprotegidas</span>
                    <span className={`block font-semibold ${hasUnprotectedZones ? 'text-red-300' : 'text-emerald-300'}`}>{hasUnprotectedZones ? 'Sim' : 'Não'}</span>
                  </div>
                </div>
              </div>
              <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
                <h2 className="text-base font-semibold text-emerald-400 mb-3 border-b border-slate-700 pb-2">Aterramento</h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="block text-slate-400">Perímetro</span>
                    <span className="block text-white font-semibold">{perimeter.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Raio Equivalente (anel)</span>
                    <span className="block text-white font-semibold">{electrodeEquivalentRadius.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">R_anel(calc)</span>
                    <span className={`block font-semibold ${ringMeetsTarget ? 'text-emerald-300' : 'text-red-300'}`}>{ringResistance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Ω</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">R_alvo</span>
                    <span className="block text-white font-semibold">{targetResistance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Ω</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Resistividade do Solo</span>
                    <span className="block text-white font-semibold">{soilResistivity.toLocaleString('pt-BR')} Ω·m</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Complemento por Hastes</span>
                    <span className="block text-white font-semibold">{rodsRequired} (R_haste ≈ {singleRodResistance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Ω)</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Complemento Horizontal</span>
                    <span className="block text-white font-semibold">{horizontalLengthRequired.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m</span>
                  </div>
                </div>
              </div>
              <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
                <h2 className="text-base font-semibold text-yellow-400 mb-3 border-b border-slate-700 pb-2">Descidas</h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="block text-slate-400">Espaçamento alvo</span>
                    <span className="block text-white font-semibold">{downConductorSpacing.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Descidas recomendadas</span>
                    <span className="block text-white font-semibold">{recommendedDownConductors.toLocaleString('pt-BR')}</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Descidas definidas</span>
                    <span className="block text-white font-semibold">{effectiveDownConductors.toLocaleString('pt-BR')}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        
      </div>
    </main>
    <ReportModal 
      isOpen={isReportModalOpen}
      onClose={() => setIsReportModalOpen(false)}
      data={reportData}
    />
    </>
  );
}

export default App;
            
