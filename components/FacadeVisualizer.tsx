import React, { useRef } from 'react';
import { Point } from '../types';

interface FacadeVisualizerProps {
    image: string | null;
    imageSize: { width: number, height: number } | null;
    isScaling: boolean;
    isDrawing: boolean;
    isAnalyzing: boolean;
    scalePoints: { p1: Point | null, p2: Point | null };
    pixelScale: number | null;
    scaleDistance: number;
    conductors: Point[][];
    currentConductor: Point[];
    conductorDistances: any[] | undefined;
    onClick: (point: Point, isDoubleClick: boolean) => void;
}

const FacadeVisualizer: React.FC<FacadeVisualizerProps> = ({
    image, imageSize, isScaling, isDrawing, isAnalyzing, scalePoints, pixelScale, scaleDistance, conductors, currentConductor, conductorDistances, onClick
}) => {
    const containerRef = useRef<HTMLDivElement>(null);

    if (isAnalyzing) {
        return (
            <div className="w-full h-full min-h-[400px] bg-slate-950/50 rounded-lg flex flex-col items-center justify-center text-slate-300">
                <svg className="animate-spin h-8 w-8 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <p className="mt-3 font-semibold">Analisando imagem com IA...</p>
                <p className="text-sm text-slate-400">Isso pode levar alguns segundos.</p>
            </div>
        );
    }

    if (!image || !imageSize) {
        return (
            <div className="w-full h-full min-h-[400px] bg-slate-950/50 rounded-lg flex items-center justify-center text-slate-400">
                Aguardando imagem...
            </div>
        );
    }

    const getClickCoords = (e: React.MouseEvent): Point => {
        if (!containerRef.current) return { x: 0, y: 0 };
        const rect = containerRef.current.getBoundingClientRect();
        const scaleX = imageSize.width / rect.width;
        const scaleY = imageSize.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        return { x, y };
    };

    const handleClick = (e: React.MouseEvent) => {
        onClick(getClickCoords(e), e.detail === 2);
    };

    const cursorStyle = isScaling ? 'crosshair' : isDrawing ? 'copy' : 'default';

    const TextWithBackground = ({ x, y, children, bgColor = '#1e40af' }: { x: number, y: number, children: React.ReactNode, bgColor?: string }) => {
        const FONT_SIZE = imageSize.width / 80;
        const textStr = React.Children.toArray(children).join('');
        const estWidth = textStr.length * FONT_SIZE * 0.6;
        const paddingX = FONT_SIZE * 0.5;
        const rectWidth = estWidth + 2 * paddingX;
        const rectHeight = FONT_SIZE * 1.5;
        return (
            <g>
                <rect x={x - rectWidth / 2} y={y - rectHeight} width={rectWidth} height={rectHeight} rx={FONT_SIZE * 0.2} fill={bgColor} />
                <text x={x} y={y - rectHeight/2} fill="white" fontSize={FONT_SIZE} textAnchor="middle" dominantBaseline="middle">{children}</text>
            </g>
        );
      };

    return (
        <div ref={containerRef} className="w-full h-full relative" style={{ cursor: cursorStyle }}>
            <img src={image} alt="Fachada" className="w-full h-full object-contain" />
            <svg
                width="100%"
                height="100%"
                viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
                className="absolute top-0 left-0"
                onClick={handleClick}
            >
                {/* Linha de chão visível, contínua e com cor tenue na base da imagem */}
                <line
                  x1={0}
                  y1={imageSize.height - 6}
                  x2={imageSize.width}
                  y2={imageSize.height - 6}
                  stroke="#64748b"
                  strokeWidth={4}
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="butt"
                />
                {/* Scale elements */}
                {isScaling && scalePoints.p1 && <circle cx={scalePoints.p1.x} cy={scalePoints.p1.y} r="8" fill="rgba(251, 191, 36, 0.8)" stroke="white" strokeWidth="2" />}
                {isScaling && scalePoints.p2 && <circle cx={scalePoints.p2.x} cy={scalePoints.p2.y} r="8" fill="rgba(251, 191, 36, 0.8)" stroke="white" strokeWidth="2" />}
                {isScaling && scalePoints.p1 && scalePoints.p2 && (
                    <g>
                        <line x1={scalePoints.p1.x} y1={scalePoints.p1.y} x2={scalePoints.p2.x} y2={scalePoints.p2.y} stroke="rgba(251, 191, 36, 0.9)" strokeWidth="4" strokeDasharray="8" />
                        {/* FIX: Pass content as an explicit 'children' prop to resolve TypeScript error. */}
                        <TextWithBackground x={(scalePoints.p1.x + scalePoints.p2.x)/2} y={(scalePoints.p1.y + scalePoints.p2.y)/2} bgColor="#b45309" children={`${scaleDistance} m`} />
                    </g>
                )}
                {pixelScale && (
                    <g>
                        <line x1={20} y1={imageSize.height - 20} x2={20 + (1 / pixelScale)} y2={imageSize.height - 20} stroke="#f59e0b" strokeWidth="4" />
                        <line x1={20} y1={imageSize.height - 30} x2={20} y2={imageSize.height - 10} stroke="#f59e0b" strokeWidth="4" />
                        <line x1={20 + (1/pixelScale)} y1={imageSize.height - 30} x2={20 + (1/pixelScale)} y2={imageSize.height - 10} stroke="#f59e0b" strokeWidth="4" />
                        {/* FIX: Pass content as an explicit 'children' prop to resolve TypeScript error. */}
                        <TextWithBackground x={20 + (1 / pixelScale)/2} y={imageSize.height - 35} bgColor="#f59e0b" children="1.0 m" />
                    </g>
                )}


                {/* Conductor elements */}
                {[...conductors, currentConductor].map((conductor, i) => (
                    <g key={`conductor-${i}`}>
                        <polyline
                            points={conductor.map(p => `${p.x},${p.y}`).join(' ')}
                            fill="none"
                            stroke={i < conductors.length ? "#38bdf8" : "#9ca3af"}
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        {conductor.map((p, pi) => <circle key={`p-${i}-${pi}`} cx={p.x} cy={p.y} r="6" fill="#0ea5e9" />)}
                    </g>
                ))}
                
                {/* Distance measurements */}
                {conductorDistances && conductorDistances.map((dist: any, i: number) => {
                    const midX = (dist.from.x + dist.to.x) / 2;
                    const midY = (dist.from.y + dist.to.y) / 2;
                    const color = dist.isOk ? '#22c55e' : '#ef4444';
                    return (
                        <g key={`dist-${i}`}>
                            <line x1={dist.from.x} y1={midY} x2={dist.to.x} y2={midY} stroke={color} strokeWidth="2" strokeDasharray="4" />
                            {/* FIX: Pass content as an explicit 'children' prop to resolve TypeScript error. */}
      <TextWithBackground x={midX} y={midY} bgColor={color} children={`${Number(dist.distance).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`} />
                        </g>
                    )
                })}

            </svg>
        </div>
    );
};

export default FacadeVisualizer;
