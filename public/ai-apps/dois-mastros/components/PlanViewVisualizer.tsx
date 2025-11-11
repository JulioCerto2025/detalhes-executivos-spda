import React, { useState, useRef, useLayoutEffect, useMemo } from 'react';

interface PlanViewVisualizerProps {
  protectionRadiusGround1: number;
  protectionRadiusGround2: number;
  protectionRadiusObjectTop1?: number;
  protectionRadiusObjectTop2?: number;
  interactionRadius?: number;
  showObject?: boolean;
  objectWidth?: number;
  objectHeight?: number;
  objectDepth?: number;
  objectOffsetX?: number;
  distance: number;
}


interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const PlanViewVisualizer: React.FC<PlanViewVisualizerProps> = (props) => {
  const {
    protectionRadiusGround1 = 0,
    protectionRadiusGround2 = 0,
    protectionRadiusObjectTop1 = 0,
    protectionRadiusObjectTop2 = 0,
    interactionRadius = 0,
    showObject = false,
    objectWidth = 0,
    objectHeight = 0,
    objectDepth = 0,
    objectOffsetX = 0,
    distance = 0,
  } = props;

  const svgRef = useRef<SVGSVGElement>(null);
  const panState = useRef({ isPanning: false, startX: 0, startY: 0, initialViewBox: { x: 0, y: 0, width: 100, height: 100 } });
  
  const getInitialViewBox = (): ViewBox => {
    const PADDING = 1.2;

    if (protectionRadiusGround1 <= 0 && (!showObject || (protectionRadiusObjectTop1 ?? 0) <= 0)) {
        return { x: -50, y: -50, width: 100, height: 100 };
    }
    
    const r1 = showObject ? (protectionRadiusObjectTop1 ?? 0) : protectionRadiusGround1;
    const r2 = showObject ? (protectionRadiusObjectTop2 ?? 0) : protectionRadiusGround2;

    const xMin = -distance / 2 - r1;
    const xMax = distance / 2 + r2;
    const contentWidth = xMax - xMin;
    
    let yMax = Math.max(r1, r2);
    if(showObject){
        const Rp = protectionRadiusObjectTop1 ?? 0;
        const Ri = interactionRadius ?? 0;
        const d = distance;
        const connectionPossible = (Rp + Ri) > (d / 2) && Rp > 0 && Ri > 0;
        const crossover = connectionPossible && ((d / 2) ** 2 > Rp * (Rp + 2 * Ri));
        if (connectionPossible && !crossover) {
             const Yc_squared = Math.pow(Rp + Ri, 2) - Math.pow(d / 2, 2);
             const Yc = Math.sqrt(Math.max(0, Yc_squared));
             yMax = Math.max(yMax, (Yc * Rp / (Rp + Ri)));
        }
    }

    const contentHeight = yMax * 2;
    
    const finalWidth = contentWidth * PADDING;
    const finalHeight = contentHeight * PADDING;
    const midX = xMin + contentWidth / 2;
    const midY = 0;
    
    return {
        x: midX - finalWidth / 2,
        y: midY - finalHeight / 2,
        width: finalWidth,
        height: finalHeight,
    };
  };


  const [viewBox, setViewBox] = useState<ViewBox>(getInitialViewBox());
  const initialViewBox = useMemo(() => getInitialViewBox(), [protectionRadiusGround1, protectionRadiusGround2, distance, showObject, protectionRadiusObjectTop1, interactionRadius]);

  useLayoutEffect(() => {
    setViewBox(initialViewBox);
  }, [initialViewBox]);

  const FONT_SIZE = viewBox.width / 120;
  const STROKE_WIDTH = viewBox.width / 800;

  const MastCenter = ({ x, y }: { x: number, y: number}) => (
     <g>
        <circle cx={x} cy={y} r={FONT_SIZE * 0.3} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={STROKE_WIDTH} />
        <path d={`M ${x - FONT_SIZE*0.8} ${y} L ${x + FONT_SIZE*0.8} ${y} M ${x} ${y - FONT_SIZE*0.8} L ${x} ${y + FONT_SIZE*0.8}`} stroke="white" strokeWidth={STROKE_WIDTH * 1.5} />
     </g>
  );

  const StyledDimensionLabel = ({ x, y, children, bgColor = '#1e40af' }: { x: number, y: number, children: React.ReactNode, bgColor?: string }) => {
    const fontSize = FONT_SIZE;
    const textStr = React.Children.toArray(children).join('');
    const estWidth = textStr.length * fontSize * 0.6;
    const paddingX = fontSize * 0.4;
    const rectWidth = estWidth + 2 * paddingX;
    const rectHeight = fontSize * 1.4;
    return (
        <g>
            <rect x={x - rectWidth / 2} y={y - rectHeight / 2} width={rectWidth} height={rectHeight} rx={fontSize * 0.2} fill={bgColor} />
            <text x={x} y={y} fill="white" fontSize={fontSize} textAnchor="middle" dominantBaseline="middle">{children}</text>
        </g>
    );
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    panState.current = { isPanning: true, startX: e.clientX, startY: e.clientY, initialViewBox: { ...viewBox } };
    e.currentTarget.style.cursor = 'grabbing';
  };
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (panState.current.isPanning && svgRef.current) {
        const dx = e.clientX - panState.current.startX;
        const dy = e.clientY - panState.current.startY;
        const { width, height } = svgRef.current.getBoundingClientRect();
        const svgDx = dx * panState.current.initialViewBox.width / width;
        const svgDy = dy * panState.current.initialViewBox.height / height;
        setViewBox({ ...panState.current.initialViewBox, x: panState.current.initialViewBox.x - svgDx, y: panState.current.initialViewBox.y - svgDy });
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
    let newWidth = viewBox.width * zoomFactor;

    const MAX_ZOOM_IN_FACTOR = 20;
    const MAX_ZOOM_OUT_FACTOR = 0.1;
    const minWidth = initialViewBox.width / MAX_ZOOM_IN_FACTOR;
    const maxWidth = initialViewBox.width / MAX_ZOOM_OUT_FACTOR;
    
    newWidth = Math.max(minWidth, Math.min(newWidth, maxWidth));

    const { clientX, clientY } = e;
    const { left, top, width, height } = svgRef.current.getBoundingClientRect();
    const pointerX = clientX - left;
    const pointerY = clientY - top;
    const svgX = viewBox.x + (pointerX * viewBox.width / width);
    const svgY = viewBox.y + (pointerY * viewBox.height / height);
    
    const newHeight = newWidth * (viewBox.height / viewBox.width);
    const newX = svgX - (pointerX * newWidth / width);
    const newY = svgY - (pointerY * newHeight / height);
    setViewBox({ x: newX, y: newY, width: newWidth, height: newHeight });
  };

  const renderMasts = () => {
    if (protectionRadiusGround1 <= 0 && (!showObject || (protectionRadiusObjectTop1 ?? 0) <= 0)) {
      return <text x={0} y={0} fill="rgba(255,255,255,0.5)" textAnchor="middle" fontSize={FONT_SIZE}>Aguardando raios de proteção válidos...</text>;
    }

    const x1 = -distance / 2;
    const x2 = distance / 2;
    
    if (showObject) {
        const Rp = protectionRadiusObjectTop1 ?? 0;
        const Ri = interactionRadius ?? 0;
        const d = distance;
        
        const objectClipId = "object-protection-clip";
        const effectiveDepth = objectDepth > 0 ? objectDepth : objectWidth;
        const objRect = {
            x: objectOffsetX - objectWidth / 2,
            y: -effectiveDepth / 2,
            width: objectWidth,
            height: effectiveDepth,
        };

        let protectionPathData = '';

        const connectionPossible = (Rp + Ri) > (d / 2) && Rp > 0 && Ri > 0;
        const crossover = connectionPossible && ((d / 2) ** 2 > Rp * (Rp + 2 * Ri));
        const drawPeanut = connectionPossible && !crossover;
        
        if (drawPeanut) {
            // State A: Peanut Shape
            const Yc_squared = Math.pow(Rp + Ri, 2) - Math.pow(d / 2, 2);
            const Yc = Math.sqrt(Math.max(0, Yc_squared));
            const tx_left_x = (-d/2) * (Ri / (Rp + Ri));
            const ty_common = (Yc * Rp / (Rp + Ri));
            const tx_right_x = -tx_left_x;
            
            const p_top_left = { x: tx_left_x, y: ty_common };
            const p_bottom_left = { x: tx_left_x, y: -ty_common };
            const p_top_right = { x: tx_right_x, y: ty_common };
            const p_bottom_right = { x: tx_right_x, y: -ty_common };
            
            const largeArcFlag = 1;
            const sweepFlag = 1;
            const bridgeArcFlag = 0;
            const bridgeSweepFlag = 0;
            protectionPathData = `
                M ${p_top_left.x}, ${p_top_left.y}
                A ${Rp},${Rp} 0 ${largeArcFlag} ${sweepFlag} ${p_bottom_left.x},${p_bottom_left.y}
                A ${Ri},${Ri} 0 ${bridgeArcFlag} ${bridgeSweepFlag} ${p_bottom_right.x},${p_bottom_right.y}
                A ${Rp},${Rp} 0 ${largeArcFlag} ${sweepFlag} ${p_top_right.x},${p_top_right.y}
                A ${Ri},${Ri} 0 ${bridgeArcFlag} ${bridgeSweepFlag} ${p_top_left.x},${p_top_left.y}
                Z
            `;

        } else {
             // State B/C: Two separate circles
            const r = Rp;
            if (r > 0) {
                const circle1Path = `M ${x1 - r} 0 A ${r} ${r} 0 1 1 ${x1 + r} 0 A ${r} ${r} 0 1 1 ${x1 - r} 0 Z`;
                const circle2Path = `M ${x2 - r} 0 A ${r} ${r} 0 1 1 ${x2 + r} 0 A ${r} ${r} 0 1 1 ${x2 - r} 0 Z`;
                protectionPathData = circle1Path + ' ' + circle2Path;
            }
        }

        return (
            <g>
                <defs>
                    {protectionPathData && (
                        <clipPath id={objectClipId}>
                            <path d={protectionPathData} />
                        </clipPath>
                    )}
                </defs>

                {/* Zona de Proteção */}
                {protectionPathData && (
                     <path d={protectionPathData} fill="rgba(169, 174, 214, 0.2)" stroke="#a9aed6" strokeWidth={STROKE_WIDTH} />
                )}

                {/* Objeto */}
                {objectWidth > 0 && (
                    <g>
                        {/* Área não protegida (vermelha) */}
                        <rect {...objRect} fill="rgba(239, 68, 68, 0.4)" />
                        
                        {/* Área protegida (azul), recortada pela zona de proteção */}
                        {protectionPathData && (
                            <rect {...objRect} fill="rgba(59, 130, 246, 0.5)" clipPath={`url(#${objectClipId})`} />
                        )}
                        
                        {/* Contorno do objeto */}
                        <rect {...objRect} fill="none" stroke="rgba(255, 255, 255, 0.7)" strokeWidth={STROKE_WIDTH/2} />
                    </g>
                )}
                
                {/* Centros dos Mastros (desenhados por cima) */}
                <circle cx={x1} cy={0} r={FONT_SIZE * 0.4} fill="rgba(169, 174, 214, 0.5)" stroke="#a9aed6" strokeWidth={STROKE_WIDTH} />
                <circle cx={x2} cy={0} r={FONT_SIZE * 0.4} fill="rgba(169, 174, 214, 0.5)" stroke="#a9aed6" strokeWidth={STROKE_WIDTH} />
            </g>
        );
    }

    // Vista padrão (sem objeto, círculos no solo)
    const clipId = "two-mast-plan-clip";
    return (
        <g>
            <defs>
                <clipPath id={clipId}>
                    <circle cx={x1} cy={0} r={protectionRadiusGround1} />
                    <circle cx={x2} cy={0} r={protectionRadiusGround2} />
                </clipPath>
            </defs>
            <rect x="-10000" y="-10000" width="20000" height="20000" fill="rgba(59, 130, 246, 0.3)" clipPath={`url(#${clipId})`} />
            <circle cx={x1} cy={0} r={protectionRadiusGround1} fill="none" stroke="#3b82f6" strokeWidth={STROKE_WIDTH * 1.5} />
            <circle cx={x2} cy={0} r={protectionRadiusGround2} fill="none" stroke="#3b82f6" strokeWidth={STROKE_WIDTH * 1.5} />
            <MastCenter x={x1} y={0} />
            <MastCenter x={x2} y={0} />
        </g>
    )
  }

  const renderContent = () => {
    return(
        <g>
            <line x1="-10000" y1="0" x2="10000" y2="0" stroke="#475569" strokeWidth={STROKE_WIDTH} />
            <line x1="0" y1="-10000" x2="0" y2="10000" stroke="#475569" strokeWidth={STROKE_WIDTH} />
            
            {renderMasts()}
        </g>
    )
  }

  return (
    <div className="w-full h-full bg-slate-950/50 rounded-lg p-4 overflow-hidden relative group">
      <svg
        ref={svgRef} width="100%" height="100%"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet" className="cursor-grab"
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUpOrLeave} onMouseLeave={handleMouseUpOrLeave} onWheel={handleWheel}
      >
        {renderContent()}
      </svg>
      <button 
        onClick={() => setViewBox(initialViewBox)}
        className="absolute top-3 right-3 bg-slate-700/50 hover:bg-slate-600/80 text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
        aria-label="Resetar"
      >
        Resetar
      </button>
    </div>
  );
};

export default PlanViewVisualizer;