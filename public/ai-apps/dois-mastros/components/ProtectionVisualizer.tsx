import React, { useState, useRef, useLayoutEffect, useMemo } from 'react';

interface SafetyDistanceInfo {
    actualDistance: number;
    isSafe: boolean;
    closestMast: 1 | 2;
}

interface ProtectionVisualizerProps {
  sphereRadius: number;
  mastHeight1: number;
  mastHeight2: number;
  distance: number;
  protectionRadius1: number;
  protectionRadius2: number;
  penetrationHeight?: number | null; 
  showObject?: boolean;
  objectWidth?: number;
  objectHeight?: number;
  objectOffsetX?: number;
  safetyDistanceInfo?: SafetyDistanceInfo;
}

interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ProtectionVisualizer: React.FC<ProtectionVisualizerProps> = (props) => {
  const {
      sphereRadius, mastHeight1, mastHeight2 = 0, distance = 0, protectionRadius1, protectionRadius2 = 0, penetrationHeight,
      showObject = false, objectWidth = 5, objectHeight = 10, objectOffsetX = 0,
      safetyDistanceInfo
  } = props;
  
  const svgRef = useRef<SVGSVGElement>(null);
  const panState = useRef({ isPanning: false, startX: 0, startY: 0, initialViewBox: { x: 0, y: 0, width: 100, height: 100 } });
  
  const getInitialViewBox = (): ViewBox => {
    const R = sphereRadius;
    const PADDING = 1.2; 
    
    if (mastHeight1 <= 0 || protectionRadius1 < 0) {
        return { x: -50, y: -50, width: 100, height: 100 };
    }

    const x1 = -distance / 2;
    const x2 = distance / 2;
    const xMin = x1 - protectionRadius1;
    const xMax = x2 + protectionRadius2;
    const contentWidth = xMax - xMin;

    const yMax = Math.max(mastHeight1, mastHeight2);
    // Heuristic for dimension space: 10% of content width
    const yMin = -contentWidth * 0.1; 
    const contentHeight = yMax - yMin;

    const finalWidth = contentWidth * PADDING;
    const finalHeight = contentHeight * PADDING;

    const centerX = xMin + contentWidth / 2;
    const centerY = yMin + contentHeight / 2;

    const x = centerX - finalWidth / 2;
    const y = centerY - finalHeight / 2;
    
    return { x, y, width: finalWidth, height: finalHeight };
  };

  const [viewBox, setViewBox] = useState<ViewBox>(getInitialViewBox());
  const initialViewBox = useMemo(() => getInitialViewBox(), [mastHeight1, mastHeight2, distance, sphereRadius, protectionRadius1, protectionRadius2, penetrationHeight]);

  useLayoutEffect(() => {
    setViewBox(initialViewBox);
  }, [initialViewBox]);

  const FONT_SIZE = viewBox.width / 120;
  const STROKE_WIDTH = viewBox.width / 800;

  const getTwoMastPaths = (x1:number, h1:number, r1:number, x2:number, h2:number, r2:number) => {
      const R = sphereRadius;
      const path1 = `M ${x1 - r1},0 A ${R},${R} 0 0 1 ${x1},${h1}`;
      const sweepFlag = 1; // Always sweep in the same direction for consistency
      const path2 = `A ${R},${R} 0 0 ${sweepFlag} ${x2},${h2}`;
      const path3 = `A ${R},${R} 0 0 1 ${x2 + r2},0`;
      const arcPathData = `${path1} ${path2} ${path3}`;
      const pathData = `${arcPathData} Z`;
      return { pathData, arcPathData };
  };

  const getSingleMastPathsForClipping = (x: number, h: number, rp: number) => {
      const R = sphereRadius;
      if (rp <= 0) return { pathData: '', arcPathData: '' };
      const pathData = `M ${x - rp},0 A ${R},${R} 0 0 1 ${x},${h} A ${R},${R} 0 0 1 ${x + rp},0 Z`;
      const arcPathData = `M ${x - rp},0 A ${R},${R} 0 0 1 ${x},${h} A ${R},${R} 0 0 1 ${x + rp},0`;
      return { pathData, arcPathData };
  };
  
  const TextWithBackground = ({ x, y, children, bgColor = '#1e40af', fontSize: propFontSize }: { x: number, y: number, children: React.ReactNode, bgColor?: string, fontSize?: number }) => {
    const fontSize = propFontSize || FONT_SIZE;
    const textStr = React.Children.toArray(children).join('');
    const estWidth = textStr.length * fontSize * 0.6;
    const paddingX = fontSize * 0.4;
    const rectWidth = estWidth + 2 * paddingX;
    const rectHeight = fontSize * 1.4;
    return (
        <g transform={`translate(${x}, ${y}) scale(1, -1)`}>
            <rect x={-rectWidth / 2} y={-rectHeight / 2} width={rectWidth} height={rectHeight} rx={fontSize * 0.2} fill={bgColor} />
            <text x={0} y={0} fill="white" fontSize={fontSize} textAnchor="middle" dominantBaseline="middle">{children}</text>
        </g>
    );
  };

  const StyledDimensionLabel = ({ x, y, children }: { x: number, y: number, children: React.ReactNode }) => (
    // FIX: Pass content as an explicit 'children' prop to resolve TypeScript error.
    <TextWithBackground x={x} y={y} children={children} bgColor="#1e40af" />
  );

  const VerticalTextWithBackground = ({ x, y, children }: { x: number, y: number, children: React.ReactNode }) => {
    const fontSize = FONT_SIZE;
    const textStr = React.Children.toArray(children).join('');
    const estWidth = textStr.length * fontSize * 0.6;
    const paddingX = fontSize * 0.4;
    const rectWidth = estWidth + 2 * paddingX;
    const rectHeight = fontSize * 1.4;
    return (
        <g transform={`translate(${x}, ${y}) rotate(-90) scale(1, -1)`}>
            <rect x={-rectWidth / 2} y={-rectHeight / 2} width={rectWidth} height={rectHeight} rx={fontSize * 0.2} fill="#1e40af" />
            <text x={0} y={0} fill="white" fontSize={fontSize} textAnchor="middle" dominantBaseline="middle">{children}</text>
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
        setViewBox({ ...panState.current.initialViewBox, x: panState.current.initialViewBox.x - svgDx, y: panState.current.initialViewBox.y + svgDy });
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
  
  const renderMastMode = () => {
    if (mastHeight1 <= 0) {
        return <text x={0} y={-viewBox.height / 3} fill="rgba(255,255,255,0.4)" textAnchor="middle" fontSize={FONT_SIZE*1.2} transform="scale(1,-1)">Aguardando parâmetros válidos...</text>;
    }
    const R = sphereRadius;
    
    return <>
       <defs>
            <clipPath id="above-ground-clip">
                <rect x={-10000} y="0" width="20000" height="10000" />
            </clipPath>
        </defs>
        
        <g clipPath="url(#above-ground-clip)">
            {(() => {
                const x1_mast = -distance / 2;
                const x2_mast = distance / 2;
                const showCombinedProtection = penetrationHeight !== null;
                let combinedPaths: { pathData: string, arcPathData: string } | null = null;
                let paths1 = { pathData: '', arcPathData: '' };
                let paths2 = { pathData: '', arcPathData: '' };

                if (showCombinedProtection) {
                    combinedPaths = getTwoMastPaths(x1_mast, mastHeight1, protectionRadius1, x2_mast, mastHeight2, protectionRadius2);
                } else {
                    paths1 = getSingleMastPathsForClipping(x1_mast, mastHeight1, protectionRadius1);
                    paths2 = getSingleMastPathsForClipping(x2_mast, mastHeight2, protectionRadius2);
                }

                return (
                    <>
                         {showCombinedProtection ? (
                            <>
                                <defs>
                                    <clipPath id="mast-protection-clip-combined">
                                        <path d={combinedPaths?.pathData} />
                                    </clipPath>
                                </defs>
                                <path d={combinedPaths?.pathData} fill="rgba(59, 130, 246, 0.3)" />
                                <path d={combinedPaths?.arcPathData} fill="none" stroke="#f97316" strokeWidth={STROKE_WIDTH * 1.5} strokeDasharray={`${STROKE_WIDTH*8} ${STROKE_WIDTH*8}`}/>
                            </>
                        ) : (
                            <>
                                <defs>
                                   <clipPath id="individual-union-clip">
                                        <path d={paths1.pathData} />
                                        <path d={paths2.pathData} />
                                   </clipPath>
                               </defs>
                                <rect x="-10000" y="0" width="20000" height="10000" fill="rgba(59, 130, 246, 0.3)" clipPath="url(#individual-union-clip)" />
                                <path d={paths1.arcPathData} fill="none" stroke="#f97316" strokeWidth={STROKE_WIDTH * 1.5} strokeDasharray={`${STROKE_WIDTH*8} ${STROKE_WIDTH*8}`}/>
                                <path d={paths2.arcPathData} fill="none" stroke="#f97316" strokeWidth={STROKE_WIDTH * 1.5} strokeDasharray={`${STROKE_WIDTH*8} ${STROKE_WIDTH*8}`}/>
                            </>
                        )}
                        <line x1={x1_mast} y1="0" x2={x1_mast} y2={mastHeight1} stroke="#e2e8f0" strokeWidth={STROKE_WIDTH * 2} />
                        <line x1={x2_mast} y1="0" x2={x2_mast} y2={mastHeight2} stroke="#e2e8f0" strokeWidth={STROKE_WIDTH * 2} />
                    </>
                );
            })()}
        </g>
        
        {/* Labels (drawn on top of everything) */}
        <VerticalTextWithBackground x={-distance/2 - FONT_SIZE * 2} y={mastHeight1 / 2} children={`h1 = ${mastHeight1.toFixed(1)}m`} />
        <VerticalTextWithBackground x={distance/2 + FONT_SIZE * 2} y={mastHeight2 / 2} children={`h2 = ${mastHeight2.toFixed(1)}m`} />
        
        {penetrationHeight !== null && penetrationHeight > 0 && (() => {
            const sag_x_offset_from_center = ((h1, h2, d) => {
              if (h1 === h2) return 0;
              const term = (R**2 - ((d/2)**2) - (((h1-h2)/2)**2));
              if (term < 0) return 0; // Should not happen if hp is calculated
              return (d/2) - ( ( (h1+h2)/2 + Math.sqrt(term) - R - h1 )**2 + (d/2)**2 - (h2-h1)**2 ) / (2 * (d))
            })(mastHeight1, mastHeight2, distance);
            
            const sag_x = mastHeight1 > mastHeight2 ? sag_x_offset_from_center : -sag_x_offset_from_center;

            // --- Anti-collision logic ---
            const threshold = FONT_SIZE * 5; 
            const isCloseToMast1 = Math.abs(sag_x - (-distance / 2)) < threshold;
            const isCloseToMast2 = Math.abs(sag_x - (distance / 2)) < threshold;
            
            let hpLabelY = penetrationHeight / 2;
            const minY = FONT_SIZE * 2.5; 
            if(hpLabelY < minY) hpLabelY = minY;

            if (isCloseToMast1 || isCloseToMast2) {
                hpLabelY = penetrationHeight + FONT_SIZE * 2.0; // Move it clearly above the line
            }

            return <>
              <line x1={sag_x} y1={0} x2={sag_x} y2={penetrationHeight} stroke="rgba(59, 130, 246, 0.7)" strokeWidth={STROKE_WIDTH} strokeDasharray={`${STROKE_WIDTH*5} ${STROKE_WIDTH*5}`} />
              <TextWithBackground x={sag_x} y={hpLabelY} children={`hp = ${penetrationHeight.toFixed(2)}m`} />
            </>
        })()}

        {/* Dimension Lines */}
        {renderDimensionLines()}
    </>;
  };
  
  const Tick: React.FC<{ x: number, y: number, tickSize: number, tickStrokeStyle: any }> = ({ x, y, tickSize, tickStrokeStyle }) => (
    <line x1={x} y1={y - tickSize / 2} x2={x} y2={y + tickSize / 2} {...tickStrokeStyle} />
  );

  const renderDimensionLines = () => {
    const fontSize = FONT_SIZE;
    const lineY_d = -fontSize * 2.5;
    const textY_d = lineY_d;
    const lineY_rp = -fontSize * 5;
    const textY_rp = lineY_rp;
    const tickSize = fontSize * 0.4;
    const strokeStyle = { stroke: "rgba(203, 213, 225, 0.5)", strokeWidth: STROKE_WIDTH };
    const tickStrokeStyle = { ...strokeStyle, strokeWidth: STROKE_WIDTH * 1.5, stroke: "rgba(203, 213, 225, 0.8)"};
    
    const x1_mast = -distance / 2;
    const x2_mast = distance / 2;
    const rp1 = protectionRadius1;
    const rp2 = protectionRadius2;
    const extLineBottomY_d = lineY_d - fontSize * 0.4;
    const extLineBottomY_rp = lineY_rp - fontSize * 0.4;
    const d_labelText = `d = ${distance.toFixed(1)}m`;
    const d_labelWidth = (d_labelText.length * fontSize * 0.6) + (fontSize * 0.8);
    const rp1_labelText = `Rp1 = ${rp1.toFixed(2)}m`;
    const rp1_labelWidth = (rp1_labelText.length * fontSize * 0.6) + (fontSize * 0.8);
    const rp2_labelText = `Rp2 = ${rp2.toFixed(2)}m`;
    const rp2_labelWidth = (rp2_labelText.length * fontSize * 0.6) + (fontSize * 0.8);
    return (
        <g>
            <line x1={x1_mast} y1={0} x2={x1_mast} y2={extLineBottomY_d} {...strokeStyle} /><line x1={x2_mast} y1={0} x2={x2_mast} y2={extLineBottomY_d} {...strokeStyle} />
            <line x1={x1_mast} y1={lineY_d} x2={0 - d_labelWidth / 2} y2={lineY_d} {...strokeStyle} /><line x1={0 + d_labelWidth / 2} y1={lineY_d} x2={x2_mast} y2={lineY_d} {...strokeStyle} />
            <Tick x={x1_mast} y={lineY_d} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} /><Tick x={x2_mast} y={lineY_d} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} />
            <StyledDimensionLabel x={0} y={textY_d} children={d_labelText} />
            {rp1 > 0 && (<><line x1={x1_mast - rp1} y1={0} x2={x1_mast - rp1} y2={extLineBottomY_rp} {...strokeStyle} /><line x1={x1_mast} y1={extLineBottomY_d + fontSize * 0.4} x2={x1_mast} y2={extLineBottomY_rp} {...strokeStyle} /><line x1={x1_mast - rp1} y1={lineY_rp} x2={x1_mast - rp1 / 2 - rp1_labelWidth / 2} y2={lineY_rp} {...strokeStyle} /><line x1={x1_mast - rp1 / 2 + rp1_labelWidth / 2} y1={lineY_rp} x2={x1_mast} y2={lineY_rp} {...strokeStyle} /><Tick x={x1_mast - rp1} y={lineY_rp} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} /><Tick x={x1_mast} y={lineY_rp} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} /><StyledDimensionLabel x={x1_mast - rp1 / 2} y={textY_rp} children={rp1_labelText} /></>)}
            {rp2 > 0 && (<><line x1={x2_mast + rp2} y1={0} x2={x2_mast + rp2} y2={extLineBottomY_rp} {...strokeStyle} /><line x1={x2_mast} y1={extLineBottomY_d + fontSize * 0.4} x2={x2_mast} y2={extLineBottomY_rp} {...strokeStyle} /><line x1={x2_mast} y1={lineY_rp} x2={x2_mast + rp2 / 2 - rp2_labelWidth/2} y2={lineY_rp} {...strokeStyle} /><line x1={x2_mast + rp2 / 2 + rp2_labelWidth/2} y1={lineY_rp} x2={x2_mast + rp2} y2={lineY_rp} {...strokeStyle} /><Tick x={x2_mast} y={lineY_rp} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} /><Tick x={x2_mast + rp2} y={lineY_rp} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} /><StyledDimensionLabel x={x2_mast + rp2 / 2} y={textY_rp} children={rp2_labelText} /></>)}
        </g>
    );
  }

  const renderSafetyDimension = () => {
    if (!safetyDistanceInfo || !showObject || !objectWidth || !objectHeight || safetyDistanceInfo.actualDistance === 0) return null;
    
    const ref_mast_x = safetyDistanceInfo.closestMast === 1 ? -distance/2 : distance/2;
    const obj_y = objectHeight;
    const obj_x_left = objectOffsetX - objectWidth / 2;
    const obj_x_right = objectOffsetX + objectWidth / 2;

    const horiz_dist_left = Math.abs(ref_mast_x - obj_x_left);
    const horiz_dist_right = Math.abs(ref_mast_x - obj_x_right);

    const closest_obj_x = horiz_dist_left < horiz_dist_right ? obj_x_left : obj_x_right;

    const color = safetyDistanceInfo.isSafe ? '#22c55e' : '#ef4444';
    const midX = (ref_mast_x + closest_obj_x) / 2;
    const lineY = obj_y;
    
    return (
        <g>
            <line 
                x1={ref_mast_x} y1={lineY} 
                x2={closest_obj_x} y2={lineY} 
                stroke={color}
                strokeWidth={STROKE_WIDTH * 2}
                strokeDasharray={`${STROKE_WIDTH*6} ${STROKE_WIDTH*6}`}
            />
            <TextWithBackground 
                x={midX} y={lineY + FONT_SIZE * 1.5} 
                bgColor={color} 
                fontSize={FONT_SIZE * 0.9}
                children={`${safetyDistanceInfo.actualDistance.toFixed(2)}m`}
            />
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
        <g transform="scale(1, -1)">
          <line x1="-10000" y1="0" x2="10000" y2="0" stroke="#64748b" strokeWidth={STROKE_WIDTH * 2.5} />
          
          {renderMastMode()}

           {showObject && objectWidth > 0 && objectHeight > 0 && (() => {
               const objectClipId = (penetrationHeight !== null) ? 'mast-protection-clip-combined' : 'individual-union-clip';
               const objectX = objectOffsetX - objectWidth / 2;
               
               return (
                 <g>
                    <rect x={objectX} y={0} width={objectWidth} height={objectHeight} fill="rgba(220, 38, 38, 0.5)" stroke="rgba(255, 255, 255, 0.3)" strokeWidth={STROKE_WIDTH/2} />
                    <rect x={objectX} y={0} width={objectWidth} height={objectHeight} fill="rgba(22, 163, 74, 0.5)" clipPath={`url(#${objectClipId})`}/>
                    <rect x={objectX} y={0} width={objectWidth} height={objectHeight} fill="none" stroke="rgba(255, 255, 255, 0.9)" strokeWidth={STROKE_WIDTH/2} />
                 </g>
               )
           })()}

            {renderSafetyDimension()}
           
        </g>
      </svg>
      <button 
        onClick={() => setViewBox(initialViewBox)}
        className="absolute top-3 right-3 bg-slate-700/50 hover:bg-slate-600/80 text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
        aria-label="Resetar Zoom"
      >
        Resetar Zoom
      </button>
    </div>
  );
};

export default ProtectionVisualizer;