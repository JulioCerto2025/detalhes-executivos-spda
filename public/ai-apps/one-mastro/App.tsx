import React, { useState, useMemo, useEffect } from 'react';
import { ProtectionLevel, Dimension, Point, DimensionAttachment, ViewBox } from './types';
import { SPHERE_RADII, SAFETY_DISTANCE_FACTOR_KI } from './constants';
import ProtectionVisualizer from './components/ProtectionVisualizer';
import PlanViewVisualizer from './components/PlanViewVisualizer';
import ProjectSummary from './components/ProjectSummary';
import { LightningIcon } from './components/icons/LightningIcon';

type ViewType = 'elevation' | 'plan';

// State for temp dimension point
interface TempDimensionData {
  point: Point;
  attachment: DimensionAttachment | null;
}

interface OneMastroProps {
  initialLevel?: ProtectionLevel;
  level?: ProtectionLevel;
  initialMastHeight?: number;
  initialShowObject?: boolean;
  initialObjectWidth?: number;
  initialObjectHeight?: number;
  initialObjectOffsetX?: number;
  initialEquipotentialDistance?: number;
  // Controlled props (optional). If provided, component will sync its internal state.
  mastHeight?: number;
  showObject?: boolean;
  objectWidth?: number;
  objectHeight?: number;
  objectOffsetX?: number;
  equipotentialDistance?: number;
  hideLeftPanel?: boolean;
  onDataChange?: (data: {
    level: ProtectionLevel;
    mastHeight: number;
    showObject: boolean;
    objectWidth: number;
    objectHeight: number;
    objectOffsetX: number;
    equipotentialDistance: number;
    protectionRadius: number;
    protectionRadiusObjectTop: number;
    requiredSafetyDistance: number;
    lengthL: number;
    isObjectProtected: boolean;
    actualSafetyDistance: number;
    safetyStatus: 'ok' | 'fail';
  }) => void;
}

function App({
  initialLevel,
  level: controlledLevel,
  initialMastHeight,
  initialShowObject,
  initialObjectWidth,
  initialObjectHeight,
  initialObjectOffsetX,
  initialEquipotentialDistance,
  mastHeight: controlledMastHeight,
  showObject: controlledShowObject,
  objectWidth: controlledObjectWidth,
  objectHeight: controlledObjectHeight,
  objectOffsetX: controlledObjectOffsetX,
  equipotentialDistance: controlledEquipotentialDistance,
  hideLeftPanel,
  onDataChange,
}: OneMastroProps) {
  // Inicializa nível a partir da prop ou da URL (?level=I|II|III|IV), vindo da Etapa 2
  const urlLevel = (typeof window !== 'undefined') ? new URLSearchParams(window.location.search).get('level') : null;
  const resolvedInitialLevel: ProtectionLevel = initialLevel
    ?? ((urlLevel === 'I' || urlLevel === 'II' || urlLevel === 'III' || urlLevel === 'IV')
        ? (urlLevel as ProtectionLevel)
        : ProtectionLevel.I);
  const [level, setLevel] = useState<ProtectionLevel>(resolvedInitialLevel);
  
  // State for Mast Mode
  const [mastHeight, setMastHeight] = useState<number>(initialMastHeight ?? 15);
  
  // State for the analysis object
  const [showObject, setShowObject] = useState<boolean>(initialShowObject ?? true);
  const [objectWidth, setObjectWidth] = useState<number>(initialObjectWidth ?? 5);
  const [objectHeight, setObjectHeight] = useState<number>(initialObjectHeight ?? 5);
  const [objectOffsetX, setObjectOffsetX] = useState<number>(initialObjectOffsetX ?? 7.5);
  const [equipotentialDistance, setEquipotentialDistance] = useState<number>(initialEquipotentialDistance ?? 5);
  
  const [currentView, setCurrentView] = useState<'design' | 'summary'>('design');

  // Synchronized view state
  const [elevationViewBox, setElevationViewBox] = useState<ViewBox | null>(null);
  const [planContainerSize, setPlanContainerSize] = useState<{width: number; height: number}>({width: 1, height: 1});


  const sphereRadius = useMemo(() => SPHERE_RADII[level], [level]);
  const maxMastHeight = useMemo(() => sphereRadius, [sphereRadius]);
  
  const [heightError, setHeightError] = useState('');
  
  // Validation logic
  useEffect(() => {
    const expectedHeightError = !isNaN(mastHeight) && mastHeight > maxMastHeight
        ? `A altura não pode ser maior que R (${maxMastHeight.toFixed(1)}m).`
        : '';

    if (heightError !== expectedHeightError) setHeightError(expectedHeightError);
  
  }, [mastHeight, maxMastHeight, heightError]);

  // Sync controlled props into internal state when provided
  useEffect(() => {
    if (typeof controlledMastHeight === 'number' && !isNaN(controlledMastHeight)) {
      setMastHeight(controlledMastHeight);
    }
  }, [controlledMastHeight]);

  useEffect(() => {
    if (typeof controlledShowObject === 'boolean') {
      setShowObject(controlledShowObject);
    }
  }, [controlledShowObject]);

  useEffect(() => {
    if (typeof controlledObjectWidth === 'number' && !isNaN(controlledObjectWidth)) {
      setObjectWidth(controlledObjectWidth);
    }
  }, [controlledObjectWidth]);

  useEffect(() => {
    if (typeof controlledObjectHeight === 'number' && !isNaN(controlledObjectHeight)) {
      setObjectHeight(controlledObjectHeight);
    }
  }, [controlledObjectHeight]);

  useEffect(() => {
    if (typeof controlledObjectOffsetX === 'number' && !isNaN(controlledObjectOffsetX)) {
      setObjectOffsetX(controlledObjectOffsetX);
    }
  }, [controlledObjectOffsetX]);

  useEffect(() => {
    if (typeof controlledEquipotentialDistance === 'number' && !isNaN(controlledEquipotentialDistance)) {
      setEquipotentialDistance(controlledEquipotentialDistance);
    }
  }, [controlledEquipotentialDistance]);
  
  // Sincroniza o nível de proteção vindo da Etapa 1 (prop controlada)
  useEffect(() => {
    if (controlledLevel && controlledLevel !== level) {
      setLevel(controlledLevel);
    }
  }, [controlledLevel]);
  
  const calculation = useMemo(() => {
    const R = sphereRadius;
    const h = Number(mastHeight);
    
    const baseReturn = {
      protectionRadius: 0,
      protectionRadiusObjectTop: 0,
      requiredSafetyDistance: 0,
      lengthL: 0,
      errorMessage: 'Corrija os erros nos campos de entrada.'
    };

    if (heightError) {
       return baseReturn;
    }

    baseReturn.errorMessage = 'A altura do mastro deve ser maior que zero.';
    if (isNaN(h) || h <= 0) return baseReturn;
    
    baseReturn.errorMessage = `A altura (h) não pode ser maior que o raio da esfera (R).`;
    if (h > R) return baseReturn;
    
    const rp = Math.sqrt(h * (2 * R - h));
    
    let rp_obj = 0;
    if (showObject && objectHeight > 0 && objectHeight < h) {
      const Hc1 = h;
      const Hc2 = objectHeight;
      const Re = R;
      
      const term1 = Hc1 * (2 * Re - Hc1);
      const term2 = Hc2 * (2 * Re - Hc2);
      const numerator = (Hc1 - Hc2) * (2 * Re - Hc1 - Hc2);

      if (term1 > 0 && term2 > 0) {
        const denominator = Math.sqrt(term1) + Math.sqrt(term2);
        if (denominator > 0) rp_obj = numerator / denominator;
      }
    }
    
    if (rp_obj < 0) rp_obj = 0;

    // Safety Distance Calculation d = ki * (kc/km) * l
    // kc = 1 (single down-conductor)
    // km = 1 (air insulation)
    // l = objectHeight + distance to equipotential bonding point
    const ki = SAFETY_DISTANCE_FACTOR_KI[level];
    const l = showObject && objectHeight > 0 ? objectHeight + equipotentialDistance : 0;
    const requiredSafetyDistance = ki * l;

    return { protectionRadius: rp, protectionRadiusObjectTop: rp_obj, requiredSafetyDistance, lengthL: l, errorMessage: null };
  }, [level, mastHeight, sphereRadius, heightError, showObject, objectHeight, equipotentialDistance]);

  const { protectionRadius, protectionRadiusObjectTop, requiredSafetyDistance, lengthL, errorMessage } = calculation;
  
  const { actualSafetyDistance, safetyStatus } = useMemo(() => {
    if (!showObject) {
      return { actualSafetyDistance: 0, safetyStatus: 'ok' as 'ok' | 'fail' };
    }
    const distance = Math.abs(objectOffsetX) - (objectWidth / 2);
    const actualDistance = Math.max(0, distance); 
    const status = actualDistance >= requiredSafetyDistance ? 'ok' : 'fail';
    return { actualSafetyDistance: actualDistance, safetyStatus: status };
  }, [objectOffsetX, objectWidth, showObject, requiredSafetyDistance]);

  const isObjectProtected = useMemo(() => {
    if (!showObject || protectionRadiusObjectTop <= 0 || objectWidth <= 0) {
      return false;
    }
    // The object is represented as a square in the plan view.
    // We need to check the distance from the mast (origin) to the furthest corner of the object's footprint.
    const furthestX = Math.abs(objectOffsetX) + (objectWidth / 2);
    const furthestY = objectWidth / 2; // The object's depth is assumed to be its width

    const distanceToFurthestCorner = Math.sqrt(Math.pow(furthestX, 2) + Math.pow(furthestY, 2));

    return distanceToFurthestCorner <= protectionRadiusObjectTop;
  }, [showObject, objectOffsetX, objectWidth, protectionRadiusObjectTop]);


  const sliderRange = useMemo(() => {
    const radius = protectionRadius || 10;
    return { min: -radius * 1.5, max: radius * 1.5 };
  }, [protectionRadius]);

  const planViewBox = useMemo<ViewBox>(() => {
    if (!elevationViewBox || !planContainerSize || planContainerSize.width <= 0 || planContainerSize.height <= 0) {
        return { x: -50, y: -50, width: 100, height: 100 };
    }

    const worldWidth = elevationViewBox.width;
    const planAspect = planContainerSize.width / planContainerSize.height;
    const planWorldHeight = worldWidth / planAspect;
    const centerX = elevationViewBox.x + elevationViewBox.width / 2;
    const centerY = 0; // Plan view is always centered on the mast

    return {
        x: centerX - worldWidth / 2,
        y: centerY - planWorldHeight / 2,
        width: worldWidth,
        height: planWorldHeight,
    };
  }, [elevationViewBox, planContainerSize]);

  // Callback para expor dados ao componente pai
  useEffect(() => {
    if (!onDataChange) return;
    onDataChange({
      level,
      mastHeight,
      showObject,
      objectWidth,
      objectHeight,
      objectOffsetX,
      equipotentialDistance,
      protectionRadius: protectionRadius ?? 0,
      protectionRadiusObjectTop: protectionRadiusObjectTop ?? 0,
      requiredSafetyDistance: requiredSafetyDistance ?? 0,
      lengthL: lengthL ?? 0,
      isObjectProtected,
      actualSafetyDistance,
      safetyStatus,
    });
  }, [onDataChange, level, mastHeight, showObject, objectWidth, objectHeight, objectOffsetX, equipotentialDistance, protectionRadius, protectionRadiusObjectTop, requiredSafetyDistance, lengthL, isObjectProtected, actualSafetyDistance, safetyStatus]);

  const renderVisualizers = () => {
    if (heightError) {
      return (
          <div className="w-full h-full bg-slate-800/50 rounded-lg flex items-center justify-center text-amber-300 text-center p-4">
              <div>
                A altura do mastro não pode ser maior que o raio da esfera (R).
                <br/>Ajuste os valores para ver a visualização.
              </div>
          </div>
      );
    }
    return (
      <div className="w-full h-full grid grid-cols-1 lg:grid-cols-3 lg:grid-rows-1 gap-4">
        <div className="lg:col-span-2 h-full min-h-0 flex flex-col bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
            <h2 className="px-2 pb-2 text-sm font-semibold text-sky-400 border-b border-slate-700 w-full">Vista Frontal (Elevação)</h2>
            <ProtectionVisualizer
                viewBox={elevationViewBox}
                setViewBox={setElevationViewBox}
                mastHeight={mastHeight}
                protectionRadius={protectionRadius}
                sphereRadius={sphereRadius}
                showObject={showObject}
                objectWidth={objectWidth}
                objectHeight={objectHeight}
                objectOffsetX={objectOffsetX}
                actualSafetyDistance={actualSafetyDistance}
                safetyStatus={safetyStatus}
                protectionRadiusObjectTop={protectionRadiusObjectTop}
                isObjectProtected={isObjectProtected}
            />
        </div>
        <div className="lg:col-span-1 h-full min-h-0 flex flex-col bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
            <h2 className="px-2 pb-2 text-sm font-semibold text-sky-400 border-b border-slate-700 w-full">Vista Aérea (Planta)</h2>
           <PlanViewVisualizer
              viewBox={planViewBox}
              onContainerResize={setPlanContainerSize}
              protectionRadiusGround={protectionRadius}
              protectionRadiusObjectTop={protectionRadiusObjectTop}
              showObject={showObject}
              objectWidth={objectWidth}
              objectHeight={objectHeight}
              objectOffsetX={objectOffsetX}
          />
        </div>
      </div>
    );
  }
  
  if (currentView === 'summary') {
    return (
      <ProjectSummary
        projectData={{
          level,
          mastHeight,
          showObject,
          objectWidth,
          objectHeight,
          objectOffsetX,
          equipotentialDistance,
          sphereRadius,
          protectionRadius,
          protectionRadiusObjectTop,
          requiredSafetyDistance,
          lengthL,
          actualSafetyDistance,
          safetyStatus,
          isObjectProtected
        }}
        onBackToDesign={() => setCurrentView('design')}
      />
    );
  }

  return (
    <main id="app-container" className="h-screen bg-slate-900 text-slate-200 flex flex-col font-sans">
        <div className="flex flex-grow overflow-hidden">
            {/* --- Painel de Controles (Esquerda) --- */}
            {!hideLeftPanel && (
            <div className="flex-shrink-0 w-96 bg-slate-800 p-6 overflow-y-auto">
              <div className="space-y-6">
                {/* Bloco informativo removido para reduzir ruído visual */}

                {/* Nível de Proteção: removido da Etapa 5. Valor vem da Etapa 2 via URL */}

                 <div>
                   <h2 className="text-xl font-semibold mb-3 text-sky-300">1. Dimensões do Mastro</h2>
                   <div className="space-y-3">
                      <div>
                        <label htmlFor="mastHeight" className="block text-sm font-medium text-slate-300 mb-2">
                          Altura do Mastro (h) em metros
                        </label>
                        <input
                          id="mastHeight" type="number" value={mastHeight}
                          onChange={(e) => setMastHeight(parseFloat(e.target.value))}
                          className={`w-full bg-slate-900 border rounded-md px-3 py-2 text-white focus:ring-2 focus:border-sky-500 transition ${heightError ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:ring-sky-500'}`}
                          placeholder="Ex: 15" step="0.5"
                        />
                        {heightError && <p className="text-xs text-red-400 mt-1">{heightError}</p>}
                        {!heightError && (
                            <p className="text-xs text-slate-400 mt-1">
                                A altura deve ser menor ou igual a R ({maxMastHeight.toFixed(1)}m).
                            </p>
                        )}
                      </div>
                   </div>
                 </div>
                 
                 <div>
                     <div className="flex items-center justify-between mb-3">
                         <h2 className="text-xl font-semibold text-sky-300">2. Análise de Objeto</h2>
                         <input type="checkbox" checked={showObject} onChange={(e) => setShowObject(e.target.checked)} className="h-4 w-4 rounded bg-slate-700 border-slate-600 text-sky-500 focus:ring-sky-500" />
                     </div>
                     {showObject && (
                         <div className="space-y-3">
                             <div className="grid grid-cols-2 gap-4">
                                 <div>
                                     <label htmlFor="objectWidth" className="block text-xs font-medium text-slate-400 mb-1">Largura (base)</label>
                                     <input id="objectWidth" type="number" value={objectWidth} onChange={(e) => setObjectWidth(parseFloat(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" step="0.5" />
                                 </div>
                                 <div>
                                     <label htmlFor="objectHeight" className="block text-xs font-medium text-slate-400 mb-1">Altura</label>
                                     <input id="objectHeight" type="number" value={objectHeight} onChange={(e) => setObjectHeight(parseFloat(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" step="0.5" />
                                 </div>
                             </div>
                             <div>
                                 <label htmlFor="objectOffsetX" className="block text-xs font-medium text-slate-400 mb-1">Posição Horizontal (deslocamento)</label>
                                 <div className="flex items-center gap-2">
                                  <input id="objectOffsetX" type="range" min={sliderRange.min} max={sliderRange.max} step="0.1" value={objectOffsetX} onChange={(e) => setObjectOffsetX(parseFloat(e.target.value))} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" />
                                  <span className="font-mono text-xs w-16 text-center">{objectOffsetX.toFixed(1)}m</span>
                                 </div>
                             </div>
                         </div>
                     )}
                 </div>
                 
                {showObject && !errorMessage && (
                    <div>
                        <h2 className="text-xl font-semibold text-sky-300 mb-3">3. Distância de Segurança</h2>
                        <div className="space-y-3 text-sm p-3 bg-slate-900/50 rounded-md border border-slate-700">
                            <div className="text-center font-mono text-lg text-amber-300 py-1">
                                d = k<sub>i</sub> &sdot; (k<sub>c</sub> / k<sub>m</sub>) &sdot; l
                            </div>

                             <div>
                                <label htmlFor="equipotentialDistance" className="block text-sm font-medium text-slate-300 mb-1">
                                  Dist. à Equipotencialização
                                </label>
                                <input
                                    id="equipotentialDistance" type="number" value={equipotentialDistance}
                                    onChange={(e) => setEquipotentialDistance(parseFloat(e.target.value) || 0)}
                                    className="w-full bg-slate-900 border rounded-md px-3 py-2 text-white focus:ring-2 transition border-slate-700 focus:ring-sky-500 focus:border-sky-500"
                                    placeholder="Ex: 5" step="0.5"
                                />
                            </div>

                            <div className="space-y-1 pt-2 border-t border-slate-700/50">
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Fator k<sub>i</sub> (Nível {level}):</span>
                                    <span className="font-mono text-white">{SAFETY_DISTANCE_FACTOR_KI[level]}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Fator k<sub>c</sub> (Descida única):</span>
                                    <span className="font-mono text-white">1.0</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Fator k<sub>m</sub> (Isolação no ar):</span>
                                    <span className="font-mono text-white">1.0</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-400" title="Altura do objeto + Distância à equipotencialização">Comprimento l:</span>
                                    <span className="font-mono text-white">{lengthL.toFixed(2)} m</span>
                                </div>
                            </div>

                            <div className="flex justify-between items-center pt-2 border-t border-slate-700">
                                <span className="text-slate-300 font-semibold">Dist. Mínima:</span>
                                <span className="font-mono text-2xl text-yellow-400">{requiredSafetyDistance.toFixed(2)} m</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Botão "Gerar Relatório de Projeto" removido conforme solicitado */}

                {errorMessage && (
                  <div className="mt-6 p-3 rounded-md text-sm bg-red-900/50 border border-red-700 text-red-300">
                    {errorMessage}
                  </div>
                )}
              </div>
            </div>
            )}

            {/* --- Área de Visualização (Direita) --- */}
            <div className="flex-grow p-2 sm:p-3 lg:p-4 overflow-y-auto">
              {renderVisualizers()}
            </div>
        </div>
        
        {/* Footer informativo removido conforme solicitado */}
    </main>
  );
}

export default App;
 
