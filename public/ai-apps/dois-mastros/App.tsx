import React, { useState, useMemo, useEffect } from 'react';
import { ProtectionLevel } from './types';
import { SPHERE_RADII, KI_VALUES } from './constants';
import ProtectionVisualizer from './components/ProtectionVisualizer';
import PlanViewVisualizer from './components/PlanViewVisualizer';
import { LightningIcon } from './components/icons/LightningIcon';
import ReportModal from './components/ReportModal';

const DocumentTextIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);

interface DoisMastrosProps {
  initialLevel?: ProtectionLevel;
  level?: ProtectionLevel;
  initialMastHeight?: number;
  initialDistance?: number;
  initialShowObject?: boolean;
  initialObjectWidth?: number;
  initialObjectHeight?: number;
  initialObjectDepth?: number;
  initialObjectOffsetX?: number;
  initialConductorLengthL?: number;
  // Controlled props (optional). If provided, component will sync its internal state.
  mastHeight?: number;
  distance?: number;
  showObject?: boolean;
  objectWidth?: number;
  objectHeight?: number;
  objectDepth?: number;
  objectOffsetX?: number;
  conductorLengthL?: number;
  hideSidebar?: boolean;
  onDataChange?: (data: {
    level: ProtectionLevel;
    mastHeight: number;
    distance: number;
    showObject: boolean;
    objectWidth: number;
    objectHeight: number;
    objectDepth: number;
    objectOffsetX: number;
    conductorLengthL: number;
    sphereRadius: number;
    protectionRadius1: number;
    protectionRadius2: number;
  }) => void;
}


function App({ initialLevel, level: controlledLevel, initialMastHeight, initialDistance, initialShowObject, initialObjectWidth, initialObjectHeight, initialObjectDepth, initialObjectOffsetX, initialConductorLengthL, mastHeight: controlledMastHeight, distance: controlledDistance, showObject: controlledShowObject, objectWidth: controlledObjectWidth, objectHeight: controlledObjectHeight, objectDepth: controlledObjectDepth, objectOffsetX: controlledObjectOffsetX, conductorLengthL: controlledConductorLengthL, hideSidebar, onDataChange }: DoisMastrosProps) {
  const [level, setLevel] = useState<ProtectionLevel>(initialLevel ?? ProtectionLevel.IV);
  
  const [mastHeight, setMastHeight] = useState<number>(initialMastHeight ?? 2.5);
  const [distance, setDistance] = useState<number>(initialDistance ?? 7);

  const [showObject, setShowObject] = useState<boolean>(initialShowObject ?? true);
  const [objectWidth, setObjectWidth] = useState<number>(initialObjectWidth ?? 2);
  const [objectHeight, setObjectHeight] = useState<number>(initialObjectHeight ?? 2.15);
  const [objectDepth, setObjectDepth] = useState<number>(initialObjectDepth ?? 2);
  const [objectOffsetX, setObjectOffsetX] = useState<number>(initialObjectOffsetX ?? 0);
  
  const [conductorLengthL, setConductorLengthL] = useState<number>(initialConductorLengthL ?? 2);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const sphereRadius = useMemo(() => SPHERE_RADII[level], [level]);
  const maxMastHeight = useMemo(() => sphereRadius, [sphereRadius]);
  
  const [heightError, setHeightError] = useState('');
  const [distanceError, setDistanceError] = useState('');

  // Inicializa o nível de proteção a partir do parâmetro da URL (?level=I|II|III|IV) quando nenhuma prop é fornecida
  useEffect(() => {
    if (initialLevel) return; // já inicializado via prop
    const params = new URLSearchParams(window.location.search);
    const lvlParam = params.get('level');
    const allowed = Object.values(ProtectionLevel);
    if (lvlParam && (allowed as string[]).includes(lvlParam)) {
      setLevel(lvlParam as ProtectionLevel);
    }
  }, [initialLevel]);

  // Sincroniza nível controlado vindo do pai (Etapa 1)
  useEffect(() => {
    if (controlledLevel && controlledLevel !== level) {
      setLevel(controlledLevel);
    }
  }, [controlledLevel]);

  useEffect(() => {
    const expectedHeightError = !isNaN(mastHeight) && mastHeight > maxMastHeight
        ? `Altura > R (${maxMastHeight.toFixed(1)}m).`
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
    if (typeof controlledDistance === 'number' && !isNaN(controlledDistance)) {
      setDistance(controlledDistance);
    }
  }, [controlledDistance]);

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
    if (typeof controlledObjectDepth === 'number' && !isNaN(controlledObjectDepth)) {
      setObjectDepth(controlledObjectDepth);
    }
  }, [controlledObjectDepth]);

  useEffect(() => {
    if (typeof controlledObjectOffsetX === 'number' && !isNaN(controlledObjectOffsetX)) {
      setObjectOffsetX(controlledObjectOffsetX);
    }
  }, [controlledObjectOffsetX]);

  useEffect(() => {
    if (typeof controlledConductorLengthL === 'number' && !isNaN(controlledConductorLengthL)) {
      setConductorLengthL(controlledConductorLengthL);
    }
  }, [controlledConductorLengthL]);

  const calculation = useMemo(() => {
    const R = sphereRadius;
    const h1 = Number(mastHeight);
    const h2 = Number(mastHeight);
    const d = Number(distance);
    const A = Number(objectHeight);
    const hasError = !!heightError || !!distanceError;
    
    const defaultPlanAnalysis = { Rc: 0, Dm: 0, Ri: 0, Rp: 0 };

    if (hasError) {
       return { 
         protectionRadius1: 0, protectionRadius2: 0, penetrationHeight: null, 
         errorMessage: 'Corrija os erros nos campos de entrada.',
         protectionRadiusObjectTop1: 0, protectionRadiusObjectTop2: 0,
         planAnalysis: defaultPlanAnalysis
       };
    }
    
    if (isNaN(h1) || h1 <= 0 || (isNaN(d) || d <= 0)) {
        return { 
          protectionRadius1: 0, protectionRadius2: 0, penetrationHeight: null, 
          errorMessage: 'Todas as dimensões devem ser maiores que zero.',
          protectionRadiusObjectTop1: 0, protectionRadiusObjectTop2: 0,
          planAnalysis: defaultPlanAnalysis
        };
    }
    
    if (h1 > R) {
        return { 
          protectionRadius1: 0, protectionRadius2: 0, penetrationHeight: null, 
          errorMessage: `A altura (h) não pode ser maior que o raio da esfera (R).`,
          protectionRadiusObjectTop1: 0, protectionRadiusObjectTop2: 0,
          planAnalysis: defaultPlanAnalysis
        };
    }
    
    const rp1 = Math.sqrt(h1 * (2 * R - h1));
    const rp2 = Math.sqrt(h2 * (2 * R - h2));
    
    // --- Plan Analysis Calculations (User Formulas) ---
    let Rc = 0, Dm = 0, Ri = 0, Rp = 0;
    const H = h1; // Mast height from formula

    if (!isNaN(R) && !isNaN(H) && H > 0 && H <= R) {
        // Rc = Raio de centro. Formula: sqrt(2*R*H - H^2)
        const rcTerm = 2 * R * H - H * H;
        Rc = rcTerm > 0 ? Math.sqrt(rcTerm) : 0;
    }

    if (showObject && !isNaN(A) && A > 0 && H > A) {
        // Ri = Raio de interação. Formula: sqrt(2*R*A - A^2)
        const riTerm = 2 * R * A - A * A;
        Ri = riTerm > 0 ? Math.sqrt(riTerm) : 0;
        
        // Rp = Raio de proteção. Formula: Rc - Ri
        Rp = Rc - Ri > 0 ? Rc - Ri : 0;

        // Dm = Distância máxima. Formula: 2 * sqrt(R^2 - (R - H + A)^2)
        const dmTerm = R * R - Math.pow(R - H + A, 2);
        Dm = dmTerm > 0 ? 2 * Math.sqrt(dmTerm) : 0;
    }
    const planAnalysis = { Rc, Dm, Ri, Rp };
    // --- End of New Calculations ---

    const conditionTerm = R ** 2 - (d / 2) ** 2 - ((h1 - h2) / 2) ** 2;
    if (conditionTerm < 0) {
        return { 
            protectionRadius1: rp1, protectionRadius2: rp2, 
            protectionRadiusObjectTop1: planAnalysis.Rp,
            protectionRadiusObjectTop2: planAnalysis.Rp,
            penetrationHeight: null, 
            errorMessage: `Distância 'd' é muito grande. Zonas de proteção são independentes.`,
            planAnalysis
        };
    }

    const hp = (h1 + h2) / 2 + Math.sqrt(conditionTerm) - R;
    return {
        protectionRadius1: rp1, protectionRadius2: rp2,
        protectionRadiusObjectTop1: planAnalysis.Rp,
        protectionRadiusObjectTop2: planAnalysis.Rp,
        penetrationHeight: hp,
        errorMessage: hp < 0 ? `Atenção: A esfera toca o solo entre os mastros (hp < 0).` : null,
        planAnalysis
    };
  }, [level, mastHeight, distance, sphereRadius, heightError, showObject, objectHeight, distanceError]);

  useEffect(() => {
    const Dm = calculation.planAnalysis.Dm;
    const error = (showObject && Dm > 0 && !isNaN(distance) && distance > Dm)
        ? `Distância > Dm (${Dm.toFixed(2)}m).`
        : '';
    if (distanceError !== error) {
        setDistanceError(error);
    }
  }, [distance, calculation.planAnalysis.Dm, showObject, distanceError]);


  const { protectionRadius1, protectionRadius2, penetrationHeight, protectionRadiusObjectTop1, protectionRadiusObjectTop2 } = calculation;
  
  const safetyAnalysis = useMemo(() => {
    if (!showObject || mastHeight <= 0 || objectWidth <= 0) return null;
    
    const ki = KI_VALUES[level];
    const kc = 1; // Conforme solicitado
    const km = 1; // Conforme solicitado: ar
    const l = conductorLengthL;

    if(l <= 0) return null;

    // Fórmula NBR 5419-3: S = (ki/km) * kc * l
    const safetyDistanceS = (ki / km) * kc * l;
    
    const mast1_x = -distance / 2;
    const mast2_x = distance / 2;
    
    const obj_x_left = objectOffsetX - objectWidth / 2;
    const obj_x_right = objectOffsetX + objectWidth / 2;

    const mast1_is_inside = mast1_x >= obj_x_left && mast1_x <= obj_x_right;
    const dist_to_mast1 = mast1_is_inside ? 0 : Math.min(Math.abs(obj_x_left - mast1_x), Math.abs(obj_x_right - mast1_x));
    
    const mast2_is_inside = mast2_x >= obj_x_left && mast2_x <= obj_x_right;
    const dist_to_mast2 = mast2_is_inside ? 0 : Math.min(Math.abs(obj_x_left - mast2_x), Math.abs(obj_x_right - mast2_x));

    const actualMastToObjectDistance = Math.min(dist_to_mast1, dist_to_mast2);
    const closestMast = dist_to_mast1 <= dist_to_mast2 ? 1 : 2;
    
    const isSafe = actualMastToObjectDistance > safetyDistanceS;

    return { safetyDistanceS, actualMastToObjectDistance, isSafe, ki, kc, km, closestMast };
  }, [level, conductorLengthL, mastHeight, objectOffsetX, objectWidth, distance, showObject]);
  
  const sliderRange = useMemo(() => {
    const totalWidth = distance / 2 + Math.max(protectionRadius1 || 0, protectionRadius2 || 0);
    const center = 0;
    return { min: center - totalWidth * 1.2, max: center + totalWidth * 1.2 };
  }, [distance, protectionRadius1, protectionRadius2]);

  const canGenerateReport = useMemo(() => {
    return !calculation.errorMessage && mastHeight > 0 && distance > 0;
  }, [calculation.errorMessage, mastHeight, distance]);

  // Callback para expor dados ao componente pai
  useEffect(() => {
    if (!onDataChange) return;
    const sphereR = sphereRadius;
    const pr1 = protectionRadius1 || Math.sqrt(mastHeight * (2 * sphereR - mastHeight));
    const pr2 = protectionRadius2 || Math.sqrt(mastHeight * (2 * sphereR - mastHeight));
    onDataChange({
      level,
      mastHeight,
      distance,
      showObject,
      objectWidth,
      objectHeight,
      objectDepth,
      objectOffsetX,
      conductorLengthL,
      sphereRadius: sphereR,
      protectionRadius1: pr1,
      protectionRadius2: pr2,
    });
  }, [onDataChange, level, mastHeight, distance, showObject, objectWidth, objectHeight, objectDepth, objectOffsetX, conductorLengthL, sphereRadius, protectionRadius1, protectionRadius2]);

  return (
    <div className="h-screen bg-slate-900 text-slate-200 flex flex-col md:flex-row font-sans">
      {/* Sidebar */}
      {!hideSidebar && (
      <aside className="w-full md:w-96 lg:w-[420px] bg-slate-800 flex flex-col shrink-0">
        <div className="flex-grow p-6 overflow-y-auto space-y-6">
            {/* Bloco informativo removido para reduzir ruído visual */}
            {/* --- Parameters --- */}
            <div className="space-y-4">
                 <h2 className="text-lg font-semibold text-slate-300 border-b border-slate-700 pb-2">Parâmetros de Entrada</h2>
                {/* Nível de Proteção agora é definido externamente (Etapa 2) e lido via URL */}

                <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
            <label htmlFor="mastHeight" className="block text-xs font-medium text-slate-400 mb-1">Alt. Mastros (m)</label>
                            <input id="mastHeight" type="number" value={mastHeight} onChange={(e) => setMastHeight(parseFloat(e.target.value))} className={`w-full bg-slate-900 border rounded-md px-3 py-2 text-white focus:ring-2 focus:border-sky-500 transition ${heightError ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:ring-sky-500'}`} step="0.5" />
                            {heightError && <p className="text-xs text-red-400 mt-1">{heightError}</p>}
                        </div>
                         <div>
            <label htmlFor="distance" className="block text-xs font-medium text-slate-400 mb-1">Dist. Mastros (m)</label>
                            <input id="distance" type="number" value={distance} onChange={(e) => setDistance(parseFloat(e.target.value))} className={`w-full bg-slate-900 border rounded-md px-3 py-2 text-white focus:ring-2 transition ${distanceError ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:ring-sky-500 focus:border-sky-500'}`} step="0.5" />
                            {distanceError && <p className="text-xs text-red-400 mt-1">{distanceError}</p>}
                        </div>
                    </div>
                    <p className="text-xs text-slate-400 pt-1">A altura deve ser &lt;= R ({maxMastHeight.toFixed(1)}m).</p>
                </div>
                
                 <div className="space-y-4">
                  <div className="flex items-center justify-between">
                     <label className="block text-sm font-medium text-slate-300">Objeto para Análise</label>
                     <input type="checkbox" checked={showObject} onChange={(e) => setShowObject(e.target.checked)} className="h-4 w-4 rounded bg-slate-700 border-slate-600 text-sky-500 focus:ring-sky-500" />
                 </div>
                 {showObject && (
                     <div className="space-y-4 mt-2">
                         <div className="grid grid-cols-3 gap-4">
                             <div>
                                 <label htmlFor="objectWidth" className="block text-xs font-medium text-slate-400 mb-1">Largura (base)</label>
                                 <input id="objectWidth" type="number" value={objectWidth} onChange={(e) => setObjectWidth(parseFloat(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" step="0.5" />
                             </div>
                              <div>
                                 <label htmlFor="objectDepth" className="block text-xs font-medium text-slate-400 mb-1">Profundidade (base)</label>
                                 <input id="objectDepth" type="number" value={objectDepth} onChange={(e) => setObjectDepth(parseFloat(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" step="0.5" />
                             </div>
                             <div>
                                 <label htmlFor="objectHeight" className="block text-xs font-medium text-slate-400 mb-1">Altura</label>
                                 <input id="objectHeight" type="number" value={objectHeight} onChange={(e) => setObjectHeight(parseFloat(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" step="0.5" />
                             </div>
                         </div>
                         <div>
                             <label htmlFor="objectOffsetX" className="block text-xs font-medium text-slate-400 mb-1">Posição Horizontal</label>
                             <div className="flex items-center gap-2">
                              <input id="objectOffsetX" type="range" min={sliderRange.min} max={sliderRange.max} step="0.1" value={objectOffsetX} onChange={(e) => setObjectOffsetX(parseFloat(e.target.value))} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" />
                              <span className="font-mono text-xs w-16 text-center">{objectOffsetX.toFixed(1)}m</span>
                             </div>
                         </div>
                     </div>
                 )}
                </div>
            </div>
            
             {/* --- Safety Analysis --- */}
             {showObject && (
              <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-amber-400 border-b border-slate-700 pb-2">Análise de Distância de Segurança (S)</h3>
                  <div className="space-y-4">
                      <div>
                        <label htmlFor="conductorLengthL" className="block text-sm font-medium text-slate-300 mb-2">Distância até a equipotencialização mais próxima</label>
                        <input id="conductorLengthL" type="number" value={conductorLengthL} onChange={(e) => setConductorLengthL(parseFloat(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition" step="0.5" />
                      </div>
                      {safetyAnalysis && (
                        <div className="space-y-2 text-sm p-3 bg-slate-900/50 rounded-md">
                          <div className="flex justify-between text-xs">
                              <span className="text-slate-400">Coeficientes:</span>
                              <span className="font-mono text-slate-400">Ki={safetyAnalysis.ki}, Kc={safetyAnalysis.kc}, Km={safetyAnalysis.km}</span>
                          </div>
                          <div className="flex justify-between">
                              <span className="text-slate-400">Distância de Segurança (S):</span>
                              <span className="font-mono text-amber-400">{safetyAnalysis.safetyDistanceS.toFixed(2)} m</span>
                          </div>
                          <div className="flex justify-between">
                              <span className="text-slate-400">Distância Real Mastro-Objeto:</span>
                              <span className="font-mono text-lg">{safetyAnalysis.actualMastToObjectDistance.toFixed(2)} m</span>
                          </div>
                           <div className={`flex justify-between items-center pt-2 border-t border-slate-700`}>
                              <span className="text-slate-400">Status:</span>
                              <span className={`font-bold text-lg px-2 py-0.5 rounded ${safetyAnalysis.isSafe ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                {safetyAnalysis.isSafe ? 'SEGURO' : 'PERIGO'}
                              </span>
                          </div>
                        </div>
                      )}
                  </div>
              </div>
            )}

            {/* --- Plan View Analysis Calculations --- */}
            {showObject && (
              <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-cyan-400 border-b border-slate-700 pb-2">Determinação da zona de proteção extendida</h3>
                   <div className="space-y-2 text-sm p-3 bg-slate-900/50 rounded-md">
                      <div className="flex justify-between items-center">
                          <span className="text-slate-400">Raio de Centro (Rc):</span>
                          <span className="font-bold font-mono text-lg text-cyan-400">{calculation.planAnalysis.Rc.toFixed(2)} m</span>
                      </div>
                        {protectionRadius1 === protectionRadius2 ? (
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400">Raio Prot. no Solo (Rp):</span>
                                <span className="font-bold font-mono text-lg text-cyan-400">{protectionRadius1.toFixed(2)} m</span>
                            </div>
                        ) : (
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400">Raio Prot. no Solo (Rp1/Rp2):</span>
                                <span className="font-bold font-mono text-lg text-cyan-400">{protectionRadius1.toFixed(2)} m / {protectionRadius2.toFixed(2)} m</span>
                            </div>
                        )}
                      <div className="flex justify-between items-center">
                          <span className="text-slate-400">Raio de Interação (Ri):</span>
                          <span className="font-bold font-mono text-lg text-cyan-400">{calculation.planAnalysis.Ri.toFixed(2)} m</span>
                      </div>
                      <div className="flex justify-between items-center">
                          <span className="text-slate-400">Raio Prot. no Topo Obj. (Rp):</span>
                          <span className="font-bold font-mono text-lg text-cyan-400">{calculation.planAnalysis.Rp.toFixed(2)} m</span>
                      </div>
                      <div className="flex justify-between items-center">
                          <span className="text-slate-400">Distância Máxima (Dm):</span>
                          <span className="font-bold font-mono text-lg text-cyan-400">{calculation.planAnalysis.Dm.toFixed(2)} m</span>
                      </div>
                   </div>
                   <p className="text-xs text-slate-500 pt-1">Cálculos conforme fórmulas para análise em vista superior.</p>
              </div>
            )}
        </div>

        <div className="p-6 border-t border-slate-700/50">
            <button 
                onClick={() => setIsReportModalOpen(true)}
                disabled={!canGenerateReport}
                className="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-all duration-200 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed"
                aria-label="Finalizar e Gerar Relatório"
            >
                <DocumentTextIcon className="w-5 h-5" />
                Finalizar e Gerar Relatório
            </button>
        </div>

        {/* Footer informativo removido conforme solicitado */}
      </aside>
      )}

      {/* Main Content */}
      <main className="flex-1 p-3 grid grid-cols-1 grid-rows-2 gap-4 min-h-0 overflow-hidden">
          <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg flex flex-col min-h-0">
            <h2 className="px-2 pb-2 text-sm font-semibold text-sky-400 border-b border-slate-700 w-full">Vista Frontal (Elevação)</h2>
            <div className="flex-grow mt-2 min-h-0">
                 <ProtectionVisualizer
                    key="elevation-view"
                    mastHeight1={mastHeight}
                    mastHeight2={mastHeight}
                    distance={distance}
                    protectionRadius1={protectionRadius1}
                    protectionRadius2={protectionRadius2}
                    penetrationHeight={penetrationHeight}
                    sphereRadius={sphereRadius}
                    showObject={showObject}
                    objectWidth={objectWidth}
                    objectHeight={objectHeight}
                    objectOffsetX={objectOffsetX}
                    safetyDistanceInfo={safetyAnalysis ? { actualDistance: safetyAnalysis.actualMastToObjectDistance, isSafe: safetyAnalysis.isSafe, closestMast: safetyAnalysis.closestMast } : undefined}
                />
            </div>
          </div>
          <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg flex flex-col min-h-0">
            <h2 className="px-2 pb-2 text-sm font-semibold text-sky-400 border-b border-slate-700 w-full">Vista Aérea (Planta)</h2>
            <div className="flex-grow mt-2 min-h-0">
                <PlanViewVisualizer
                    key="plan-view"
                    protectionRadiusGround1={protectionRadius1}
                    protectionRadiusGround2={protectionRadius2}
                    protectionRadiusObjectTop1={protectionRadiusObjectTop1}
                    protectionRadiusObjectTop2={protectionRadiusObjectTop2}
                    interactionRadius={calculation.planAnalysis.Ri}
                    showObject={showObject}
                    objectWidth={objectWidth}
                    objectHeight={objectHeight}
                    objectDepth={objectDepth}
                    objectOffsetX={objectOffsetX}
                    distance={distance}
                />
            </div>
          </div>
      </main>
       {isReportModalOpen && (
        <ReportModal
          onClose={() => setIsReportModalOpen(false)}
          level={level}
          mastHeight={mastHeight}
          distance={distance}
          sphereRadius={sphereRadius}
          calculationResults={{
              protectionRadius1,
              protectionRadius2,
              penetrationHeight,
              protectionRadiusObjectTop1,
              protectionRadiusObjectTop2,
              errorMessage: calculation.errorMessage,
          }}
          safetyAnalysis={safetyAnalysis}
          object={{
              show: showObject,
              width: objectWidth,
              height: objectHeight,
              offsetX: objectOffsetX,
          }}
        />
      )}
    </div>
  );
}

export default App;
