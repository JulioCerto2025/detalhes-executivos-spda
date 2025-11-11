import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Point, Dimension } from '../types';
import { ViewBox } from './ProtectionVisualizer'; // Import shared ViewBox type

type CaptorPlanData = {
  id: string;
  x: number;
  y?: number;
  h: number;
  h_total: number;
  rp: number; // Ground protection radius
  rp_roof: number; // Roof protection radius
};

  interface PlanViewVisualizerProps {
    buildingWidth?: number;
    buildingDepth?: number;
    captors?: CaptorPlanData[];
    selectedIds: Set<string>;
    onSelectCaptor: (id: string) => void;
  isMeasuring: boolean;
  onToggleMeasurement: () => void;
  onAddDimension: (p1: Point, p2: Point) => void;
  onClearDimensions: () => void;
  dimensions: Dimension[];
  selectedDimensionId: string | null;
  onSelectDimension: (id: string | null) => void;
  viewBox: ViewBox;
  onViewBoxChange: (viewBox: ViewBox) => void;
  getInitialViewBox: () => ViewBox;
  hasUnprotectedZones: boolean;
  showCaptors?: boolean;
  showProtectionZones?: boolean;
  showStatusOverlay?: boolean;
  showGroundElectrode?: boolean;
  electrodeOffset?: number; // metros além do perímetro da edificação (padrão 1m)
  supplementType?: 'vertical' | 'horizontal' | null;
  verticalRodCount?: number;
  verticalRodCountX?: number; // por lado em X (topo/base)
  verticalRodCountY?: number; // por lado em Y (esquerda/direita)
    horizontalLength?: number; // comprimento adicional indicado para condutor horizontal
    showDownConductors?: boolean;
    downConductorsCount?: number;
    fitKey?: any;
    hideControls?: boolean; // oculta botões Medir/Resetar/Limpar Cotas
     hideHeader?: boolean; // oculta o cabeçalho interno "Vista Aérea (Planta)"
     lineWeightFactor?: number; // fator para ajustar pesos de linha (impressão técnica)
     // Controle de preenchimento do retângulo da edificação (para economizar tinta na impressão)
     buildingFillColor?: string; // default: rgba(51, 65, 85, 1)
     // Persistência externa das descidas (opcional)
     downConductorsPositions?: { x: number; y: number }[] | null;
      onDownConductorsPositionsChange?: (pts: { x: number; y: number }[] | null) => void;
      // Ativa cotas automáticas (X/Y e diagonal) — usar somente em prancha
      autoDimensions?: boolean;
      // Etapa 2 (Descidas) — ergonomia especial das cotas só nesta etapa
      isDescidasStage?: boolean;
    }

  const PlanViewVisualizer: React.FC<PlanViewVisualizerProps> = (props) => {
    const autoDimensions = !!props.autoDimensions;
    const isDescidasStage = !!props.isDescidasStage;
  const {
    buildingWidth = 0,
    buildingDepth = 0,
    captors = [],
    selectedIds,
    onSelectCaptor,
    isMeasuring,
    onToggleMeasurement,
    onAddDimension,
    onClearDimensions,
    dimensions,
    selectedDimensionId,
    onSelectDimension,
    viewBox,
    onViewBoxChange,
    getInitialViewBox,
    hasUnprotectedZones,
    showCaptors = true,
    showProtectionZones = true,
    showStatusOverlay = true,
    showGroundElectrode = false,
    electrodeOffset = 1,
    supplementType = null,
    verticalRodCount = 0,
    verticalRodCountX = 0,
    verticalRodCountY = 0,
    horizontalLength = 0,
    showDownConductors = false,
    downConductorsCount = 4,
    fitKey,
    hideControls = false,
    hideHeader = false,
    lineWeightFactor = 1,
  } = props;

  // Cor de preenchimento da edificação (permite "none" para economizar tinta na impressão)
  const buildingFillColor = props.buildingFillColor ?? 'rgba(51, 65, 85, 1)';
  // Estilo de impressão: ativa ajustes de pesos/cores quando solicitado
  const strongFactor = Math.max(1, lineWeightFactor || 1);
  const isPrintStyle = strongFactor > 1 || buildingFillColor === 'none';
  const downPositionsProp = props.downConductorsPositions;
  const emitDownPositions = props.onDownConductorsPositionsChange;

  // Helper: aplica e emite mudanças discretas nas descidas
  const setDownPointsLocal = useCallback((next: { x: number; y: number }[] | null) => {
    setDownPoints(next);
  }, []);

  const svgRef = useRef<SVGSVGElement>(null);
  const panState = useRef({ isPanning: false, startX: 0, startY: 0, initialViewBox: { x: 0, y: 0, width: 100, height: 100 } });
  
  const [measurementStartPoint, setMeasurementStartPoint] = useState<Point | null>(null);
  const [ghostPoint, setGhostPoint] = useState<Point | null>(null);
  const [snapPoint, setSnapPoint] = useState<Point | null>(null);
  // Estado para permitir deslocamento manual das descidas
  const [downPoints, setDownPoints] = useState<{ x: number; y: number }[] | null>(null);
  const [dragDownIndex, setDragDownIndex] = useState<number | null>(null);
  const [selectedDownIndices, setSelectedDownIndices] = useState<Set<number>>(new Set());
  
  const initialViewBoxRef = useRef(getInitialViewBox());
  
  useEffect(() => {
    initialViewBoxRef.current = getInitialViewBox();
  }, [getInitialViewBox]);

  // Fit inicial: aplica apenas na montagem ou quando fitKey muda (não desfaz zoom do usuário)
  const didInitialFit = useRef(false);
  const lastFitKeyRef = useRef<any>(fitKey);
  useEffect(() => {
    const shouldFit = !didInitialFit.current || lastFitKeyRef.current !== fitKey;
    if (!shouldFit) return;
    const vb = getInitialViewBox();
    onViewBoxChange(vb);
    didInitialFit.current = true;
    lastFitKeyRef.current = fitKey;
  }, [fitKey, getInitialViewBox, onViewBoxChange]);
  
  useEffect(() => {
    if (!isMeasuring) {
        setMeasurementStartPoint(null);
        setGhostPoint(null);
        setSnapPoint(null);
    }
  }, [isMeasuring]);

  // Sincroniza a partir da prop externa APENAS quando ela muda (evita sobrescrever durante arrasto)
  useEffect(() => {
    if (downPositionsProp === undefined) return;
    if (dragDownIndex !== null) return; // não sobrescrever arrasto em andamento
    setDownPointsLocal(downPositionsProp);
  }, [downPositionsProp, dragDownIndex]);

  // Removido: emissão contínua a cada mudança para evitar flicker durante arrasto

  const currentScale = viewBox.width / initialViewBoxRef.current.width;
  const BASE_STROKE_SCALE = (initialViewBoxRef.current.width / 250) * lineWeightFactor;
  const BASE_FONT_SIZE = initialViewBoxRef.current.width / 90;
  const STROKE_SCALE = BASE_STROKE_SCALE * currentScale;

  // Raio de snap em "screen space": mantém sensação constante independente do zoom
  // Convertendo pixels de tela para unidades SVG do viewBox
  const getSnapRadiusSvg = (px: number = 32) => {
    const svg = svgRef.current;
    if (!svg) return viewBox.width / 18; // fallback razoável
    const { width } = svg.getBoundingClientRect();
    return (viewBox.width * px) / Math.max(1, width);
  };
  const SNAP_RADIUS = getSnapRadiusSvg(32);

  const snapTargets = useMemo<Point[]>(() => {
    const targets: Point[] = [];
    if (buildingWidth <= 0 || buildingDepth <= 0) return targets;

    const x_offset = -buildingWidth / 2;
    const y_offset = -buildingDepth / 2;

    // Cantos, meios das paredes e centro da edificação
    targets.push({ x: x_offset, y: y_offset });
    targets.push({ x: x_offset + buildingWidth, y: y_offset });
    targets.push({ x: x_offset, y: y_offset + buildingDepth });
    targets.push({ x: x_offset + buildingWidth, y: y_offset + buildingDepth });
    targets.push({ x: x_offset + buildingWidth / 2, y: y_offset });
    targets.push({ x: x_offset + buildingWidth / 2, y: y_offset + buildingDepth });
    targets.push({ x: x_offset, y: y_offset + buildingDepth / 2 });
    targets.push({ x: x_offset + buildingWidth, y: y_offset + buildingDepth / 2 });
    targets.push({ x: x_offset + buildingWidth / 2, y: y_offset + buildingDepth / 2 });

    // Captores (centros)
    if (showCaptors) {
      captors.forEach(c => {
        const cx = c.x + x_offset;
        const cy = (c.y ?? 0) + y_offset;
        targets.push({ x: cx, y: cy });
        // Se zonas de proteção visíveis, adiciona pontos na circunferência (N, S, E, O e diagonais)
        if (showProtectionZones) {
          const r = Math.max(c.rp ?? 0, c.rp_roof ?? 0);
          if (r > 0) {
            const diag = r / Math.SQRT2;
            targets.push({ x: cx + r, y: cy });
            targets.push({ x: cx - r, y: cy });
            targets.push({ x: cx, y: cy + r });
            targets.push({ x: cx, y: cy - r });
            targets.push({ x: cx + diag, y: cy + diag });
            targets.push({ x: cx + diag, y: cy - diag });
            targets.push({ x: cx - diag, y: cy + diag });
            targets.push({ x: cx - diag, y: cy - diag });
          }
        }
      });
    }

    // Descidas: pontos atuais ao longo do perímetro
    if (showDownConductors && Array.isArray(downPoints)) {
      downPoints.forEach(p => targets.push({ x: p.x, y: p.y }));
    }

    // Aterramento horizontal: extremos e meio da linha
    if (showGroundElectrode && supplementType === 'horizontal' && (horizontalLength ?? 0) > 0) {
      const rx = x_offset - (electrodeOffset ?? 0);
      const ry = y_offset - (electrodeOffset ?? 0);
      const rw = buildingWidth + 2 * (electrodeOffset ?? 0);
      const Ldraw = Math.min(horizontalLength ?? 0, rw);
      const yLine = ry - STROKE_SCALE * 4;
      targets.push({ x: rx, y: yLine });
      targets.push({ x: rx + Ldraw, y: yLine });
      targets.push({ x: rx + Ldraw / 2, y: yLine });
    }

    return targets;
  }, [
    captors,
    buildingWidth,
    buildingDepth,
    showCaptors,
    showProtectionZones,
    showDownConductors,
    downPoints,
    showGroundElectrode,
    supplementType,
    horizontalLength,
    electrodeOffset,
    STROKE_SCALE,
  ]);

  // Alvos prioritários para snap de cotas: descidas (ponta externa), cantos e meios das paredes
  const priorityTargets = useMemo<Point[]>(() => {
    const pts: Point[] = [];
    const rx = - (buildingWidth ?? 0) / 2;
    const ry = - (buildingDepth ?? 0) / 2;
    const rw = buildingWidth ?? 0;
    const rh = buildingDepth ?? 0;
    const OUT = STROKE_SCALE * 6;
    const eps = 1e-6;

    // Descidas atuais: cria um ponto levemente fora da edificação para facilitar clique
    if (showDownConductors && Array.isArray(downPoints)) {
      for (const p of downPoints) {
        const isTop = Math.abs(p.y - ry) < eps;
        const isRight = Math.abs(p.x - (rx + rw)) < eps;
        const isBottom = Math.abs(p.y - (ry + rh)) < eps;
        const isLeft = Math.abs(p.x - rx) < eps;
        let dx = 0, dy = 0;
        if (isTop && isLeft) { dx = -1; dy = -1; }
        else if (isTop && isRight) { dx = 1; dy = -1; }
        else if (isBottom && isRight) { dx = 1; dy = 1; }
        else if (isBottom && isLeft) { dx = -1; dy = 1; }
        else if (isTop) { dx = 0; dy = -1; }
        else if (isRight) { dx = 1; dy = 0; }
        else if (isBottom) { dx = 0; dy = 1; }
        else if (isLeft) { dx = -1; dy = 0; }
        const len = Math.sqrt(dx*dx + dy*dy) || 1;
        dx = (dx / len) * OUT; dy = (dy / len) * OUT;
        pts.push({ x: p.x + dx, y: p.y + dy });
      }
    }

    // Cantos da edificação e meios das paredes como prioridade (facilita "gripar" na parede)
    if (rw > 0 && rh > 0) {
      pts.push({ x: rx, y: ry });
      pts.push({ x: rx + rw, y: ry });
      pts.push({ x: rx + rw, y: ry + rh });
      pts.push({ x: rx, y: ry + rh });
      pts.push({ x: rx + rw / 2, y: ry });
      pts.push({ x: rx + rw / 2, y: ry + rh });
      pts.push({ x: rx, y: ry + rh / 2 });
      pts.push({ x: rx + rw, y: ry + rh / 2 });
    }

    return pts;
  }, [showDownConductors, downPoints, buildingWidth, buildingDepth, STROKE_SCALE]);

  const findSnapPoint = (mousePos: Point): Point | null => {
      let closestPoint: Point | null = null;
      let minDistSq = SNAP_RADIUS * SNAP_RADIUS;

      // Snap em pontos discretos conhecidos
      for (const target of [...snapTargets, ...priorityTargets]) {
          const dx = target.x - mousePos.x;
          const dy = target.y - mousePos.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDistSq) {
              minDistSq = distSq;
              closestPoint = target;
          }
      }

      // Snap nas arestas da edificação (projeção perpendicular) se nenhum ponto discreto for próximo
      const rx = - (buildingWidth ?? 0) / 2;
      const ry = - (buildingDepth ?? 0) / 2;
      const rw = buildingWidth ?? 0;
      const rh = buildingDepth ?? 0;
      if (rw > 0 && rh > 0) {
        const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
        // Topo
        const topX = clamp(mousePos.x, rx, rx + rw);
        const topY = ry;
        const dTopSq = (mousePos.x - topX) ** 2 + (mousePos.y - topY) ** 2;
        // Base
        const botX = clamp(mousePos.x, rx, rx + rw);
        const botY = ry + rh;
        const dBotSq = (mousePos.x - botX) ** 2 + (mousePos.y - botY) ** 2;
        // Esquerda
        const leftX = rx;
        const leftY = clamp(mousePos.y, ry, ry + rh);
        const dLeftSq = (mousePos.x - leftX) ** 2 + (mousePos.y - leftY) ** 2;
        // Direita
        const rightX = rx + rw;
        const rightY = clamp(mousePos.y, ry, ry + rh);
        const dRightSq = (mousePos.x - rightX) ** 2 + (mousePos.y - rightY) ** 2;

        const edgeCandidates: Array<{ x: number; y: number; dSq: number }> = [
          { x: topX, y: topY, dSq: dTopSq },
          { x: botX, y: botY, dSq: dBotSq },
          { x: leftX, y: leftY, dSq: dLeftSq },
          { x: rightX, y: rightY, dSq: dRightSq },
        ];
        const bestEdge = edgeCandidates.reduce((best, cur) => cur.dSq < best.dSq ? cur : best);
        if (bestEdge.dSq < minDistSq) {
          closestPoint = { x: bestEdge.x, y: bestEdge.y };
          minDistSq = bestEdge.dSq;
        }
      }

      return closestPoint;
  };

  // Versão forte do snap: sempre retorna o melhor alvo
  // Prioriza pontos de interesse (captores, descidas, cantos/meios) e, na ausência, projeta nas arestas
  const findBestSnapPoint = (mousePos: Point): Point => {
    // Pondera pontas das descidas para serem preferidas
    let bestDiscrete: { p: Point; dSq: number; eff: number } | null = null;
    const weighted = [
      // Pontos prioritários recebem peso menor (mais atrativos)
      ...priorityTargets.map(p => ({ p, w: 0.3 })),
      // Demais alvos discretos
      ...snapTargets.map(p => ({ p, w: 0.8 })),
    ];
    for (const { p, w } of weighted) {
      const dx = p.x - mousePos.x;
      const dy = p.y - mousePos.y;
      const distSq = dx * dx + dy * dy;
      const eff = distSq * w;
      if (!bestDiscrete || eff < bestDiscrete.eff) {
        bestDiscrete = { p, dSq: distSq, eff };
      }
    }

    // Projeções nas arestas da edificação
    const rx = - (buildingWidth ?? 0) / 2;
    const ry = - (buildingDepth ?? 0) / 2;
    const rw = buildingWidth ?? 0;
    const rh = buildingDepth ?? 0;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const edgeCandidates: Array<Point & { dSq: number }> = [];
    if (rw > 0 && rh > 0) {
      const topX = clamp(mousePos.x, rx, rx + rw);
      const topY = ry;
      const dTopSq = (mousePos.x - topX) ** 2 + (mousePos.y - topY) ** 2;
      edgeCandidates.push({ x: topX, y: topY, dSq: dTopSq });

      const botX = clamp(mousePos.x, rx, rx + rw);
      const botY = ry + rh;
      const dBotSq = (mousePos.x - botX) ** 2 + (mousePos.y - botY) ** 2;
      edgeCandidates.push({ x: botX, y: botY, dSq: dBotSq });

      const leftX = rx;
      const leftY = clamp(mousePos.y, ry, ry + rh);
      const dLeftSq = (mousePos.x - leftX) ** 2 + (mousePos.y - leftY) ** 2;
      edgeCandidates.push({ x: leftX, y: leftY, dSq: dLeftSq });

      const rightX = rx + rw;
      const rightY = clamp(mousePos.y, ry, ry + rh);
      const dRightSq = (mousePos.x - rightX) ** 2 + (mousePos.y - rightY) ** 2;
      edgeCandidates.push({ x: rightX, y: rightY, dSq: dRightSq });
    }

    const bestEdge = edgeCandidates.reduce<Point & { dSq: number } | null>((best, cur) => {
      if (!best) return cur;
      return cur.dSq < best.dSq ? cur : best;
    }, null);

    // Escolha final: se existe ponto discreto, prioriza-o; senão, usa aresta
    // Favorece discretos: só cai para aresta se claramente mais próxima
    if (bestDiscrete && (!bestEdge || bestDiscrete.eff <= bestEdge.dSq * 1.35)) {
      return bestDiscrete.p;
    }
    if (bestEdge) return { x: bestEdge.x, y: bestEdge.y };
    // Caso extremo, retorna a própria posição (por exemplo, sem dimensões do edifício)
    return mousePos;
  };
  
  const getAxisLockedPoint = (start: Point, end: Point): Point => {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const AXIS_LOCK_THRESHOLD = 0.1;
    
    if (Math.abs(dy) < Math.abs(dx) * AXIS_LOCK_THRESHOLD) {
      return { x: end.x, y: start.y };
    }
    if (Math.abs(dx) < Math.abs(dy) * AXIS_LOCK_THRESHOLD) {
      return { x: start.x, y: end.y };
    }
    return end;
  };
  
  const MastCenter = ({ isSelected }: { isSelected: boolean}) => {
    const color = isSelected ? '#facc15' : (isPrintStyle ? '#000000' : 'white');
    const size = BASE_FONT_SIZE * 0.8;
    const strokeWidth = BASE_STROKE_SCALE * (isPrintStyle ? 0.7 : 1.0);
    return (
      <g>
        <path d={`M ${-size} 0 L ${size} 0 M 0 ${-size} L 0 ${size}`} stroke={color} strokeWidth={strokeWidth} />
      </g>
    )
  };
  
  const getSVGCoordinates = (e: React.MouseEvent): Point => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgPoint = pt.matrixTransform(svg.getScreenCTM()?.inverse());
    return { x: svgPoint.x, y: svgPoint.y };
  };

  // Parâmetro de perímetro (clockwise) para ordenar descidas
  const getPerimeterParam = (p: { x: number; y: number }, rx: number, ry: number, rw: number, rh: number): number => {
    const L = 2 * (rw + rh);
    const eps = 1e-6;
    if (Math.abs(p.y - ry) < eps) {
      // Topo: esquerda → direita
      return Math.max(0, Math.min(rw, p.x - rx));
    }
    if (Math.abs(p.x - (rx + rw)) < eps) {
      // Direita: topo → base
      return rw + Math.max(0, Math.min(rh, p.y - ry));
    }
    if (Math.abs(p.y - (ry + rh)) < eps) {
      // Base: direita → esquerda
      return rw + rh + Math.max(0, Math.min(rw, (rx + rw) - p.x));
    }
    // Esquerda: base → topo
    return 2 * rw + rh + Math.max(0, Math.min(rh, (ry + rh) - p.y));
  };

  // Renumeração automática: ordenar descidas por percurso no perímetro (após arrasto/remoção)
  useEffect(() => {
    if (!downPoints || dragDownIndex !== null) return;
    const rw = buildingWidth ?? 0; const rh = buildingDepth ?? 0;
    const rx = -rw / 2; const ry = -rh / 2;
    const sorted = [...downPoints].sort((a, b) => getPerimeterParam(a, rx, ry, rw, rh) - getPerimeterParam(b, rx, ry, rw, rh));
    // Evita setState redundante
    let changed = false;
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i] !== downPoints[i]) { changed = true; break; }
    }
    if (changed) {
      setDownPointsLocal(sorted);
      // Emite fora do arrasto (dragDownIndex === null)
      if (typeof emitDownPositions === 'function') emitDownPositions(sorted);
    }
  }, [downPoints, dragDownIndex, buildingWidth, buildingDepth]);

  // Versão para eventos nativos do window (MouseEvent) durante arrastos globais
  const getSVGCoordinatesFromClient = (clientX: number, clientY: number): Point => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPoint = pt.matrixTransform(svg.getScreenCTM()?.inverse());
    return { x: svgPoint.x, y: svgPoint.y };
  };

  // Reencaixa descidas atuais ao perímetro quando dimensões mudarem (sem perder posições)
  useEffect(() => {
    if (!downPoints || buildingWidth == null || buildingDepth == null) return;
    const rw = buildingWidth; const rh = buildingDepth;
    const rx = -rw / 2; const ry = -rh / 2;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const snapped = downPoints.map(p => {
      const dTop = Math.abs(p.y - ry);
      const dRight = Math.abs(p.x - (rx + rw));
      const dBottom = Math.abs(p.y - (ry + rh));
      const dLeft = Math.abs(p.x - rx);
      const minD = Math.min(dTop, dRight, dBottom, dLeft);
      if (minD === dTop) {
        return { x: clamp(p.x, rx, rx + rw), y: ry };
      } else if (minD === dRight) {
        return { x: rx + rw, y: clamp(p.y, ry, ry + rh) };
      } else if (minD === dBottom) {
        return { x: clamp(p.x, rx, rx + rw), y: ry + rh };
      }
      return { x: rx, y: clamp(p.y, ry, ry + rh) };
    });
    // Evitar setState redundante
    let changed = false;
    for (let i = 0; i < snapped.length; i++) {
      const a = downPoints[i]; const b = snapped[i];
      if (!a || Math.abs(a.x - b.x) > 1e-9 || Math.abs(a.y - b.y) > 1e-9) { changed = true; break; }
    }
    if (changed) {
      setDownPointsLocal(snapped);
      if (typeof emitDownPositions === 'function') emitDownPositions(snapped);
    }
  }, [buildingWidth, buildingDepth, downPoints]);

  // Atalho de teclado para deletar descidas selecionadas
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (isMeasuring) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedDownIndices.size === 0) return;
        const prev = downPoints;
        if (prev && prev.length > 0) {
          const filtered = prev.filter((_, i) => !selectedDownIndices.has(i));
          setDownPointsLocal(filtered);
          if (typeof emitDownPositions === 'function') emitDownPositions(filtered);
          setSelectedDownIndices(new Set());
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedDownIndices, isMeasuring]);

  // Arrasto global das descidas para permitir mover entre paredes mesmo fora do símbolo
  useEffect(() => {
    if (dragDownIndex === null) return;
    const handleMove = (e: MouseEvent) => {
      if (isMeasuring) return;
      const rawPoint = getSVGCoordinatesFromClient(e.clientX, e.clientY);
      // Calcular offsets diretamente a partir das dimensões atuais do edifício
      const rw = buildingWidth ?? 0;
      const rh = buildingDepth ?? 0;
      const rx = -rw / 2;
      const ry = -rh / 2;
      const pointsArr = downPoints ?? [];
      if (pointsArr.length === 0) return;

      const captorXs = captors.map(c => c.x + rx);
      const captorYs = captors.map(c => (c.y ?? 0) + ry);
      // Inclui meios das paredes para snap adicional (centro de cada lado)
      const alignXs = [...captorXs, rx + rw / 2];
      const alignYs = [...captorYs, ry + rh / 2];
      const snapThreshold = (viewBox.width / 150) * 3.5; // STROKE_SCALE * 3.5 equivalente
      const cornerThreshold = (viewBox.width / 150) * 4.5;
      const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
      const snapTo = (v: number, arr: number[]) => {
        let best = v; let minD = Infinity;
        for (const t of arr) { const d = Math.abs(t - v); if (d < minD) { minD = d; best = t; } }
        return minD <= snapThreshold ? best : v;
      };

      // Snap em cantos se próximo
      const corners = [
        { x: rx, y: ry },
        { x: rx + rw, y: ry },
        { x: rx + rw, y: ry + rh },
        { x: rx, y: ry + rh },
      ];
      let minCornerD = Infinity; let nearestCorner: { x: number; y: number } | null = null;
      for (const c of corners) {
        const dx = rawPoint.x - c.x; const dy = rawPoint.y - c.y; const d = Math.hypot(dx, dy);
        if (d < minCornerD) { minCornerD = d; nearestCorner = c; }
      }
      if (minCornerD <= cornerThreshold) {
        const next = pointsArr.slice();
        next[dragDownIndex] = { x: nearestCorner!.x, y: nearestCorner!.y };
        setDownPoints(next);
        return;
      }

      // Escolhe o lado mais próximo do ponteiro
      const dTop = Math.abs(rawPoint.y - ry);
      const dRight = Math.abs(rawPoint.x - (rx + rw));
      const dBottom = Math.abs(rawPoint.y - (ry + rh));
      const dLeft = Math.abs(rawPoint.x - rx);
      const minD = Math.min(dTop, dRight, dBottom, dLeft);
      let nx: number; let ny: number;
      if (minD === dTop) {
        ny = ry; nx = clamp(rawPoint.x, rx, rx + rw); nx = snapTo(nx, alignXs);
      } else if (minD === dRight) {
        nx = rx + rw; ny = clamp(rawPoint.y, ry, ry + rh); ny = snapTo(ny, alignYs);
      } else if (minD === dBottom) {
        ny = ry + rh; nx = clamp(rawPoint.x, rx, rx + rw); nx = snapTo(nx, alignXs);
      } else {
        nx = rx; ny = clamp(rawPoint.y, ry, ry + rh); ny = snapTo(ny, alignYs);
      }

      const next = pointsArr.slice();
      next[dragDownIndex] = { x: nx, y: ny };
      setDownPoints(next);
    };
    const handleUp = () => { setDragDownIndex(null); if (typeof emitDownPositions === 'function') emitDownPositions(downPoints ?? null); };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [dragDownIndex, downPoints, buildingWidth, buildingDepth, captors, isMeasuring, viewBox]);

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isMeasuring) {
      let clickPoint = getSVGCoordinates(e);
      const snappedPoint = findBestSnapPoint(clickPoint);

      if (!measurementStartPoint) {
        const startPoint = snappedPoint || clickPoint;
        setMeasurementStartPoint(startPoint);
        setGhostPoint(startPoint);
      } else {
        const finalRawPoint = getAxisLockedPoint(measurementStartPoint, clickPoint);
        const finalPoint = findBestSnapPoint(finalRawPoint);
        onAddDimension(measurementStartPoint, finalPoint);
        setMeasurementStartPoint(null);
        setGhostPoint(null);
        setSnapPoint(null); 
      }
      return;
    }

    const targetIsInteractive = (e.target as SVGElement).closest('[data-interactive="true"]');
    // Permitir pan com botão do meio (1) ou direito (2), mesmo sobre elementos interativos
    if (targetIsInteractive && e.button === 0) return;

    onSelectDimension(null);
    panState.current = { isPanning: true, startX: e.clientX, startY: e.clientY, initialViewBox: { ...viewBox } };
    e.currentTarget.style.cursor = 'grabbing';
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rawPoint = getSVGCoordinates(e);
    if (isMeasuring) {
      let pointToProcess = rawPoint;
      if (measurementStartPoint) {
        pointToProcess = getAxisLockedPoint(measurementStartPoint, rawPoint);
      }
      // Visual: mostra snap se dentro do raio; Operacional: sempre usa o melhor snap
      const visualSp = findSnapPoint(pointToProcess);
      setSnapPoint(visualSp);
      const strongSp = findBestSnapPoint(pointToProcess);
      if (measurementStartPoint) {
        setGhostPoint(strongSp);
      }
      return;
    }
    // Arraste das descidas: mantém tangência às paredes e aplica snap aos captores
    if (dragDownIndex !== null) {
      const rx = -buildingWidth / 2; const ry = -buildingDepth / 2; const rw = buildingWidth; const rh = buildingDepth;
      const eps = 1e-6;
      const pointsArr = downPoints ?? [];
      if (pointsArr.length === 0) return;
      const current = pointsArr[dragDownIndex];

      const captorXs = captors.map(c => c.x + x_offset);
      const captorYs = captors.map(c => (c.y ?? 0) + y_offset);
      const snapThreshold = STROKE_SCALE * 3.5;
      const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
      const snapTo = (v: number, arr: number[]) => {
        let best = v; let minD = Infinity;
        for (const t of arr) { const d = Math.abs(t - v); if (d < minD) { minD = d; best = t; } }
        return minD <= snapThreshold ? best : v;
      };

      let nx = current.x; let ny = current.y;
      if (Math.abs(current.y - ry) < eps) {
        // Topo
        ny = ry; nx = clamp(rawPoint.x, rx, rx + rw); nx = snapTo(nx, captorXs);
      } else if (Math.abs(current.x - (rx + rw)) < eps) {
        // Direita
        nx = rx + rw; ny = clamp(rawPoint.y, ry, ry + rh); ny = snapTo(ny, captorYs);
      } else if (Math.abs(current.y - (ry + rh)) < eps) {
        // Base
        ny = ry + rh; nx = clamp(rawPoint.x, rx, rx + rw); nx = snapTo(nx, captorXs);
      } else if (Math.abs(current.x - rx) < eps) {
        // Esquerda
        nx = rx; ny = clamp(rawPoint.y, ry, ry + rh); ny = snapTo(ny, captorYs);
      }

      const next = pointsArr.slice();
      next[dragDownIndex] = { x: nx, y: ny };
      setDownPoints(next);
      return;
    }

    if (panState.current.isPanning && svgRef.current) {
        const dx = e.clientX - panState.current.startX;
        const dy = e.clientY - panState.current.startY;
        const { width, height } = svgRef.current.getBoundingClientRect();
        const svgDx = dx * panState.current.initialViewBox.width / width;
        const svgDy = dy * panState.current.initialViewBox.height / height;
        onViewBoxChange({ ...panState.current.initialViewBox, x: panState.current.initialViewBox.x - svgDx, y: panState.current.initialViewBox.y - svgDy });
    }
  };

  const handleMouseUpOrLeave = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dragDownIndex !== null) {
      setDragDownIndex(null);
    }
    if (panState.current.isPanning) {
      panState.current.isPanning = false;
      e.currentTarget.style.cursor = isMeasuring ? 'crosshair' : 'grab';
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    if (!svgRef.current) return;
    const zoomFactor = e.deltaY < 0 ? 0.9 : 1.1;
    const { clientX, clientY } = e;
    const { left, top, width, height } = svgRef.current.getBoundingClientRect();
    const pointerX = clientX - left;
    const pointerY = clientY - top;
    const svgX = viewBox.x + (pointerX * viewBox.width / width);
    const svgY = viewBox.y + (pointerY * viewBox.height / height);
    // Limites de zoom mais amplos: mais zoom-in (menor width/height) e mais zoom-out (maior width/height)
    const minWidth = initialViewBoxRef.current.width * 0.02; // antes 0.1
    const maxWidth = initialViewBoxRef.current.width * 10.0; // antes 3.0
    const minHeight = initialViewBoxRef.current.height * 0.02; // antes 0.1
    const maxHeight = initialViewBoxRef.current.height * 10.0; // antes 3.0
    const nextWidth = viewBox.width * zoomFactor;
    const nextHeight = viewBox.height * zoomFactor;
    const clampedWidth = Math.min(Math.max(nextWidth, minWidth), maxWidth);
    const clampedHeight = Math.min(Math.max(nextHeight, minHeight), maxHeight);
    const newX = svgX - (pointerX * clampedWidth / width);
    const newY = svgY - (pointerY * clampedHeight / height);
    onViewBoxChange({ x: newX, y: newY, width: clampedWidth, height: clampedHeight });
  };
  
  const DimensionText = ({ text, isSelected, color }: { text: string, isSelected: boolean, color?: string }) => {
     // Tamanhos fixos em pixels, convertidos para unidades SVG: evita rótulos gigantes
     const svg = svgRef.current;
     const svgWidthPx = svg?.getBoundingClientRect().width ?? 1200;
     const pxToSvg = viewBox.width / Math.max(1, svgWidthPx);

     const FONT_SIZE_PX = isPrintStyle ? 11 : 13;
     const PADDING_PX = isPrintStyle ? 5 : 8;
     const STROKE_PX = isPrintStyle ? 0.8 : 1.6;

     const FONT_SIZE = FONT_SIZE_PX * pxToSvg;
     const padding = PADDING_PX * pxToSvg;
     const textLength = text.length * FONT_SIZE * (isPrintStyle ? 0.45 : 0.55);
     const rectWidth = textLength + padding * 2.0;
     const rectHeight = FONT_SIZE * (isPrintStyle ? 1.25 : 1.8);
     // Etapa 2: não deslocar verticalmente o rótulo com o zoom
     const yOffset = isDescidasStage ? 0 : FONT_SIZE * -0.6; // aproxima do traço sem colidir

     const strokeColor = isPrintStyle ? '#000000' : (color ?? '#60a5fa');
     const textColor = isPrintStyle ? '#000000' : '#ffffff';
     const rectStrokeWidth = STROKE_PX * pxToSvg;
     const textStrokeWidth = (isPrintStyle ? 0.0 : 0.8) * pxToSvg;

     const labelText = text; // remove parênteses no modo tela para compacidade

     return (
        <g transform={`translate(0, ${yOffset})`}>
          <rect
            x={-rectWidth / 2}
            y={-rectHeight / 2}
            width={rectWidth}
            height={rectHeight}
            fill={isPrintStyle ? '#ffffff' : '#0b1220'}
            rx={rectHeight / 2}
            stroke={strokeColor}
            strokeWidth={rectStrokeWidth}
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fill={textColor}
            fontSize={FONT_SIZE}
            fontWeight={isPrintStyle ? 'normal' : 'bold'}
            stroke="#0f172a"
            strokeWidth={textStrokeWidth}
            style={{ paintOrder: 'stroke fill' }}
          >
           {labelText}
          </text>
        </g>
    );
  }
  
  const edgeCaptors = useMemo(() => {
    if (captors.length <= 1) return captors;
    const xCoords = captors.map(c => c.x);
    const yCoords = captors.map(c => c.y ?? 0);
    const minX = Math.min(...xCoords);
    const maxX = Math.max(...xCoords);
    const minY = Math.min(...yCoords);
    const maxY = Math.max(...yCoords);
    return captors.filter(c => 
        c.x === minX || c.x === maxX || (c.y ?? 0) === minY || (c.y ?? 0) === maxY
    );
  }, [captors]);

  const renderBuildingPlan = () => {
    if (captors.length === 0) {
      return <text x={0} y={0} fill="rgba(255,255,252, 0.5)" textAnchor="middle" fontSize={BASE_FONT_SIZE * currentScale}>Aguardando parâmetros válidos...</text>;
    }

    const x_offset = -buildingWidth / 2;
    const y_offset = -buildingDepth / 2;
    const clipIdGround = "ground-protection-clip";
    const clipIdRoof = "roof-protection-clip";
    const clipIdBuilding = "building-area-clip";
    const maskIdOutsideBuilding = "mask-outside-building";
    const maskIdUnprotected = "unprotected-areas-mask";
    
    // Define a large canvas to fix panning issues
    const largeDim = initialViewBoxRef.current.width * 20;
    const largeX = -largeDim / 2;
    const largeY = -largeDim / 2;

    return (
      <g>
        {showProtectionZones && (
          <>
            <defs>
              <clipPath id={clipIdGround}>
                {edgeCaptors.map(c => (
                  <circle 
                    key={`clip-ground-${c.id}`} 
                    cx={c.x + x_offset} 
                    cy={(c.y ?? 0) + y_offset}
                    r={c.rp} 
                  />
                ))}
              </clipPath>

              <clipPath id={clipIdRoof}>
                {captors.map(c => (
                  c.rp_roof > 0 && <circle 
                    key={`clip-roof-${c.id}`} 
                    cx={c.x + x_offset} 
                    cy={(c.y ?? 0) + y_offset}
                    r={c.rp_roof} 
                  />
                ))}
              </clipPath>
              
              <clipPath id={clipIdBuilding}>
                 <rect 
                    x={x_offset} y={y_offset}
                    width={buildingWidth} height={buildingDepth}
                  />
              </clipPath>

              <mask id={maskIdOutsideBuilding}>
                <rect 
                  x={largeX} y={largeY} 
                  width={largeDim} height={largeDim}
                  fill="white" 
                />
                <rect
                  x={x_offset} y={y_offset}
                  width={buildingWidth} height={buildingDepth}
                  fill="black"
                />
              </mask>

              <mask id={maskIdUnprotected}>
                <rect
                    x={x_offset} y={y_offset}
                    width={buildingWidth} height={buildingDepth}
                    fill="white"
                />
                {captors.map(c => (
                    c.rp_roof > 0 && <circle
                        key={`mask-unprotected-${c.id}`}
                        cx={c.x + x_offset} cy={(c.y ?? 0) + y_offset}
                        r={c.rp_roof}
                        fill="black"
                    />
                ))}
              </mask>
            </defs>

            <g mask={`url(#${maskIdOutsideBuilding})`}>
              <rect 
                x={largeX} y={largeY} 
                width={largeDim} height={largeDim} 
                fill={isPrintStyle ? 'rgba(74, 222, 128, 0.12)' : 'rgba(74, 222, 128, 0.3)'} 
                clipPath={`url(#${clipIdGround})`} 
              />
              {edgeCaptors.map(c => (
                <circle 
                  key={`ground-outline-${c.id}`}
                  cx={c.x + x_offset}
                  cy={(c.y ?? 0) + y_offset}
                  r={c.rp}
                  fill="none" 
                  stroke={isPrintStyle ? '#9ca3af' : 'rgba(74, 222, 128, 0.5)'} 
                  strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.28 : 0.4)}
                  strokeDasharray={`${STROKE_SCALE * 3} ${STROKE_SCALE * 3}`}
                  opacity={isPrintStyle ? 0.25 : 1}
                />
              ))}
            </g>
            
            <g clipPath={`url(#${clipIdBuilding})`}>
                <rect
                  x={x_offset}
                  y={y_offset}
                  width={buildingWidth}
                  height={buildingDepth}
                  fill={buildingFillColor}
                />
                <rect 
                  x={largeX} y={largeY} 
                  width={largeDim} height={largeDim}
                  fill={isPrintStyle ? 'rgba(59, 130, 246, 0.12)' : 'rgba(59, 130, 246, 0.35)'} 
                  clipPath={`url(#${clipIdRoof})`} 
                />
                <rect
                  x={x_offset}
                  y={y_offset}
                  width={buildingWidth}
                  height={buildingDepth}
                  fill="rgba(239, 68, 68, 0.75)"
                  mask={`url(#${maskIdUnprotected})`}
                />
                {captors.map(c => {
                  const isSelected = selectedIds.has(c.id);
                  const mainColor = isSelected ? '#facc15' : (isPrintStyle ? '#9ca3af' : '#3b82f6');
                  const strokeWidth = isSelected
                    ? STROKE_SCALE * (isPrintStyle ? 0.6 : 1.1)
                    : STROKE_SCALE * (isPrintStyle ? 0.28 : 0.5);

                  return c.rp_roof > 0 && (
                    <circle 
                      key={`roof-outline-${c.id}`}
                      cx={c.x + x_offset}
                      cy={(c.y ?? 0) + y_offset}
                      r={c.rp_roof} 
                      fill={isSelected && !isPrintStyle ? "rgba(250, 204, 21, 0.2)" : "none"} 
                      stroke={mainColor} 
                      strokeWidth={strokeWidth}
                      strokeDasharray={`${STROKE_SCALE * 2} ${STROKE_SCALE * 2}`} 
                      opacity={isPrintStyle ? 0.25 : 1}
                    />
                  );
                })}
            </g>
          </>
        )}

        {!showProtectionZones && (
          <rect 
            x={x_offset}
            y={y_offset}
            width={buildingWidth}
            height={buildingDepth}
            fill={buildingFillColor}
          />
        )}

        <rect 
          x={x_offset} y={y_offset}
          width={buildingWidth} height={buildingDepth}
          fill="none" stroke={isPrintStyle ? '#000000' : 'rgba(255, 255, 255, 0.7)'}
          strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.8 : 1.0)} 
        />

        {showGroundElectrode && (
          <rect
            x={x_offset - electrodeOffset}
            y={y_offset - electrodeOffset}
            width={buildingWidth + 2 * electrodeOffset}
            height={buildingDepth + 2 * electrodeOffset}
            fill="none"
            stroke={isPrintStyle ? '#000000' : '#22c55e'}
            strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.5 : 0.8)}
            strokeDasharray={`${STROKE_SCALE * 3} ${STROKE_SCALE * 3}`}
          />
        )}

        {showGroundElectrode && supplementType === 'vertical' && (
          (() => {
            const rx = x_offset - electrodeOffset;
            const ry = y_offset - electrodeOffset;
            const rw = buildingWidth + 2 * electrodeOffset;
            const rh = buildingDepth + 2 * electrodeOffset;
            const points: { x: number; y: number }[] = [];

            const usePerSide = (verticalRodCountX ?? 0) > 0 || (verticalRodCountY ?? 0) > 0;
            if (usePerSide) {
              // Cantos preferenciais
              points.push({ x: rx, y: ry });
              points.push({ x: rx + rw, y: ry });
              points.push({ x: rx, y: ry + rh });
              points.push({ x: rx + rw, y: ry + rh });

              const nx = Math.max(0, Math.floor(verticalRodCountX ?? 0));
              const ny = Math.max(0, Math.floor(verticalRodCountY ?? 0));

              // Topo (y = ry) e Base (y = ry + rh), distribuindo nx pontos, excluindo cantos
              for (let i = 1; i <= nx; i++) {
                const frac = i / (nx + 1);
                const xTop = rx + rw * frac;
                points.push({ x: xTop, y: ry });
                points.push({ x: xTop, y: ry + rh });
              }

              // Direita (x = rx + rw) e Esquerda (x = rx), distribuindo ny pontos, excluindo cantos
              for (let j = 1; j <= ny; j++) {
                const frac = j / (ny + 1);
                const yRight = ry + rh * frac;
                points.push({ x: rx + rw, y: yRight });
                points.push({ x: rx, y: yRight });
              }
            } else if (verticalRodCount > 0) {
              // Fallback: distribuição uniforme pelo perímetro
              const perimeter = 2 * (rw + rh);
              const step = perimeter / verticalRodCount;
              for (let i = 0; i < verticalRodCount; i++) {
                let d = i * step;
                if (d <= rw) {
                  points.push({ x: rx + d, y: ry }); // topo esquerda→direita
                } else if (d <= rw + rh) {
                  points.push({ x: rx + rw, y: ry + (d - rw) }); // direita topo→baixo
                } else if (d <= 2 * rw + rh) {
                  points.push({ x: rx + (2 * rw + rh - d), y: ry + rh }); // base direita→esquerda
                } else {
                  points.push({ x: rx, y: ry + (perimeter - d) }); // esquerda baixo→topo
                }
              }
            }

            return (
              <g>
                {points.map((p, idx) => (
                  <circle
                    key={`rod-marker-${idx}`}
                    cx={p.x}
                    cy={p.y}
                    r={STROKE_SCALE * 2}
                    fill="#10b981"
                    stroke="#064e3b"
                    strokeWidth={STROKE_SCALE * 0.6}
                  />
                ))}
              </g>
            );
          })()
        )}

        {showDownConductors && (() => {
          // Desenho das descidas: agora como marcas externas, coladas à edificação e para fora
          const rx = x_offset;
          const ry = y_offset;
          const rw = buildingWidth;
          const rh = buildingDepth;
          const points: { x: number; y: number }[] = [];

          const n = Math.max(4, Math.floor(downConductorsCount));
          // Cantos
          points.push({ x: rx, y: ry });
          points.push({ x: rx + rw, y: ry });
          points.push({ x: rx, y: ry + rh });
          points.push({ x: rx + rw, y: ry + rh });

          const remainder = n - 4;
          if (remainder > 0) {
            // Regra especial: para 6 descidas, a 5ª e 6ª em paredes opostas
            if (n === 6) {
              // Escolha padrão: meio da parede esquerda e meio da parede direita
              points.push({ x: rx, y: ry + rh / 2 });
              points.push({ x: rx + rw, y: ry + rh / 2 });
            } else {
              // Distribuição geral: reparte uniformemente entre topo, direita, base, esquerda
              const basePerSide = Math.floor(remainder / 4);
              const extra = remainder % 4; // distribuir sobras entre lados: topo, direita, base, esquerda
              const perSide = [basePerSide, basePerSide, basePerSide, basePerSide];
              for (let i = 0; i < extra; i++) perSide[i] += 1;

              // Topo (y = ry)
              for (let i = 1; i <= perSide[0]; i++) {
                const frac = i / (perSide[0] + 1);
                const xTop = rx + rw * frac;
                points.push({ x: xTop, y: ry });
              }
              // Direita (x = rx + rw)
              for (let i = 1; i <= perSide[1]; i++) {
                const frac = i / (perSide[1] + 1);
                const yRight = ry + rh * frac;
                points.push({ x: rx + rw, y: yRight });
              }
              // Base (y = ry + rh)
              for (let i = 1; i <= perSide[2]; i++) {
                const frac = i / (perSide[2] + 1);
                const xBase = rx + rw * frac;
                points.push({ x: xBase, y: ry + rh });
              }
              // Esquerda (x = rx)
              for (let i = 1; i <= perSide[3]; i++) {
                const frac = i / (perSide[3] + 1);
                const yLeft = ry + rh * frac;
                points.push({ x: rx, y: yLeft });
              }
            }
          }

          // Comprimento da marca externa e estilo
          const OUT = STROKE_SCALE * 6; // comprimento da marca para fora
          const COLOR = "#ef4444"; // vermelho técnico mais comum em marcas
          const R_OUT = STROKE_SCALE * 2.2; // raio externo do anel
          const R_IN = STROKE_SCALE * 1.3; // raio interno preenchido

          const drawPoints = downPoints ?? points;
          return (
            <g>
              {drawPoints.map((p, idx) => {
                // Detecta lado e cria segmento voltado para fora
                const eps = 1e-6;
                const isTop = Math.abs(p.y - ry) < eps;
                const isRight = Math.abs(p.x - (rx + rw)) < eps;
                const isBottom = Math.abs(p.y - (ry + rh)) < eps;
                const isLeft = Math.abs(p.x - rx) < eps;

                // Vetor de direção: 90° para lados, 135° (bissetriz externa) para vértices
                let dx = 0, dy = 0;
                if (isTop && isLeft) { dx = -1; dy = -1; }
                else if (isTop && isRight) { dx = 1; dy = -1; }
                else if (isBottom && isRight) { dx = 1; dy = 1; }
                else if (isBottom && isLeft) { dx = -1; dy = 1; }
                else if (isTop) { dx = 0; dy = -1; }
                else if (isRight) { dx = 1; dy = 0; }
                else if (isBottom) { dx = 0; dy = 1; }
                else if (isLeft) { dx = -1; dy = 0; }

                // Normaliza e aplica comprimento
                const len = Math.sqrt(dx*dx + dy*dy) || 1;
                dx = (dx / len) * OUT; dy = (dy / len) * OUT;
                const x1 = p.x, y1 = p.y;
                const x2 = p.x + dx, y2 = p.y + dy;
                const unitDx = (dx === 0 && dy === 0) ? 1 : (dx / OUT);
                const unitDy = (dx === 0 && dy === 0) ? 0 : (dy / OUT);

                const isSelectedDown = selectedDownIndices.has(idx);
                const color = isSelectedDown ? '#f59e0b' : COLOR;
                return (
                  <g key={`down-${idx}`} data-interactive="true" style={{ cursor: dragDownIndex === idx ? 'grabbing' : 'grab' }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      if (isMeasuring) return;
                      if (!downPoints) setDownPointsLocal(points);
                      setDragDownIndex(idx);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMeasuring) return;
                      if (!downPoints) setDownPointsLocal(points);
                      setSelectedDownIndices(prev => {
                        const next = new Set(prev);
                        const multi = e.shiftKey || e.ctrlKey || e.metaKey;
                        if (multi) {
                          if (next.has(idx)) next.delete(idx); else next.add(idx);
                        } else {
                          if (next.size === 1 && next.has(idx)) { next.clear(); }
                          else { next.clear(); next.add(idx); }
                        }
                        return next;
                      });
                    }}
                    onMouseMove={(e) => {
                      if (dragDownIndex !== idx) return;
                      const rawPoint = getSVGCoordinates(e as any);
                      const rx = x_offset; const ry = y_offset; const rw = buildingWidth; const rh = buildingDepth;
                      const pointsArr = downPoints ?? [];
                      if (pointsArr.length === 0) return;

                      const captorXs = captors.map(c => c.x + rx);
                      const captorYs = captors.map(c => (c.y ?? 0) + ry);
                      // Meios das paredes para snap adicional
                      const alignXs = [...captorXs, rx + rw / 2];
                      const alignYs = [...captorYs, ry + rh / 2];
                      const snapThreshold = STROKE_SCALE * 3.5;
                      const sideThreshold = STROKE_SCALE * 4.0;
                      const cornerThreshold = STROKE_SCALE * 4.5;
                      const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
                      const snapTo = (v: number, arr: number[]) => {
                        let best = v; let minD = Infinity;
                        for (const t of arr) { const d = Math.abs(t - v); if (d < minD) { minD = d; best = t; } }
                        return minD <= snapThreshold ? best : v;
                      };

                      // Snap em cantos se o ponteiro estiver próximo
                      const corners = [
                        { x: rx, y: ry },
                        { x: rx + rw, y: ry },
                        { x: rx + rw, y: ry + rh },
                        { x: rx, y: ry + rh },
                      ];
                      let minCornerD = Infinity; let nearestCorner: { x: number; y: number } | null = null;
                      for (const c of corners) {
                        const dx = rawPoint.x - c.x; const dy = rawPoint.y - c.y; const d = Math.hypot(dx, dy);
                        if (d < minCornerD) { minCornerD = d; nearestCorner = c; }
                      }
                      if (minCornerD <= cornerThreshold) {
                        const next = pointsArr.slice();
                        next[dragDownIndex] = { x: nearestCorner!.x, y: nearestCorner!.y };
                        setDownPoints(next);
                        return;
                      }

                      // Escolhe o lado mais próximo do ponteiro
                      const dTop = Math.abs(rawPoint.y - ry);
                      const dRight = Math.abs(rawPoint.x - (rx + rw));
                      const dBottom = Math.abs(rawPoint.y - (ry + rh));
                      const dLeft = Math.abs(rawPoint.x - rx);
                      const distances = [dTop, dRight, dBottom, dLeft];
                      const minD = Math.min(...distances);
                      let nx: number; let ny: number;
                      if (minD === dTop) {
                        ny = ry; nx = clamp(rawPoint.x, rx, rx + rw); nx = snapTo(nx, alignXs);
                      } else if (minD === dRight) {
                        nx = rx + rw; ny = clamp(rawPoint.y, ry, ry + rh); ny = snapTo(ny, alignYs);
                      } else if (minD === dBottom) {
                        ny = ry + rh; nx = clamp(rawPoint.x, rx, rx + rw); nx = snapTo(nx, alignXs);
                      } else {
                        nx = rx; ny = clamp(rawPoint.y, ry, ry + rh); ny = snapTo(ny, alignYs);
                      }

                      const next = pointsArr.slice();
                      next[dragDownIndex] = { x: nx, y: ny };
                      setDownPoints(next);
                    }}
                    onMouseUp={(e) => { e.stopPropagation(); setDragDownIndex(null); if (typeof emitDownPositions === 'function') emitDownPositions(downPoints ?? null); }}
                  >
                    {/* Áreas de clique ampliadas para facilitar seleção (ponta e base) */}
                    <circle cx={x2} cy={y2} r={R_OUT * 1.8} fill="transparent" stroke="none" pointerEvents="all" />
                    <circle cx={x1} cy={y1} r={R_OUT * 1.4} fill="transparent" stroke="none" pointerEvents="all" />
                    {/* Linha com largura real, mas capturando eventos */}
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={isPrintStyle ? '#000000' : color} strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.8 : 1.8)} strokeLinecap="round" pointerEvents="stroke" />
                    {/* Símbolo com anel externo e miolo preenchido, comum em detalhamento */}
                    <circle cx={x2} cy={y2} r={R_OUT} fill="none" stroke={isPrintStyle ? '#000000' : color} strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.6 : 1.2)} pointerEvents="all" />
                    <circle cx={x2} cy={y2} r={R_IN} fill={isPrintStyle ? '#000000' : color} pointerEvents="all" />
                    {/* Numeração da descida ao lado do ícone (cresce com zoom) */}
                    {(() => {
                      const LABEL_OFFSET = STROKE_SCALE * 6;
                      const lx = x2 + unitDx * LABEL_OFFSET;
                      const ly = y2 + unitDy * LABEL_OFFSET;
                      const anchor = unitDx >= 0 ? 'start' : 'end';
                      return (
                        <text
                          x={lx}
                          y={ly}
                          fill={isPrintStyle ? '#000000' : '#ffffff'}
                          fontSize={BASE_FONT_SIZE * 0.6}
                          textAnchor={anchor as any}
                          dominantBaseline="middle"
                          pointerEvents="none"
                          stroke="#0f172a"
                          strokeWidth={BASE_STROKE_SCALE * (isPrintStyle ? 0.1 : 0.2)}
                          style={{ paintOrder: 'stroke fill' }}
                        >
                          {idx + 1}
                        </text>
                      );
                    })()}
                  </g>
                );
              })}
              {/* Removido texto de contador para evitar elemento solto na tela */}
            </g>
          );
        })()}

        {showGroundElectrode && supplementType === 'horizontal' && horizontalLength > 0 && (
          (() => {
            const rx = x_offset - electrodeOffset;
            const ry = y_offset - electrodeOffset;
            const rw = buildingWidth + 2 * electrodeOffset;
            const Ldraw = Math.min(horizontalLength, rw);
            return (
              <line
                x1={rx}
                y1={ry - STROKE_SCALE * 4}
                x2={rx + Ldraw}
                y2={ry - STROKE_SCALE * 4}
                stroke={isPrintStyle ? '#000000' : '#fde047'}
                strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.6 : 1.2)}
                strokeDasharray={`${STROKE_SCALE * 2} ${STROKE_SCALE * 2}`}
              />
            );
          })()
        )}

        {showCaptors && captors.map(c => {
          const isSelected = selectedIds.has(c.id);
          const captorX = c.x + x_offset;
          const captorY = (c.y ?? 0) + y_offset;
          // Hit radius maior para facilitar clique/seleção do captor
          const HIT_RADIUS = BASE_FONT_SIZE * (isPrintStyle ? 0.0 : 1.2) * currentScale;

          return(
            <g 
              key={`captor-marker-${c.id}`}
              onClick={() => { if (!isMeasuring) onSelectCaptor(c.id); }}
              style={{ cursor: isMeasuring ? 'default' : 'pointer' }}
              data-interactive="true"
            >
              {/* Círculo invisível para ampliar a área de clique; não aparece na impressão */}
              {!isPrintStyle && (
                <circle
                  cx={captorX}
                  cy={captorY}
                  r={HIT_RADIUS}
                  fill="rgba(0,0,0,0)"
                  stroke="rgba(0,0,0,0)"
                  style={{ pointerEvents: 'all' }}
                />
              )}
              <g transform={`translate(${captorX}, ${captorY}) scale(${currentScale})`}>
                <MastCenter isSelected={isSelected}/>
              </g>
            </g>
          )
        })}
      </g>
    )
  }
  
  const renderMeasurementLayer = () => {
    const PINK_COLOR = "#f472b6";
    const ORANGE_COLOR = "#f97316";
    const TICK_SIZE = BASE_FONT_SIZE * (isPrintStyle ? 0.45 : 1.0) * currentScale;

    // Helper: calcula métricas do rótulo de cota para estimar bounding box
    const getLabelMetrics = (text: string) => {
      // Usa pixels fixos convertidos para SVG para manter ergonomia
      const svg = svgRef.current;
      const svgWidthPx = svg?.getBoundingClientRect().width ?? 1200;
      const pxToSvg = viewBox.width / Math.max(1, svgWidthPx);
      const FONT_SIZE_PX = isPrintStyle ? 11 : 13;
      const PADDING_PX = isPrintStyle ? 5 : 8;
      const FONT_SIZE = FONT_SIZE_PX * pxToSvg;
      const padding = PADDING_PX * pxToSvg;
      const textLength = text.length * FONT_SIZE * (isPrintStyle ? 0.45 : 0.55);
      const rectWidth = textLength + padding * 2.0;
      const rectHeight = FONT_SIZE * (isPrintStyle ? 1.25 : 1.8);
      const yOffset = FONT_SIZE * -0.6;
      return { rectWidth, rectHeight, yOffset };
    };

    // Registra caixas já posicionadas para evitar sobreposição
    const placedBoxes: Array<{ left: number; right: number; top: number; bottom: number }> = [];

    const boxesOverlap = (a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }) => {
      return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
    };

    return (
        <g>
            {dimensions.map(dim => {
                const isSelected = dim.id === selectedDimensionId;
                const dx = dim.p2.x - dim.p1.x;
                const dy = dim.p1.y - dim.p2.y; // eixo Y invertido no SVG
                const angleRad = Math.atan2(dy, dx);
                const perpAngleRad = angleRad + Math.PI / 2;

                // Classificação arquitetônica por orientação
                const isHorizontal = Math.abs(dy) <= Math.abs(dx) * 0.2;
                const isVertical = Math.abs(dx) <= Math.abs(dy) * 0.2;
                const isDiagonal = !isHorizontal && !isVertical;
                const THEME_COLOR = isPrintStyle
                  ? '#000000'
                  : (isHorizontal ? '#60a5fa' : isVertical ? '#22c55e' : '#f97316');

                const STROKE_WIDTH = isSelected
                  ? STROKE_SCALE * (isPrintStyle ? 0.5 : 2.0)
                  : STROKE_SCALE * (isPrintStyle ? 0.35 : 1.4);

                // Offset arquitetônico: afasta linha de cota do objeto medido
                // Usa escala de visibilidade para manter offset ergonômico em qualquer zoom
                const labelScaleMin = isPrintStyle ? 0.7 : 1.0;
                const labelScaleMax = isPrintStyle ? 1.3 : (isDescidasStage ? 1.1 : 2.6);
                // Etapa 2: congelar escala de offset para evitar "fuga" com zoom
                const archVisScale = isDescidasStage ? 1 : Math.min(Math.max(1 / currentScale, labelScaleMin), labelScaleMax);
                const archOffsetCoef = isPrintStyle ? 2.2 : (isDescidasStage ? 0.7 : 3.6);
                const ARCH_OFFSET = isDiagonal ? 0 : BASE_FONT_SIZE * archOffsetCoef * archVisScale;
                const centerX = (-buildingWidth / 2) + (buildingWidth / 2);
                const centerY = (-buildingDepth / 2) + (buildingDepth / 2);
                const midX = (dim.p1.x + dim.p2.x) / 2;
                const midY = (dim.p1.y + dim.p2.y) / 2;
                const perpVec = { x: Math.cos(perpAngleRad), y: -Math.sin(perpAngleRad) };
                let outwardSign = 1;
                if (isHorizontal) {
                  outwardSign = Math.sign(midY - centerY) || 1;
                } else if (isVertical) {
                  outwardSign = Math.sign(midX - centerX) || 1;
                } else {
                  const toMid = { x: midX - centerX, y: midY - centerY };
                  const dot = toMid.x * perpVec.x + toMid.y * perpVec.y;
                  outwardSign = Math.sign(dot) || 1;
                }

                const p1o = { x: dim.p1.x + perpVec.x * ARCH_OFFSET * outwardSign, y: dim.p1.y + perpVec.y * ARCH_OFFSET * outwardSign };
                const p2o = { x: dim.p2.x + perpVec.x * ARCH_OFFSET * outwardSign, y: dim.p2.y + perpVec.y * ARCH_OFFSET * outwardSign };

                const labelTextRaw = `${Number(dim.distance).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
                const { rectWidth, rectHeight, yOffset } = getLabelMetrics(labelTextRaw);
                const labelYOffset = isDiagonal ? 0 : (isDescidasStage ? 0 : yOffset);

                // Posiciona o rótulo evitando colisão, sobre a linha deslocada
                // Etapa 2: sem variação por anti‑colisão — mantém no meio da linha
                const step = isDescidasStage ? 0 : rectHeight * 0.9;
                let finalX = (p1o.x + p2o.x) / 2;
                let finalY = (p1o.y + p2o.y) / 2 + labelYOffset;
                if (!isDiagonal && !isDescidasStage) {
                  let attempt = 0;
                  const maxAttempts = 4;
                  const maxOffset = rectHeight * 1.6;
                  while (attempt < maxAttempts) {
                    const dir = attempt === 0 ? 0 : (attempt % 2 === 1 ? 1 : -1);
                    const mul = attempt === 0 ? 0 : Math.ceil(attempt / 2);
                    const rawOffset = step * dir * mul;
                    const offset = Math.max(Math.min(rawOffset, maxOffset), -maxOffset);
                    const cx = finalX + Math.cos(perpAngleRad) * offset;
                    const cy = finalY - Math.sin(perpAngleRad) * offset;
                    const candidate = { left: cx - rectWidth / 2, right: cx + rectWidth / 2, top: cy - rectHeight / 2, bottom: cy + rectHeight / 2 };
                    const collides = placedBoxes.some(b => boxesOverlap(candidate, b));
                    if (!collides) {
                      finalX = cx;
                      finalY = cy;
                      placedBoxes.push(candidate);
                      break;
                    }
                    attempt++;
                  }
                }

                // Limita posição do rótulo dentro do viewBox para não estourar
                const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
                const margin = rectHeight * (isDescidasStage ? 0.2 : 0.6);
                finalX = clamp(finalX, viewBox.x + margin, viewBox.x + viewBox.width - margin);
                finalY = clamp(finalY, viewBox.y + margin, viewBox.y + viewBox.height - margin);

                // Ticks e linhas de chamada
                const tick1_p1 = { x: p1o.x - Math.cos(perpAngleRad) * TICK_SIZE, y: p1o.y + Math.sin(perpAngleRad) * TICK_SIZE };
                const tick1_p2 = { x: p1o.x + Math.cos(perpAngleRad) * TICK_SIZE, y: p1o.y - Math.sin(perpAngleRad) * TICK_SIZE };
                const tick2_p1 = { x: p2o.x - Math.cos(perpAngleRad) * TICK_SIZE, y: p2o.y + Math.sin(perpAngleRad) * TICK_SIZE };
                const tick2_p2 = { x: p2o.x + Math.cos(perpAngleRad) * TICK_SIZE, y: p2o.y - Math.sin(perpAngleRad) * TICK_SIZE };
                
                return (
                    <g 
                        key={dim.id} 
                        onClick={(e) => {
                            if (isMeasuring) return;
                            e.stopPropagation();
                            onSelectDimension(dim.id === selectedDimensionId ? null : dim.id);
                        }}
                        data-interactive="true"
                        style={{ cursor: 'pointer' }}
                    >
                        {/* Linhas de chamada até a linha de cota deslocada */}
                        {!isDiagonal && (
                          <>
                            <line x1={dim.p1.x} y1={dim.p1.y} x2={p1o.x} y2={p1o.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH * 0.85} strokeDasharray={`${STROKE_SCALE * 2} ${STROKE_SCALE * 2}`} />
                            <line x1={dim.p2.x} y1={dim.p2.y} x2={p2o.x} y2={p2o.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH * 0.85} strokeDasharray={`${STROKE_SCALE * 2} ${STROKE_SCALE * 2}`} />
                          </>
                        )}

                        {/* Linha de cota arquitetônica (paralela ao segmento), com ticks nas extremidades */}
                        <line x1={p1o.x} y1={p1o.y} x2={p2o.x} y2={p2o.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH} />
                        <line x1={tick1_p1.x} y1={tick1_p1.y} x2={tick1_p2.x} y2={tick1_p2.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH + (STROKE_SCALE * (isPrintStyle ? 0.05 : 0.1))} />
                        <line x1={tick2_p1.x} y1={tick2_p1.y} x2={tick2_p2.x} y2={tick2_p2.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH + (STROKE_SCALE * (isPrintStyle ? 0.05 : 0.1))} />
                        {/* Texto de cota com anti-colisão */}
                        <g transform={`translate(${finalX}, ${finalY - labelYOffset})`}>
                          {/* DimensionText já aplica yOffset internamente; compensamos para usar o deslocamento calculado */}
                          <DimensionText text={labelTextRaw} isSelected={isSelected} color={isPrintStyle ? undefined : THEME_COLOR} />
                        </g>
                    </g>
                )
            })}

            {autoDimensions && (() => {
              // Cotas automáticas: X/Y e diagonal entre captores; X/Y entre descidas
              const x_offset = -buildingWidth / 2;
              const y_offset = -buildingDepth / 2;
              const autoDims: { id: string; p1: Point; p2: Point; distance: number; color: string }[] = [];

              // Captors: X (projeção horizontal), Y (projeção vertical) e diagonal (maior distância)
              if (showCaptors && Array.isArray(captors) && captors.length >= 2) {
                const capPts = captors.map(c => ({ x: c.x + x_offset, y: (c.y ?? 0) + y_offset }));
                const minX = capPts.reduce((a, b) => (b.x < a.x ? b : a));
                const maxX = capPts.reduce((a, b) => (b.x > a.x ? b : a));
                const refY = (minX.y + maxX.y) / 2;
                autoDims.push({ id: 'auto-x-captors', p1: { x: minX.x, y: refY }, p2: { x: maxX.x, y: refY }, distance: Math.abs(maxX.x - minX.x), color: isPrintStyle ? '#000000' : '#60a5fa' });

                const minY = capPts.reduce((a, b) => (b.y < a.y ? b : a));
                const maxY = capPts.reduce((a, b) => (b.y > a.y ? b : a));
                const refX = (minY.x + maxY.x) / 2;
                autoDims.push({ id: 'auto-y-captors', p1: { x: refX, y: minY.y }, p2: { x: refX, y: maxY.y }, distance: Math.abs(maxY.y - minY.y), color: isPrintStyle ? '#000000' : '#22c55e' });

                let best: { p1: Point; p2: Point; d: number } | null = null;
                for (let i = 0; i < capPts.length; i++) {
                  for (let j = i + 1; j < capPts.length; j++) {
                    const dx = capPts[j].x - capPts[i].x;
                    const dy = capPts[j].y - capPts[i].y;
                    const d = Math.sqrt(dx * dx + dy * dy);
                    if (!best || d > best.d) best = { p1: capPts[i], p2: capPts[j], d };
                  }
                }
                if (best) {
                  autoDims.push({ id: 'auto-diag-captors', p1: best.p1, p2: best.p2, distance: best.d, color: isPrintStyle ? '#000000' : '#f97316' });
                }
              }

              // Descidas: usa pontos atuais (downPoints) se disponíveis; senão, extremos da edificação
              const dPts = downPoints ?? [
                { x: x_offset, y: y_offset },
                { x: x_offset + buildingWidth, y: y_offset },
                { x: x_offset, y: y_offset + buildingDepth },
                { x: x_offset + buildingWidth, y: y_offset + buildingDepth },
              ];
              if (Array.isArray(dPts) && dPts.length >= 2) {
                const minX = dPts.reduce((a, b) => (b.x < a.x ? b : a));
                const maxX = dPts.reduce((a, b) => (b.x > a.x ? b : a));
                const refY = y_offset + buildingDepth / 2; // projeção horizontal no meio da edificação
                autoDims.push({ id: 'auto-x-downs', p1: { x: minX.x, y: refY }, p2: { x: maxX.x, y: refY }, distance: Math.abs(maxX.x - minX.x), color: isPrintStyle ? '#000000' : '#60a5fa' });

                const minY = dPts.reduce((a, b) => (b.y < a.y ? b : a));
                const maxY = dPts.reduce((a, b) => (b.y > a.y ? b : a));
                const refX = x_offset + buildingWidth / 2; // projeção vertical no meio da edificação
                autoDims.push({ id: 'auto-y-downs', p1: { x: refX, y: minY.y }, p2: { x: refX, y: maxY.y }, distance: Math.abs(maxY.y - minY.y), color: isPrintStyle ? '#000000' : '#22c55e' });
              }

              return autoDims.map(dim => {
                const dx = dim.p2.x - dim.p1.x;
                const dy = dim.p1.y - dim.p2.y; // eixo Y invertido
                const angleRad = Math.atan2(dy, dx);
                const perpAngleRad = angleRad + Math.PI / 2;

                const isHorizontal = Math.abs(dy) <= Math.abs(dx) * 0.2;
                const isVertical = Math.abs(dx) <= Math.abs(dy) * 0.2;
                const isDiagonal = !isHorizontal && !isVertical;
                const THEME_COLOR = dim.color;
                const STROKE_WIDTH = STROKE_SCALE * (isPrintStyle ? 0.35 : 1.4);

                // Etapa 2: congelar escala de offset para evitar "fuga" com zoom
                const labelScaleMin2 = isPrintStyle ? 0.7 : 1.0;
                const labelScaleMax2 = isPrintStyle ? 1.3 : (isDescidasStage ? 1.2 : 2.6);
                const archVisScale2 = isDescidasStage ? 1 : Math.min(Math.max(1 / currentScale, labelScaleMin2), labelScaleMax2);
                const archOffsetCoef2 = isPrintStyle ? 2.2 : (isDescidasStage ? 0.7 : 3.6);
                const ARCH_OFFSET = isDiagonal ? 0 : BASE_FONT_SIZE * archOffsetCoef2 * archVisScale2;
                const centerX = (-buildingWidth / 2) + (buildingWidth / 2);
                const centerY = (-buildingDepth / 2) + (buildingDepth / 2);
                const midX = (dim.p1.x + dim.p2.x) / 2;
                const midY = (dim.p1.y + dim.p2.y) / 2;
                const perpVec = { x: Math.cos(perpAngleRad), y: -Math.sin(perpAngleRad) };
                let outwardSign = 1;
                if (isHorizontal) {
                  outwardSign = Math.sign(midY - centerY) || 1;
                } else if (isVertical) {
                  outwardSign = Math.sign(midX - centerX) || 1;
                } else {
                  const toMid = { x: midX - centerX, y: midY - centerY };
                  const dot = toMid.x * perpVec.x + toMid.y * perpVec.y;
                  outwardSign = Math.sign(dot) || 1;
                }

                const p1o = { x: dim.p1.x + perpVec.x * ARCH_OFFSET * outwardSign, y: dim.p1.y + perpVec.y * ARCH_OFFSET * outwardSign };
                const p2o = { x: dim.p2.x + perpVec.x * ARCH_OFFSET * outwardSign, y: dim.p2.y + perpVec.y * ARCH_OFFSET * outwardSign };

                const labelTextRaw = `${Number(dim.distance).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
                const { rectWidth, rectHeight, yOffset } = getLabelMetrics(labelTextRaw);
                const labelYOffset = isDiagonal ? 0 : (isDescidasStage ? 0 : yOffset);

                const step = isDescidasStage ? 0 : rectHeight * 0.9; // deslocamento curto
                let finalX = (p1o.x + p2o.x) / 2;
                let finalY = (p1o.y + p2o.y) / 2 + labelYOffset;
                if (!isDiagonal && !isDescidasStage) {
                  let attempt = 0;
                  const maxAttempts = 4;               // poucas tentativas
                  const maxOffset = rectHeight * 1.6;   // não afasta demais
                  while (attempt < maxAttempts) {
                    const dir = attempt === 0 ? 0 : (attempt % 2 === 1 ? 1 : -1);
                    const mul = attempt === 0 ? 0 : Math.ceil(attempt / 2);
                    const rawOffset = step * dir * mul;
                    const offset = Math.max(Math.min(rawOffset, maxOffset), -maxOffset);
                    const cx = finalX + Math.cos(perpAngleRad) * offset;
                    const cy = finalY - Math.sin(perpAngleRad) * offset;
                    const candidate = { left: cx - rectWidth / 2, right: cx + rectWidth / 2, top: cy - rectHeight / 2, bottom: cy + rectHeight / 2 };
                    const collides = placedBoxes.some(b => boxesOverlap(candidate, b));
                    if (!collides) {
                      finalX = cx;
                      finalY = cy;
                      placedBoxes.push(candidate);
                      break;
                    }
                    attempt++;
                  }
                }

                // Limita posição do rótulo dentro do viewBox para não estourar
                const clamp2 = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
                const margin2 = rectHeight * (isDescidasStage ? 0.2 : 0.6);
                finalX = clamp2(finalX, viewBox.x + margin2, viewBox.x + viewBox.width - margin2);
                finalY = clamp2(finalY, viewBox.y + margin2, viewBox.y + viewBox.height - margin2);

                const tick1_p1 = { x: p1o.x - Math.cos(perpAngleRad) * TICK_SIZE, y: p1o.y + Math.sin(perpAngleRad) * TICK_SIZE };
                const tick1_p2 = { x: p1o.x + Math.cos(perpAngleRad) * TICK_SIZE, y: p1o.y - Math.sin(perpAngleRad) * TICK_SIZE };
                const tick2_p1 = { x: p2o.x - Math.cos(perpAngleRad) * TICK_SIZE, y: p2o.y + Math.sin(perpAngleRad) * TICK_SIZE };
                const tick2_p2 = { x: p2o.x + Math.cos(perpAngleRad) * TICK_SIZE, y: p2o.y - Math.sin(perpAngleRad) * TICK_SIZE };

                return (
                  <g key={dim.id} data-interactive="false" style={{ cursor: 'default' }}>
                    {!isDiagonal && (
                      <>
                        <line x1={dim.p1.x} y1={dim.p1.y} x2={p1o.x} y2={p1o.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH * 0.85} strokeDasharray={`${STROKE_SCALE * 2} ${STROKE_SCALE * 2}`} />
                        <line x1={dim.p2.x} y1={dim.p2.y} x2={p2o.x} y2={p2o.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH * 0.85} strokeDasharray={`${STROKE_SCALE * 2} ${STROKE_SCALE * 2}`} />
                      </>
                    )}
                    <line x1={p1o.x} y1={p1o.y} x2={p2o.x} y2={p2o.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH} />
                    <line x1={tick1_p1.x} y1={tick1_p1.y} x2={tick1_p2.x} y2={tick1_p2.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH + (STROKE_SCALE * (isPrintStyle ? 0.05 : 0.1))} />
                    <line x1={tick2_p1.x} y1={tick2_p1.y} x2={tick2_p2.x} y2={tick2_p2.y} stroke={THEME_COLOR} strokeWidth={STROKE_WIDTH + (STROKE_SCALE * (isPrintStyle ? 0.05 : 0.1))} />
                    <g transform={`translate(${finalX}, ${finalY - labelYOffset})`}>
                      <DimensionText text={labelTextRaw} isSelected={false} color={isPrintStyle ? undefined : THEME_COLOR} />
                    </g>
                  </g>
                );
              });
            })()}
            
            {isMeasuring && measurementStartPoint && ghostPoint && (
                <g>
                    <line
                        x1={measurementStartPoint.x} y1={measurementStartPoint.y}
                        x2={ghostPoint.x} y2={ghostPoint.y}
                        stroke={isPrintStyle ? '#000000' : PINK_COLOR} strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.3 : 1.0)} strokeDasharray="4 4"
                    />
                    <circle cx={measurementStartPoint.x} cy={measurementStartPoint.y} r={BASE_FONT_SIZE * 0.6 * currentScale} fill={PINK_COLOR} />
                </g>
            )}

            {isMeasuring && snapPoint && (
              <circle
                cx={snapPoint.x}
                cy={snapPoint.y}
                r={SNAP_RADIUS}
                fill={isPrintStyle ? 'none' : 'rgba(99, 102, 241, 0.14)'}
                stroke={isPrintStyle ? '#000000' : '#60a5fa'}
                strokeWidth={STROKE_SCALE * (isPrintStyle ? 0.6 : 1.6)}
                style={{ pointerEvents: 'none' }}
              />
            )}
        </g>
    )
  }

  return (
    <div className="w-full h-full bg-slate-950/50 rounded-lg p-2 overflow-hidden relative group">
      {!hideHeader && (
      <h2 className="absolute top-2 left-3 text-xs font-semibold text-sky-300 bg-slate-900/50 px-2 py-1 rounded">
        Vista Aérea (Planta)
      </h2>
      )}
      {showStatusOverlay && (
        <div className={`absolute top-9 left-3 text-xs font-bold px-2 py-1 rounded-md shadow-lg ${hasUnprotectedZones ? 'bg-red-900/80 text-red-300 border border-red-700' : 'bg-green-900/80 text-green-300 border border-green-700'}`}>
          {hasUnprotectedZones ? 'ALERTA: Existem áreas desprotegidas' : 'Edificação está protegida'}
        </div>
      )}
      <svg
        ref={svgRef} width="100%" height="100%"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet" className={isMeasuring ? 'cursor-crosshair' : 'cursor-grab'}
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUpOrLeave} onMouseLeave={handleMouseUpOrLeave} onWheel={handleWheel} onContextMenu={(e) => e.preventDefault()}
      >
        <line x1={viewBox.x-viewBox.width} y1="0" x2={viewBox.width*2 + viewBox.x} y2="0" stroke="#475569" strokeWidth={STROKE_SCALE * 0.8} />
        <line x1="0" y1={viewBox.y-viewBox.height} x2="0" y2={viewBox.height*2 + viewBox.y} stroke="#475569" strokeWidth={STROKE_SCALE * 0.8} />
        
        {renderBuildingPlan()}
        {renderMeasurementLayer()}
      </svg>
      {!hideControls && (
      <div className="absolute top-3 right-3 flex items-center gap-2">
        {dimensions.length > 0 && !isMeasuring && (
          <button 
            onClick={onClearDimensions}
            className="bg-red-700/60 hover:bg-red-600/80 text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
            aria-label="Limpar Cotas"
          >
            Limpar Cotas
          </button>
        )}
        <button 
          onClick={onToggleMeasurement}
          className={`text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100 ${isMeasuring ? 'bg-yellow-500/80 hover:bg-yellow-400/90' : 'bg-slate-700/50 hover:bg-slate-600/80'}`}
          aria-label="Medir Distância"
        >
          {isMeasuring ? 'Finalizar Medição' : 'Medir'}
        </button>
        <button 
          onClick={() => onViewBoxChange(initialViewBoxRef.current)}
          className="bg-slate-700/50 hover:bg-slate-600/80 text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
          aria-label="Resetar Zoom"
        >
          Resetar
        </button>
      </div>
      )}
       {selectedDimensionId && !isMeasuring && !hideControls && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-slate-700/80 text-yellow-300 text-xs font-semibold py-1 px-4 rounded-full">
                Cota selecionada. Pressione 'Delete' para apagar.
            </div>
        )}
    </div>
  );
};

export default PlanViewVisualizer;
