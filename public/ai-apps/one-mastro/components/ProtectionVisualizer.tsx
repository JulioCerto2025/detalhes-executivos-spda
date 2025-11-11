import React, { useState, useRef, useLayoutEffect } from 'react';
import { Dimension, Point, DimensionAttachment, ViewBox } from '../types';

interface ProtectionVisualizerProps {
  sphereRadius: number;
  mastHeight: number;
  protectionRadius: number;
  
  // Analysis object props
  showObject?: boolean;
  objectWidth?: number;
  objectHeight?: number;
  objectOffsetX?: number;
  
  // Automatic Safety Dimension Props
  actualSafetyDistance: number;
  safetyStatus: 'ok' | 'fail';

  // New props for contextual alerts
  protectionRadiusObjectTop: number;
  isObjectProtected: boolean;

  // New prop to control message rendering
  renderMessageExternally?: boolean;

  // New prop for static summary view
  isSummaryView?: boolean;

  // New props for synchronized view
  viewBox?: ViewBox | null;
  setViewBox?: (viewBox: ViewBox) => void;
}

const ProtectionVisualizer: React.FC<ProtectionVisualizerProps> = (props) => {
  const {
      sphereRadius, mastHeight, protectionRadius,
      showObject = false, objectWidth = 5, objectHeight = 10, objectOffsetX = 0,
      actualSafetyDistance, safetyStatus,
      isObjectProtected,
      renderMessageExternally = false,
      isSummaryView = false,
      viewBox: controlledViewBox,
      setViewBox: setControlledViewBox,
  } = props;
  
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const panState = useRef({ isPanning: false, startX: 0, startY: 0, initialViewBox: { x: 0, y: 0, width: 100, height: 100 } });
  
  const getInitialViewBox = (): ViewBox => {
    // These values create a well-composed frame for the default scenario.
    const PADDING_X = 1.4; // Provides comfortable horizontal space.
    const PADDING_Y_TOP_FACTOR = 1.2; // 20% space above the mast.
    const PADDING_Y_BOTTOM_FACTOR = 0.5; // 50% of mast height as space below ground, for labels.

    if (mastHeight <= 0 || protectionRadius <= 0) {
        return { x: -50, y: -50, width: 100, height: 100 };
    }

    // Define the ideal view in world coordinates.
    const desiredViewWidth = (protectionRadius * 2) * PADDING_X;
    const desiredViewHeight = mastHeight * (PADDING_Y_TOP_FACTOR + PADDING_Y_BOTTOM_FACTOR);
    
    // Center the view horizontally, position it vertically to show ground.
    const desiredX = -desiredViewWidth / 2;
    const desiredY = -mastHeight * PADDING_Y_TOP_FACTOR;

    // Get container dimensions and aspect ratio.
    const containerWidth = containerRef.current?.clientWidth || 1;
    const containerHeight = containerRef.current?.clientHeight || 1;
    const containerAspect = containerWidth / containerHeight;
    const desiredAspect = desiredViewWidth / desiredViewHeight;

    let finalViewBoxWidth = desiredViewWidth;
    let finalViewBoxHeight = desiredViewHeight;

    // Adjust the final viewbox to fit the container without distorting the content.
    if (containerAspect > desiredAspect) { // Container is wider than our desired view
        finalViewBoxWidth = desiredViewHeight * containerAspect;
    } else { // Container is taller
        finalViewBoxHeight = desiredViewWidth / containerAspect;
    }
    
    // Recenter the final viewbox.
    const x = desiredX - (finalViewBoxWidth - desiredViewWidth) / 2;
    const y = desiredY - (finalViewBoxHeight - desiredViewHeight) / 2;

    return { x, y, width: finalViewBoxWidth, height: finalViewBoxHeight };
  };

  const isControlled = controlledViewBox !== undefined && setControlledViewBox !== undefined;

  const [internalViewBox, setInternalViewBox] = useState<ViewBox>(getInitialViewBox());

  const viewBox = isControlled && controlledViewBox ? controlledViewBox : internalViewBox;
  const setViewBox = isControlled && setControlledViewBox ? setControlledViewBox : setInternalViewBox;

  useLayoutEffect(() => {
    // This effect now initializes or updates the view based on external changes or resizes.
    const handleResize = () => setViewBox(getInitialViewBox());
    window.addEventListener('resize', handleResize);
    handleResize(); // Initial call
    return () => window.removeEventListener('resize', handleResize);
  }, [mastHeight, sphereRadius, protectionRadius]);

  if (!viewBox) {
  return <div className="w-full h-full min-h-0 bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-400">Loading visualization...</div>;
  }

  const FONT_SIZE = viewBox.width / (isSummaryView ? 35 : 60);
  const STROKE_SCALE = viewBox.width / 150;

  const TextWithBackground = ({ x, y, children, bgColor = '#1e40af', fontSize: propFontSize }: { x: number, y: number, children: React.ReactNode, bgColor?: string, fontSize?: number }) => {
    const fontSize = propFontSize || FONT_SIZE;
    const textStr = React.Children.toArray(children).join('');
    const estWidth = textStr.length * fontSize * 0.6;
    const paddingX = fontSize * 0.5;
    const rectWidth = estWidth + 2 * paddingX;
    const rectHeight = fontSize * 1.5;
    const rectX = x - rectWidth / 2;
    const rectY = y - rectHeight / 2;
    return (
        <g>
            <rect x={rectX} y={rectY} width={rectWidth} height={rectHeight} rx={fontSize * 0.2} fill={bgColor} />
            <text x={x} y={y} fill="white" fontSize={fontSize} textAnchor="middle" dominantBaseline="middle">{children}</text>
        </g>
    );
  };

  const StyledDimensionLabel = ({ x, y, children, fontSize: propFontSize }: { x: number, y: number, children: React.ReactNode, fontSize?: number }) => {
      const fontSize = propFontSize || FONT_SIZE * 0.8;
      const textStr = React.Children.toArray(children).join('');
      const estWidth = textStr.length * fontSize * 0.6;
      const paddingX = fontSize * 0.5;
      const rectWidth = estWidth + 2 * paddingX;
      const rectHeight = fontSize * 1.5;
      return (
          <g transform={`translate(${x}, ${y}) scale(1, -1)`}>
              <rect x={-rectWidth / 2} y={-rectHeight / 2} width={rectWidth} height={rectHeight} rx={fontSize * 0.2} fill="#1e40af" />
              <text x={0} y={0} fill="white" fontSize={fontSize} textAnchor="middle" dominantBaseline="middle">{children}</text>
          </g>
      );
  };

  const VerticalTextWithBackground = ({ x, y, children }: { x: number, y: number, children: React.ReactNode }) => {
    const fontSize = FONT_SIZE;
    const textStr = React.Children.toArray(children).join('');
    const estWidth = textStr.length * fontSize * 0.6;
    const paddingX = fontSize * 0.5;
    const rectWidth = estWidth + 2 * paddingX;
    const rectHeight = fontSize * 1.5;
    const rectX = -rectWidth / 2;
    const rectY = -rectHeight / 2;
    return (
        <g transform={`translate(${x}, ${y}) rotate(-90)`}>
            <rect x={rectX} y={rectY} width={rectWidth} height={rectHeight} rx={fontSize * 0.2} fill="#1e40af" />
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
    const { clientX, clientY } = e;
    const { left, top, width, height } = svgRef.current.getBoundingClientRect();
    const pointerX = clientX - left;
    const pointerY = clientY - top;
    const svgX = viewBox.x + (pointerX * viewBox.width / width);
    const svgY = viewBox.y + (pointerY * viewBox.height / height);
    const newWidth = viewBox.width * zoomFactor;
    const newHeight = viewBox.height * zoomFactor;
    const newX = svgX - (pointerX * newWidth / width);
    const newY = svgY - (pointerY * newHeight / height);
    setViewBox({ x: newX, y: newY, width: newWidth, height: newHeight });
  };
  
   const renderSafetyDimension = () => {
    if (!showObject || objectHeight <= 0 || mastHeight <= 0) return null;

    const startX = 0;
    const objectEdgeX = (Math.abs(objectOffsetX) - (objectWidth / 2)) * Math.sign(objectOffsetX);
    
    // Don't draw if object is wrapped around mast or distance is zero
    if (actualSafetyDistance <= 0) {
        return null;
    }

    const lineY = objectHeight;
    const color = safetyStatus === 'ok' ? '#3b82f6' // blue-500
                : '#ef4444'; // red-500
    const bgColor = safetyStatus === 'ok' ? '#1d4ed8' // blue-700
                    : '#b91c1c'; // red-700

    return (
        <g>
            {/* Vertical helper lines */}
            <line x1={startX} y1={0} x2={startX} y2={lineY} stroke={color} strokeWidth={STROKE_SCALE * 0.5} strokeDasharray={`${STROKE_SCALE*2} ${STROKE_SCALE*2}`} />
            <line x1={objectEdgeX} y1={0} x2={objectEdgeX} y2={lineY} stroke={color} strokeWidth={STROKE_SCALE * 0.5} strokeDasharray={`${STROKE_SCALE*2} ${STROKE_SCALE*2}`} />
            
            {/* Horizontal dimension line */}
            <line x1={startX} y1={lineY} x2={objectEdgeX} y2={lineY} stroke={color} strokeWidth={STROKE_SCALE * 0.75} />
            
            {/* Ticks */}
            <line x1={startX} y1={lineY - FONT_SIZE*0.3} x2={startX} y2={lineY + FONT_SIZE*0.3} stroke={color} strokeWidth={STROKE_SCALE * 0.75} />
            <line x1={objectEdgeX} y1={lineY - FONT_SIZE*0.3} x2={objectEdgeX} y2={lineY + FONT_SIZE*0.3} stroke={color} strokeWidth={STROKE_SCALE * 0.75} />
            
            {/* Label */}
            <g transform={`translate(${(startX + objectEdgeX) / 2}, ${lineY + FONT_SIZE * 0.5}) scale(1, -1)`}>
               <TextWithBackground x={0} y={-FONT_SIZE * 1.5} bgColor={bgColor} fontSize={FONT_SIZE} children={`${actualSafetyDistance.toFixed(2)}m`} />
            </g>
        </g>
    );
  };

  const renderVisualizerContent = () => {
    const R = sphereRadius;
    
    // Path data generation
    const getSingleMastPaths = (x: number, h: number, rp: number) => {
        if (rp <= 0) return { pathData: '', arcPathData: '' };
        const pathData = `M ${x - rp},0 A ${R},${R} 0 0 1 ${x},${h} A ${R},${R} 0 0 1 ${x + rp},0 Z`;
        const arcPathData = `M ${x - rp},0 A ${R},${R} 0 0 1 ${x},${h} A ${R},${R} 0 0 1 ${x + rp},0`;
        return { pathData, arcPathData };
    };

    const paths = getSingleMastPaths(0, mastHeight, protectionRadius);
    const clipPathId = "mast-protection-clip";

    return <>
       <defs>
            <clipPath id={clipPathId}>
                <path d={paths.pathData} />
            </clipPath>
            <clipPath id="above-ground-clip">
                <rect x={-100000} y="0" width="200000" height="100000" />
            </clipPath>
        </defs>
        
        <g clipPath="url(#above-ground-clip)">
            {/* Protection Zone */}
            <path d={paths.pathData} fill="rgba(59, 130, 246, 0.3)" />
            <path d={paths.arcPathData} fill="none" stroke="#f97316" strokeWidth={STROKE_SCALE * 0.5} strokeDasharray={`${STROKE_SCALE*3} ${STROKE_SCALE*3}`}/>
            
            {/* Mast */}
            <line x1="0" y1="0" x2="0" y2={mastHeight} stroke="#e2e8f0" strokeWidth={STROKE_SCALE * 1.2} />
        </g>

        {/* Labels (drawn on top of everything, stay in view) */}
        <g transform="scale(1, -1)">
            {/* 'h' label next to mast */}
            <VerticalTextWithBackground 
                x={(showObject && objectOffsetX < 0) ? FONT_SIZE * 1.5 : -FONT_SIZE * 1.5} 
                y={-mastHeight / 2} 
                children={`h = ${mastHeight.toFixed(1)}m`} 
            />

            {/* ZPR Label Box */}
            <g transform={`translate(${-FONT_SIZE * 7.5}, 0)`}>
              {(() => {
                  const boxWidth = FONT_SIZE * 5;
                  const boxHeight = FONT_SIZE * 2;
                  const textFontSize = FONT_SIZE * 1.2;
                  const textColor = "rgba(203, 213, 225, 1)"; // slate-300
                  const separatorColor = "rgba(100, 116, 139, 1)"; // slate-500
                  const textPaddingX = FONT_SIZE * 0.5;

                  return (
                      <g>
                          {/* Top background (ZPR 0b) - above ground */}
                          <rect 
                              x={0}
                              y={-boxHeight} 
                              width={boxWidth} 
                              height={boxHeight} 
                              fill="#475569" // slate-600
                          />

                          {/* Bottom background (ZPR 1) - below ground */}
                          <rect 
                              x={0}
                              y="0" 
                              width={boxWidth} 
                              height={boxHeight} 
                              fill="#1e293b" // slate-800
                          />
                          
                          {/* Separator line */}
                          <line 
                              x1={0} y1="0" 
                              x2={boxWidth} y2="0" 
                              stroke={separatorColor} 
                              strokeWidth={STROKE_SCALE} 
                          />

                          {/* Top Text (ZPR 0b) */}
                          <text 
                              x={textPaddingX}
                              y={-boxHeight / 2} 
                              fill={textColor} 
                              fontSize={textFontSize}
                              textAnchor="start" 
                              dominantBaseline="middle"
                              className="font-sans font-bold select-none"
                          >
                              ZPR 0b
                          </text>
                          
                          {/* Bottom Text (ZPR 1) */}
                          <text 
                              x={textPaddingX}
                              y={boxHeight / 2} 
                              fill={textColor} 
                              fontSize={textFontSize}
                              textAnchor="start" 
                              dominantBaseline="middle"
                              className="font-sans font-bold select-none"
                          >
                              ZPR 1
                          </text>
                      </g>
                  );
              })()}
            </g>
        </g>
        
        {/* Dimension Lines */}
        {renderDimensionLines()}
    </>;
  };
  
  // FIX: Define the missing Tick component used for dimension lines.
  const Tick: React.FC<{ x: number, y: number, tickSize: number, tickStrokeStyle: any }> = ({ x, y, tickSize, tickStrokeStyle }) => (
    <line x1={x} y1={y - tickSize / 2} x2={x} y2={y + tickSize / 2} {...tickStrokeStyle} />
  );

  const renderDimensionLines = () => {
    if (protectionRadius <= 0) return null;

    const lineY_d = -FONT_SIZE * 4;
    const textY_d = lineY_d;
    const tickSize = FONT_SIZE * 0.5;
    const strokeStyle = { stroke: "rgba(203, 213, 225, 0.5)", strokeWidth: STROKE_SCALE * 0.5 };
    const tickStrokeStyle = { ...strokeStyle, strokeWidth: STROKE_SCALE * 0.75, stroke: "rgba(203, 213, 225, 0.8)"};
    
    const rp = protectionRadius;
    const labelText = `Raio de Proteção = ${rp.toFixed(2)}m`;
    const fontSize = FONT_SIZE * (isSummaryView ? 1.4 : 1.1); // Increased font size for the label
    const labelWidth = (labelText.length * fontSize * 0.6) + (fontSize * 1.0);
    return (
        <g>
            <line x1={0} y1={0} x2={0} y2={lineY_d - FONT_SIZE * 0.5} {...strokeStyle} />
            <line x1={rp} y1={0} x2={rp} y2={lineY_d - FONT_SIZE * 0.5} {...strokeStyle} />
            <line x1={0} y1={lineY_d} x2={rp / 2 - labelWidth / 2} y2={lineY_d} {...strokeStyle} />
            <line x1={rp / 2 + labelWidth / 2} y1={lineY_d} x2={rp} y2={lineY_d} {...strokeStyle} />
            <Tick x={0} y={lineY_d} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} />
            <Tick x={rp} y={lineY_d} tickSize={tickSize} tickStrokeStyle={tickStrokeStyle} />
            <StyledDimensionLabel x={rp / 2} y={textY_d} fontSize={fontSize} children={labelText} />
        </g>
    );
  }

  const renderInfoMessage = () => {
    if (renderMessageExternally || !showObject) return null;

    let message;
    let title;
    let titleColor;

    if (!isObjectProtected || safetyStatus === 'fail') {
        title = "Atenção:";
        titleColor = "text-yellow-400";
        message = "Se o objeto possuir linhas elétricas, estas deverão ser providas de DPS Classe I capaz de receber o impulso S1.";
    } else { // isObjectProtected && safetyStatus === 'ok'
        title = "Seguro:";
        titleColor = "text-green-400";
        message = "Se o objeto possuir linhas elétricas, estas podem ser protegidas por DPS capaz de receber surtos induzidos S2.";
    }

    const commonMessage = "O DPS deve estar na fronteira da ZPR 0b com a ZPR 1.";

    return (
        <div className="absolute bottom-2 left-2 right-2 p-4 bg-slate-900/80 border border-slate-700 rounded-md text-base text-slate-300 pointer-events-none">
            <p>
                <strong className={titleColor}>{title}</strong> {message}
            </p>
            <p className="mt-1">{commonMessage}</p>
        </div>
    );
  };
  
  if (mastHeight <= 0) {
    return <div className="w-full h-full min-h-0 bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-400">Aguardando parâmetros válidos...</div>;
  }

  return (
    <div ref={containerRef} className="w-full h-full flex-grow bg-slate-950/50 rounded-lg overflow-hidden relative group">
      <svg
        ref={svgRef} width="100%" height="100%"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet" 
        className="cursor-grab"
        onMouseDown={handleMouseDown} 
        onMouseMove={handleMouseMove} 
        onMouseUp={handleMouseUpOrLeave} 
        onMouseLeave={handleMouseUpOrLeave} 
        onWheel={handleWheel}
      >
        <g transform="scale(1, -1)">
          <line x1={viewBox.x} y1="0" x2={viewBox.x + viewBox.width} y2="0" stroke="#64748b" strokeWidth={STROKE_SCALE * 1.5} />
          
          {renderVisualizerContent()}

          {/* Analysis Object Rendering */}
           {showObject && objectWidth > 0 && objectHeight > 0 && (() => {
               const objectClipId = 'mast-protection-clip';
               const objectX = objectOffsetX - objectWidth / 2;
               return (
                 <g>
                    <rect x={objectX} y={0} width={objectWidth} height={objectHeight} fill="rgba(220, 38, 38, 0.5)" stroke="rgba(255, 255, 255, 0.3)" strokeWidth={STROKE_SCALE * 0.25} />
                    <rect x={objectX} y={0} width={objectWidth} height={objectHeight} fill="rgba(22, 163, 74, 0.5)" clipPath={`url(#${objectClipId})`}/>
                    <rect x={objectX} y={0} width={objectWidth} height={objectHeight} fill="none" stroke="rgba(255, 255, 255, 0.9)" strokeWidth={STROKE_SCALE * 0.25} />
                 </g>
               )
           })()}

            {renderSafetyDimension()}

        </g>
      </svg>
      {renderInfoMessage()}
      <button 
        onClick={() => setViewBox(getInitialViewBox())}
        className="absolute top-3 right-3 bg-slate-700/50 hover:bg-slate-600/80 text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
        aria-label="Resetar Zoom"
      >
        Resetar Zoom
      </button>
    </div>
  );
};

export default ProtectionVisualizer;
