import React, { useMemo } from 'react';
import { ProtectionLevel } from '../../types';
import { SPHERE_RADII } from '../../constants';

type Mode = 'one' | 'two';

export interface IAOneParams {
  mastHeight: number;
  showObject: boolean;
  objectWidth: number;
  objectHeight: number;
  objectOffsetX: number;
  equipotentialDistance: number;
  sliderMin: number;
  sliderMax: number;
}

export interface IATwoParams {
  mastHeight: number;
  distance: number;
  showObject: boolean;
  objectWidth: number;
  objectHeight: number;
  objectDepth: number;
  objectOffsetX: number;
  conductorLengthL: number;
  sliderMin: number;
  sliderMax: number;
}

export default function IAParametersPanel({
  mode,
  one,
  two,
  onChange,
  headerTitle,
  protectionLevel,
  computedOne,
  onGenerateReport,
}: {
  mode: Mode;
  one?: IAOneParams;
  two?: IATwoParams;
  onChange: (next: Partial<IAOneParams & IATwoParams>) => void;
  headerTitle?: string;
  protectionLevel?: ProtectionLevel;
  computedOne?: { lengthL?: number; requiredSafetyDistance?: number } | null;
  onGenerateReport?: () => void;
}) {
  const isOne = mode === 'one';
  const KI_MAP: Record<ProtectionLevel, number> = {
    I: 0.08,
    II: 0.06,
    III: 0.04,
    IV: 0.04,
  } as const;
  const ki = protectionLevel ? KI_MAP[protectionLevel] : undefined;
  const sphereRadius = protectionLevel ? SPHERE_RADII[protectionLevel] : undefined;
  const safetyTwo = useMemo(() => {
    if (!two || !ki) return null;
    const hObj = Number(two.objectHeight) || 0;
    const distEq = Number(two.conductorLengthL) || 0;
    const l = hObj + distEq;
    const dmin = ki * l; // kc/km = 1
    return { l, dmin };
  }, [two, ki]);
  const extendedTwo = useMemo(() => {
    if (!two || !sphereRadius) return null;
    const H = two.mastHeight;
    const A = two.objectHeight;
    const d = two.distance;
    if (!H || H <= 0 || H > sphereRadius) return null;
    const RcTerm = 2 * sphereRadius * H - H * H;
    const Rc = RcTerm > 0 ? Math.sqrt(RcTerm) : 0;
    const RpSolo = Math.sqrt(H * (2 * sphereRadius - H));
    let Ri = 0;
    let RpTopo = 0;
    let Dmx = 0;
    if (two.showObject && A && A > 0 && H > A) {
      const RiTerm = 2 * sphereRadius * A - A * A;
      Ri = RiTerm > 0 ? Math.sqrt(RiTerm) : 0;
      RpTopo = Rc - Ri > 0 ? Rc - Ri : 0;
      const dmTerm = sphereRadius * sphereRadius - Math.pow(sphereRadius - H + A, 2);
      Dmx = dmTerm > 0 ? 2 * Math.sqrt(dmTerm) : 0;
    }
    return { Rc, RpSolo, Ri, RpTopo, Dmx, d };
  }, [two, sphereRadius]);
  return (
    <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg">
      {headerTitle && (
        <h2 className="text-base font-semibold text-sky-400 mb-3 border-b border-slate-700 pb-2">
          {headerTitle}
        </h2>
      )}

      {isOne && one && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Alt. Mastro (m)</label>
            <input
              type="number"
              value={one.mastHeight}
              onChange={(e) => onChange({ mastHeight: parseFloat(e.target.value) })}
              className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
              step="0.5"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-slate-300">Objeto para Análise</label>
              <input
                type="checkbox"
                checked={one.showObject}
                onChange={(e) => onChange({ showObject: e.target.checked })}
                className="h-4 w-4 rounded bg-slate-700 border-slate-600 text-sky-500 focus:ring-sky-500"
              />
            </div>
            {one.showObject && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col text-xs font-medium text-slate-300">
                    Larg. (m)
                    <input
                      type="number"
                      value={one.objectWidth}
                      onChange={(e) => onChange({ objectWidth: parseFloat(e.target.value) })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                      step="0.5"
                    />
                  </label>
                  <label className="flex flex-col text-xs font-medium text-slate-300">
                    Alt. (m)
                    <input
                      type="number"
                      value={one.objectHeight}
                      onChange={(e) => onChange({ objectHeight: parseFloat(e.target.value) })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                      step="0.5"
                    />
                  </label>
                </div>
                <label className="flex flex-col text-xs font-medium text-slate-300">
                  Posição Horizontal
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="range"
                      min={one.sliderMin}
                      max={one.sliderMax}
                      step="0.1"
                      value={one.objectOffsetX}
                      onChange={(e) => onChange({ objectOffsetX: parseFloat(e.target.value) })}
                      className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="font-mono text-xs w-16 text-center">{one.objectOffsetX.toFixed(1)}m</span>
                  </div>
                </label>
              </div>
            )}
          </div>

          {one.showObject && (
            <div>
              <h3 className="text-sm font-semibold text-amber-400 mb-2">Distância de Segurança</h3>
              <label className="flex flex-col text-xs font-medium text-slate-300">
                Dist. à Equipotencialização
                <input
                  type="number"
                  value={one.equipotentialDistance}
                  onChange={(e) => onChange({ equipotentialDistance: parseFloat(e.target.value) })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                  step="0.5"
                />
              </label>
              <div className="mt-3 p-3 rounded-md border border-slate-700 bg-slate-900/50">
                <div className="text-center font-mono text-sm text-amber-300 py-1">
                  d = k<sub>i</sub> · (k<sub>c</sub> / k<sub>m</sub>) · l
                </div>
                <div className="space-y-1 mt-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Fator k<sub>i</sub> (Nível {protectionLevel ?? '—'}):</span>
                    <span className="font-mono text-white">{ki !== undefined ? ki.toFixed(2) : '—'}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Fator k<sub>c</sub> (Descida única):</span>
                    <span className="font-mono text-white">1.0</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Fator k<sub>m</sub> (Isolação no ar):</span>
                    <span className="font-mono text-white">1.0</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400" title="Altura do objeto + Distância à equipotencialização">Comprimento l:</span>
                    <span className="font-mono text-white">
                      {(
                        (computedOne?.lengthL ?? (one.objectHeight + one.equipotentialDistance))
                      ).toFixed(2)} m
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-700">
                  <span className="text-slate-300 font-semibold text-xs">Dist. Mínima:</span>
                  <span className="font-mono text-lg text-yellow-400">
                    {(
                      computedOne?.requiredSafetyDistance ?? ((ki ?? 0) * (one.objectHeight + one.equipotentialDistance))
                    ).toFixed(2)} m
                  </span>
                </div>
                {/* Botão de relatório removido conforme solicitado */}
              </div>
            </div>
          )}
        </div>
      )}

      {!isOne && two && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col text-xs font-medium text-slate-300">
              Alt. Mastros (m)
              <input
                type="number"
                value={two.mastHeight}
                onChange={(e) => onChange({ mastHeight: parseFloat(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                step="0.5"
              />
            </label>
            <label className="flex flex-col text-xs font-medium text-slate-300">
              Dist. Mastros (m)
              <input
                type="number"
                value={two.distance}
                onChange={(e) => onChange({ distance: parseFloat(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                step="0.5"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-slate-300">Objeto para Análise</label>
              <input
                type="checkbox"
                checked={two.showObject}
                onChange={(e) => onChange({ showObject: e.target.checked })}
                className="h-4 w-4 rounded bg-slate-700 border-slate-600 text-sky-500 focus:ring-sky-500"
              />
            </div>
            {two.showObject && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col text-xs font-medium text-slate-300">
                    Larg. (m)
                    <input
                      type="number"
                      value={two.objectWidth}
                      onChange={(e) => onChange({ objectWidth: parseFloat(e.target.value) })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                      step="0.5"
                    />
                  </label>
                  <label className="flex flex-col text-xs font-medium text-slate-300">
                    Prof. (m)
                    <input
                      type="number"
                      value={two.objectDepth}
                      onChange={(e) => onChange({ objectDepth: parseFloat(e.target.value) })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                      step="0.5"
                    />
                  </label>
                  <label className="flex flex-col text-xs font-medium text-slate-300">
                    Alt. (m)
                    <input
                      type="number"
                      value={two.objectHeight}
                      onChange={(e) => onChange({ objectHeight: parseFloat(e.target.value) })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                      step="0.5"
                    />
                  </label>
                </div>
                <label className="flex flex-col text-xs font-medium text-slate-300">
                  Posição Horizontal
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="range"
                      min={two.sliderMin}
                      max={two.sliderMax}
                      step="0.1"
                      value={two.objectOffsetX}
                      onChange={(e) => onChange({ objectOffsetX: parseFloat(e.target.value) })}
                      className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="font-mono text-xs w-16 text-center">{two.objectOffsetX.toFixed(1)}m</span>
                  </div>
                </label>
              </div>
            )}
          </div>

          {two.showObject && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-amber-400">Análise de Distância de Segurança (S)</h3>
              <label className="flex flex-col text-xs font-medium text-slate-300">
                Distância à equipotencialização mais próxima (m)
                <input
                  type="number"
                  value={two.conductorLengthL}
                  onChange={(e) => onChange({ conductorLengthL: parseFloat(e.target.value) })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 mt-1 text-white"
                  step="0.5"
                />
              </label>
              {/* Card de cálculo de distância de segurança (Etapa 6) */}
              <div className="mt-2 p-3 rounded-md border border-slate-700 bg-slate-900/50">
                <div className="text-center font-mono text-sm text-slate-200">d = k_i · (k_c / k_m) · l</div>
                <div className="space-y-1 mt-2">
                  <div className="flex justify-between text-xs"><span className="text-slate-400">Fator k_i (Nível {protectionLevel ?? '—'}):</span><span className="font-mono text-white">{ki !== undefined ? ki.toFixed(2) : '—'}</span></div>
                  <div className="flex justify-between text-xs"><span className="text-slate-400">Fator k_c (Descida única):</span><span className="font-mono text-white">1.0</span></div>
                  <div className="flex justify-between text-xs"><span className="text-slate-400">Fator k_m (Isolação no ar):</span><span className="font-mono text-white">1.0</span></div>
                  <div className="flex justify-between text-xs"><span className="text-slate-400">Comprimento l:</span><span className="font-mono text-white">{(safetyTwo ? safetyTwo.l.toFixed(2) : '0.00')} m</span></div>
                </div>
                <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-700">
                  <span className="text-slate-300 font-semibold text-xs">Dist. Mínima:</span>
                  <span className="font-mono text-lg text-yellow-400">{(safetyTwo ? safetyTwo.dmin.toFixed(2) : '0.00')} m</span>
                </div>
              </div>
              {/* Etapa 6 — Zona de Proteção Estendida */}
              <div className="mt-3 p-3 rounded-md border border-slate-700 bg-slate-900/50">
                <h4 className="text-xs font-semibold text-sky-300 mb-2">Zona de Proteção Estendida</h4>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Raio Centro:</span>
                    <span className="font-mono text-white">{extendedTwo ? extendedTwo.Rc.toFixed(2) : '—'} m</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Raio Solo:</span>
                    <span className="font-mono text-white">{extendedTwo ? extendedTwo.RpSolo.toFixed(2) : '—'} m</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Raio Interação:</span>
                    <span className="font-mono text-white">{extendedTwo ? extendedTwo.Ri.toFixed(2) : '—'} m</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Raio Topo Obj:</span>
                    <span className="font-mono text-white">{extendedTwo ? extendedTwo.RpTopo.toFixed(2) : '—'} m</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Dist. Máx.:</span>
                    <span className="font-mono text-white">{extendedTwo ? extendedTwo.Dmx.toFixed(2) : '—'} m</span>
                  </div>
                </div>
                {extendedTwo && typeof extendedTwo.d === 'number' && extendedTwo.Dmx > 0 && extendedTwo.d > extendedTwo.Dmx && (
                  <div className="mt-2 text-[11px] text-amber-400">Distância entre mastros acima do máximo. Ajuste para conexão.</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
