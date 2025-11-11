import React, { useState, useRef, useLayoutEffect } from 'react';
import { ViewBox } from '../types';

interface PlanViewVisualizerProps {
  protectionRadiusGround: number;
  protectionRadiusObjectTop: number;
  showObject: boolean;
  objectWidth: number;
  objectHeight: number; // Keep for consistency, though not used in plan view logic
  objectOffsetX: number;
  isSummaryView?: boolean;
  
  // New props for synchronized view
  viewBox?: ViewBox;
  onContainerResize?: (size: { width: number; height: number }) => void;
}

const PlanViewVisualizer: React.FC<PlanViewVisualizerProps> = (props) => {
  const {
    protectionRadiusGround = 0,
    protectionRadiusObjectTop = 0,
    showObject = false,
    objectWidth = 0,
    objectHeight = 0,
    objectOffsetX = 0,
    isSummaryView = false,
    viewBox: controlledViewBox,
    onContainerResize,
  } = props;

  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const panState = useRef({ isPanning: false, startX: 0, startY: 0, initialViewBox: { x: 0, y: 0, width: 100, height: 100 } });
  
  const isControlled = controlledViewBox !== undefined;

  const getInitialViewBox = (): ViewBox => {
    const PADDING = 1.4;

    if (protectionRadiusGround <= 0) {
        return { x: -50, y: -50, width: 100, height: 100 };
    }
    const diameter = protectionRadiusGround * 2;
    let size = diameter * PADDING;

    const viewCenterX = 0;
    const viewCenterY = 0;

    if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        if (clientHeight > 0 && clientWidth > 0) {
             const aspect = clientWidth / clientHeight;
             const viewHeight = size / aspect;
             return {
                 x: viewCenterX - size / 2,
                 y: viewCenterY - viewHeight / 2,
                 width: size,
                 height: viewHeight
             };
        }
    }

    return {
        x: viewCenterX - size / 2,
        y: viewCenterY - size / 2,
        width: size,
        height: size
    };
  };

  const [internalViewBox, setInternalViewBox] = useState<ViewBox>(getInitialViewBox());

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || !onContainerResize) return;

    const observer = new ResizeObserver(entries => {
        for (let entry of entries) {
            const { width, height } = entry.contentRect;
            if (width > 0 && height > 0) {
              onContainerResize({ width, height });
            }
        }
    });

    observer.observe(container);
    const { width, height } = container.getBoundingClientRect();
    if (width > 0 && height > 0) {
        onContainerResize({ width, height });
    }

    return () => observer.disconnect();
  }, [onContainerResize]);

  // Handle uncontrolled mode updates
  useLayoutEffect(() => {
    if (isControlled) return;
    const handleResize = () => setInternalViewBox(getInitialViewBox());
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, [protectionRadiusGround, isControlled]);

  const viewBox = isControlled && controlledViewBox ? controlledViewBox : internalViewBox;
  const setViewBox = isControlled ? () => {} : setInternalViewBox;

  const FONT_SIZE = viewBox.width / (isSummaryView ? 30 : 45);
  const STROKE_SCALE = viewBox.width / 150;

  // Pan and Zoom handlers (only for uncontrolled mode)
  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isControlled) return;
    panState.current = { isPanning: true, startX: e.clientX, startY: e.clientY, initialViewBox: { ...viewBox } };
    e.currentTarget.style.cursor = 'grabbing';
  };
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isControlled || !panState.current.isPanning || !svgRef.current) return;
    const dx = e.clientX - panState.current.startX;
    const dy = e.clientY - panState.current.startY;
    const { width, height } = svgRef.current.getBoundingClientRect();
    const svgDx = dx * panState.current.initialViewBox.width / width;
    const svgDy = dy * panState.current.initialViewBox.height / height;
    setViewBox({ ...panState.current.initialViewBox, x: panState.current.initialViewBox.x - svgDx, y: panState.current.initialViewBox.y - svgDy });
  };
  const handleMouseUpOrLeave = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isControlled) return;
    if (panState.current.isPanning) {
      panState.current.isPanning = false;
      e.currentTarget.style.cursor = 'grab';
    }
  };
  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (isControlled) return;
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

  const MastCenter = () => (
     <g>
        <circle cx={0} cy={0} r={FONT_SIZE * 0.4} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={STROKE_SCALE * 0.5} />
        <path d={`M ${-FONT_SIZE * 0.8} 0 L ${FONT_SIZE * 0.8} 0`} stroke="#94a3b8" strokeWidth={STROKE_SCALE * 0.5} />
        <path d={`M 0 ${-FONT_SIZE * 0.8} L 0 ${FONT_SIZE * 0.8}`} stroke="#94a3b8" strokeWidth={STROKE_SCALE * 0.5} />
     </g>
  );

  const Legend = () => {
    if (protectionRadiusGround <= 0) return null;
    const rpGround = protectionRadiusGround.toFixed(2);
    const rpObject = protectionRadiusObjectTop.toFixed(2);

    return (
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900/80 backdrop-blur-sm border border-slate-700 rounded-lg p-3 text-xs shadow-lg text-slate-300">
        <div className="flex flex-col gap-y-2">
          <div className="flex items-center gap-x-3">
            <svg width="38" height="4" viewBox="0 0 38 4" className="flex-shrink-0">
              <line x1="0" y1="2" x2="38" y2="2" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            </svg>
            <span className="whitespace-nowrap">Raio de Proteção (Solo): <strong className="font-semibold text-white">{rpGround}m</strong></span>
          </div>
          {showObject && protectionRadiusObjectTop > 0 && (
            <div className="flex items-center gap-x-3">
              <svg width="38" height="4" viewBox="0 0 38 4" className="flex-shrink-0">
                <line x1="0" y1="2" x2="38" y2="2" stroke="#f97316" strokeWidth="2.5" strokeDasharray="4 4" />
              </svg>
              <span className="whitespace-nowrap">Raio de Proteção (Topo Obj.): <strong className="font-semibold text-white">{rpObject}m</strong></span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderVisualizerContent = () => {
    const objectClipId = "object-protection-clip";

    return (
      <>
        <defs>
          <clipPath id={objectClipId}>
            <circle cx={0} cy={0} r={protectionRadiusObjectTop} />
          </clipPath>
        </defs>

        {/* Protection circle at ground level */}
        <circle
          cx={0} cy={0} r={protectionRadiusGround}
          fill="rgba(107, 114, 128, 0.2)"
          stroke="#a5b4fc"
          strokeWidth={STROKE_SCALE * 0.5}
          strokeDasharray={`${STROKE_SCALE*2} ${STROKE_SCALE*2}`}
        />

        {/* Protection circle at object top */}
        {showObject && protectionRadiusObjectTop > 0 && (
          <circle
            cx={0} cy={0} r={protectionRadiusObjectTop}
            fill="rgba(59, 130, 246, 0.2)"
            stroke="#f97316"
            strokeWidth={STROKE_SCALE * 0.75}
            strokeDasharray={`${STROKE_SCALE*3} ${STROKE_SCALE*3}`}
          />
        )}
        
        {/* Analysis Object */}
        {showObject && objectWidth > 0 && (
          <g>
            {/* Unprotected part (whole object, red) */}
            <rect
              x={objectOffsetX - objectWidth / 2}
              y={-objectWidth / 2}
              width={objectWidth}
              height={objectWidth}
              fill="rgba(239, 68, 68, 0.5)"
              stroke="#fca5a5"
              strokeWidth={STROKE_SCALE * 0.25}
            />
            {/* Protected part (green, clipped) */}
            {protectionRadiusObjectTop > 0 && (
              <rect
                x={objectOffsetX - objectWidth / 2}
                y={-objectWidth / 2}
                width={objectWidth}
                height={objectWidth}
                fill="rgba(34, 197, 94, 0.5)"
                clipPath={`url(#${objectClipId})`}
              />
            )}
          </g>
        )}
        <MastCenter />
      </>
    );
  };
  
  if (protectionRadiusGround <= 0) {
    return (
        <div className="w-full h-full min-h-0 bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-400">
            Aguardando parâmetros válidos...
        </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full h-full flex-grow relative group bg-slate-950/50 rounded-lg overflow-hidden">
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet"
        className={isControlled ? '' : 'cursor-grab'}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onWheel={handleWheel}
      >
        {renderVisualizerContent()}
      </svg>
      <Legend />
      {!isControlled && (
        <button 
          onClick={() => setViewBox(getInitialViewBox())}
          className="absolute top-3 right-3 bg-slate-700/50 hover:bg-slate-600/80 text-white text-xs font-semibold py-1 px-3 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
          aria-label="Resetar Zoom"
        >
          Resetar
        </button>
      )}
    </div>
  );
};

export default PlanViewVisualizer;
