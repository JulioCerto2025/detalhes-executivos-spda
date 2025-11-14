// Fix: Import 'useMemo' from 'react' to resolve the 'Cannot find name' error.
import React, { useRef, useLayoutEffect, useCallback, useMemo } from 'react';

// Adicionando tipos do App.tsx para clareza
interface CaptorProtectionData {
  id: string;
  x: number;
  h: number;
  h_total: number;
  rp: number;
}
interface ConnectionProtectionData {
  id: string;
  hp: number | null;
}
interface BuildingProtectionData {
    captors: CaptorProtectionData[];
    connections: ConnectionProtectionData[];
}


export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ProtectionVisualizerProps {
  sphereRadius: number;
  buildingWidth?: number;
  buildingHeight?: number;
  protectionData?: any; // Simplified for this component's purpose
  viewBox: ViewBox;
  onViewBoxChange: (viewBox: ViewBox) => void;
  showCaptors?: boolean;
  showProtectionZones?: boolean;
  showBuildingFill?: boolean;
  showGroundElectrode?: boolean;
  electrodeOffset?: number; // afastamento horizontal do anel em relação ao perímetro
  electrodeDepth?: number; // profundidade enterrada abaixo do nível do solo
  fitKey?: any; // trigger para aplicar zoom-fit ao mudar de aba
  hideHeader?: boolean; // oculta o cabeçalho interno "Vista Frontal (Elevação)"
}

const ProtectionVisualizer: React.FC<ProtectionVisualizerProps> = (props) => {
  const {
      sphereRadius, buildingWidth = 0, buildingHeight = 0, protectionData,
      viewBox, onViewBoxChange,
      showCaptors = true,
      showProtectionZones = true,
      showBuildingFill = true,
      showGroundElectrode = false,
      electrodeOffset = 1,
      electrodeDepth = 0.5,
      fitKey
  } = props;
  
  const svgRef = useRef<SVGSVGElement>(null);
  const panState = useRef({ isPanning: false, startX: 0, startY: 0, initialViewBox: { x: 0, y: 0, width: 100, height: 100 } });
  
  const elevationCaptors = useMemo(() => {
      if (!protectionData?.captors || protectionData.captors.length === 0) return [];
      const firstRowY = protectionData.captors[0].y;
      return protectionData.captors.filter((c: any) => c.y === firstRowY).sort((a: any, b: any) => a.x - b.x);
  }, [protectionData]);

  const getInitialViewBox = useCallback((): ViewBox => {
    const R = sphereRadius;
    const PADDING = 1.15;

    const maxHeight = buildingHeight + (elevationCaptors.reduce((max, c) => Math.max(max, c.h), 0) || 0);
    const yMax = maxHeight + R * 0.2;
    const contentWidth = buildingWidth;
    const contentHeight = yMax;

    const viewBoxWidth = contentWidth * PADDING * 1.2;
    const viewBoxHeight = contentHeight * PADDING * 1.3;

    const x = -buildingWidth / 2 - (viewBoxWidth - contentWidth) / 2;
    const y = -contentHeight - (viewBoxHeight - contentHeight) * 0.15;
    
    return { x, y, width: viewBoxWidth, height: viewBoxHeight };
  }, [sphereRadius, buildingWidth, buildingHeight, elevationCaptors]);
  
  // This internal viewBox is only for vertical (Y) calculations. X and Width come from props.
  const [internalVerticalView, setInternalVerticalView] = React.useState({ y: -100, height: 100 });
  
  // Inicializa o enquadramento vertical; não reajusta ao mudar NP (sphereRadius)
  // Reajusta apenas quando dimensões da edificação/captores mudam
  useLayoutEffect(() => {
    const initialVB = getInitialViewBox();
    setInternalVerticalView({ y: initialVB.y, height: initialVB.height });
  }, [buildingWidth, buildingHeight, elevationCaptors]);

  // Fit ao abrir/alternar janela: aplica viewBox inicial (X/Width compartilhados; Y/Height locais)
  useLayoutEffect(() => {
    const initialVB = getInitialViewBox();
    onViewBoxChange({ ...viewBox, x: initialVB.x, width: initialVB.width });
    setInternalVerticalView({ y: initialVB.y, height: initialVB.height });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  const finalViewBox = { ...viewBox, ...internalVerticalView };

  const FONT_SIZE = finalViewBox.width / 60;
  const STROKE_SCALE = finalViewBox.width / 150;

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    panState.current = { isPanning: true, startX: e.clientX, startY: e.clientY, initialViewBox: { ...finalViewBox } };
    e.currentTarget.style.cursor = 'grabbing';
  };
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (panState.current.isPanning && svgRef.current) {
        const dx = e.clientX - panState.current.startX;
        const dy = e.clientY - panState.current.startY;
        const { width, height } = svgRef.current.getBoundingClientRect();
        const svgDx = dx * panState.current.initialViewBox.width / width;
        const svgDy = dy * panState.current.initialViewBox.height / height;
        
        // Update shared horizontal state
        onViewBoxChange({ ...viewBox, x: panState.current.initialViewBox.x - svgDx });
        // Update local vertical state
        setInternalVerticalView({ y: panState.current.initialViewBox.y - svgDy, height: panState.current.initialViewBox.height });
    }
  };
  const handleMouseUpOrLeave = (e: React.MouseEvent<SVGSVGElement>) => {
    if (panState.current.isPanning) {
      panState.current.isPanning = false;
      e.currentTarget.style.cursor = 'grab';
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
    
    const svgX = finalViewBox.x + (pointerX * finalViewBox.width / width);
    const svgY = finalViewBox.y + (pointerY * finalViewBox.height / height);

    // Limites de zoom mais amplos: mais zoom-in e mais zoom-out
    const initialVB = getInitialViewBox();
    const minWidth = initialVB.width * 0.02; // antes 0.1
    const maxWidth = initialVB.width * 10.0; // antes 3.0
    const minHeight = initialVB.height * 0.02; // antes 0.1
    const maxHeight = initialVB.height * 10.0; // antes 3.0
    const nextWidth = finalViewBox.width * zoomFactor;
    const nextHeight = finalViewBox.height * zoomFactor;
    const clampedWidth = Math.min(Math.max(nextWidth, minWidth), maxWidth);
    const clampedHeight = Math.min(Math.max(nextHeight, minHeight), maxHeight);

    const newX = svgX - (pointerX * clampedWidth / width);
    const newY = svgY - (pointerY * clampedHeight / height);

    // Update shared horizontal state and local vertical state
    onViewBoxChange({ ...viewBox, x: newX, width: clampedWidth });
    setInternalVerticalView({ y: newY, height: clampedHeight });
  };
  const handleContextMenu = (e: React.MouseEvent<SVGSVGElement>) => { e.preventDefault(); };
  
  const resetView = () => {
    const initialVB = getInitialViewBox();
    onViewBoxChange({ ...viewBox, x: initialVB.x, width: initialVB.width });
    setInternalVerticalView({ y: initialVB.y, height: initialVB.height });
  };

  const renderBuildingMode = () => {
    if (!protectionData || buildingWidth <= 0 || buildingHeight <= 0 || elevationCaptors.length === 0) {
        return <g>
            <text x={0} y={-buildingHeight/2} fill="rgba(255,255,255,0.5)" textAnchor="middle" fontSize={FONT_SIZE * 1.5}>
                Aguardando parâmetros válidos...
            </text>
        </g>
    }
    const R = sphereRadius;
    const x_offset = -buildingWidth / 2;
    const captors = elevationCaptors;

    let protectionBoundaryPath = "";
    const firstCaptor = captors[0];
    const rp_ground_start = Math.sqrt(firstCaptor.h_total * (2 * R - firstCaptor.h_total));
    const start_x_on_ground = firstCaptor.x + x_offset - rp_ground_start;
    protectionBoundaryPath += `M ${start_x_on_ground},0 `;
    protectionBoundaryPath += `A ${R},${R} 0 0 1 ${firstCaptor.x + x_offset},${firstCaptor.h_total} `;

    for (let i = 0; i < captors.length - 1; i++) {
        const c1 = captors[i];
        const c2 = captors[i+1];
        const connection = protectionData.connections.find((conn: any) => conn.id === `${c1.id}-${c2.id}`);
        const hasConnection = connection && connection.hp !== null && connection.hp >= buildingHeight;

        if (hasConnection) {
            protectionBoundaryPath += `A ${R},${R} 0 0 1 ${c2.x + x_offset},${c2.h_total} `;
        } else {
            const rp_roof_c1 = Math.sqrt(c1.h * (2 * R - c1.h));
            const rp_roof_c2 = Math.sqrt(c2.h * (2 * R - c2.h));
            protectionBoundaryPath += `A ${R},${R} 0 0 1 ${c1.x + x_offset + rp_roof_c1},${buildingHeight} `;
            protectionBoundaryPath += `L ${c2.x + x_offset - rp_roof_c2},${buildingHeight} `;
            protectionBoundaryPath += `A ${R},${R} 0 0 1 ${c2.x + x_offset},${c2.h_total} `;
        }
    }

    const lastCaptor = captors[captors.length - 1];
    const rp_ground_end = Math.sqrt(lastCaptor.h_total * (2 * R - lastCaptor.h_total));
    const end_x_on_ground = lastCaptor.x + x_offset + rp_ground_end;
    protectionBoundaryPath += `A ${R},${R} 0 0 1 ${end_x_on_ground},0 `;

    const closingPath = `L ${x_offset + buildingWidth}, 0 L ${x_offset + buildingWidth}, ${buildingHeight} L ${x_offset}, ${buildingHeight} L ${x_offset}, 0 Z`;
    const protectionFillPath = protectionBoundaryPath + closingPath;

    return <>
        {showProtectionZones && (
          <>
            <path d={protectionFillPath} fill="rgba(59, 130, 246, 0.3)" />
            <g>
              <path d={protectionBoundaryPath} fill="none" stroke="#f97316" strokeWidth={STROKE_SCALE * 0.3} strokeDasharray={`${STROKE_SCALE*2} ${STROKE_SCALE*2}`}/>
            </g>
          </>
        )}
        {showBuildingFill && (
          <rect x={x_offset} y={0} width={buildingWidth} height={buildingHeight} fill="rgba(15, 74, 39, 0.8)" stroke="rgba(255, 255, 255, 0.9)" strokeWidth={STROKE_SCALE * 0.6} />
        )}
        <rect x={x_offset} y={0} width={buildingWidth} height={buildingHeight} fill="none" stroke="rgba(255, 255, 255, 0.9)" strokeWidth={STROKE_SCALE * 0.6} />
        {showCaptors && captors.map((c: any) => (
            <line key={`captor-vis-${c.id}`} x1={c.x + x_offset} y1={buildingHeight} x2={c.x + x_offset} y2={c.h_total} stroke="#ef4444" strokeWidth={STROKE_SCALE * 1.0} />
        ))}
    </>;
  }

  return (
    <div className="w-full h-full bg-slate-950/50 rounded-lg p-2 overflow-hidden relative group">
        {!props.hideHeader && (
          <h2 className="absolute top-2 left-3 text-xs font-semibold text-sky-300 bg-slate-900/50 px-2 py-1 rounded">
            Vista Frontal (Elevação)
          </h2>
        )}
      <svg
        ref={svgRef} width="100%" height="100%"
        viewBox={`${finalViewBox.x} ${finalViewBox.y} ${finalViewBox.width} ${finalViewBox.height}`}
        preserveAspectRatio="xMidYMid meet" className={'cursor-grab'}
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUpOrLeave} onMouseLeave={handleMouseUpOrLeave} onWheel={handleWheel} onContextMenu={handleContextMenu}
      >
        <g transform="scale(1, -1)">
          {renderBuildingMode()}
          {/* Plano do chão estendido até os limites do card e sobrepondo a edificação */}
          <line
            x1={finalViewBox.x - finalViewBox.width * 50}
            y1={0}
            x2={finalViewBox.x + finalViewBox.width * 51}
            y2={0}
            stroke="#64748b"
            strokeWidth={4}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="butt"
          />
          {showGroundElectrode && (
            <line
              x1={-buildingWidth / 2 - electrodeOffset}
              y1={-electrodeDepth}
              x2={buildingWidth / 2 + electrodeOffset}
              y2={-electrodeDepth}
              stroke="#22c55e"
              strokeWidth={STROKE_SCALE * 0.9}
              strokeDasharray={`${STROKE_SCALE * 3} ${STROKE_SCALE * 3}`}
            />
          )}
        </g>
      </svg>
      <button 
        onClick={resetView}
        className="absolute top-3 right-3 bg-slate-700/50 hover:bg-slate-600/80 text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
        aria-label="Resetar Zoom"
      >
        Resetar
      </button>
    </div>
  );
};

export default ProtectionVisualizer;
