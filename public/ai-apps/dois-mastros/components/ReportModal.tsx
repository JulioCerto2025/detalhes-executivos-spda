import React, { useState, useMemo } from 'react';
import { ProtectionLevel } from '../types';
import { SPHERE_RADII } from '../constants';
import ProtectionVisualizer from './ProtectionVisualizer';
import PlanViewVisualizer from './PlanViewVisualizer';

const CloseIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
);
const PrinterIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm7-8a1 1 0 11-2 0 1 1 0 012 0z" />
    </svg>
);
const BackIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
    </svg>
);


const COST_CONSTANTS = {
  MAST_COST_PER_METER: 165.00,
  DPS_POWER_CLASS_II_COST: 95.00, // per pole
  DPS_DATA_LINE_COST: 150.00,
  BASE_LABOR_COST: 900.00,
  LABOR_COST_PER_MAST: 450.00,
};

type PowerConfig = 'none' | 'mono' | 'bi' | 'tri';

interface ReportModalProps {
    onClose: () => void;
    level: ProtectionLevel;
    mastHeight: number;
    distance: number;
    sphereRadius: number;
    calculationResults: {
        protectionRadius1: number;
        protectionRadius2: number;
        penetrationHeight: number | null;
        protectionRadiusObjectTop1?: number;
        protectionRadiusObjectTop2?: number;
        errorMessage: string | null;
    };
    safetyAnalysis: any;
    object: {
        show: boolean;
        width: number;
        height: number;
        offsetX: number;
    };
}

const ReportModal: React.FC<ReportModalProps> = (props) => {
    const [step, setStep] = useState<'config' | 'report'>('config');
    const [powerConfig, setPowerConfig] = useState<PowerConfig>('tri');
    const [dataLines, setDataLines] = useState<number>(1);
    
    const costs = useMemo(() => {
        const totalMastHeight = 2 * props.mastHeight;
        const mastCost = totalMastHeight * COST_CONSTANTS.MAST_COST_PER_METER;

        let dpsPowerUnits = 0;
        if (powerConfig === 'mono') dpsPowerUnits = 2; // F+N
        if (powerConfig === 'bi') dpsPowerUnits = 3;   // F+F+N
        if (powerConfig === 'tri') dpsPowerUnits = 4;   // F+F+F+N
        const dpsPowerCost = dpsPowerUnits * COST_CONSTANTS.DPS_POWER_CLASS_II_COST;
        const dpsDataCost = dataLines * COST_CONSTANTS.DPS_DATA_LINE_COST;
        const totalDpsCost = dpsPowerCost + dpsDataCost;

        const laborCost = COST_CONSTANTS.BASE_LABOR_COST + (2 * COST_CONSTANTS.LABOR_COST_PER_MAST);

        const totalCost = mastCost + totalDpsCost + laborCost;
        
        return { mastCost, dpsPowerUnits, dpsPowerCost, dataLines, dpsDataCost, totalDpsCost, laborCost, totalCost };
    }, [props.mastHeight, powerConfig, dataLines]);

    const handlePrint = () => {
        window.print();
    };

    const renderConfig = () => (
        <>
            <h2 className="text-2xl font-bold text-slate-100">Configurar Relatório</h2>
            <p className="text-slate-400 mt-2">Forneça detalhes sobre as entradas da edificação para a estimativa de custos dos DPS.</p>
            
            <div className="mt-6 space-y-6">
                 <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Entrada de Energia</label>
                    <select value={powerConfig} onChange={(e) => setPowerConfig(e.target.value as PowerConfig)} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition">
                        <option value="none">Sem entrada de energia</option>
                        <option value="mono">Monofásica (F+N)</option>
                        <option value="bi">Bifásica (F+F+N)</option>
                        <option value="tri">Trifásica (F+F+F+N)</option>
                    </select>
                </div>
                 <div>
                    <label htmlFor="dataLines" className="block text-sm font-medium text-slate-300 mb-2">Número de Linhas de Dados/Sinal</label>
                    <input id="dataLines" type="number" min="0" step="1" value={dataLines} onChange={e => setDataLines(parseInt(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" />
                     <p className="text-xs text-slate-500 mt-1">Ex: Internet, telefonia, TV a cabo.</p>
                </div>
            </div>

             <div className="mt-8 pt-6 border-t border-slate-700">
                <button onClick={() => setStep('report')} className="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                    Gerar Relatório
                </button>
            </div>
        </>
    );

    const renderReport = () => (
        <div id="printable-report" className="text-slate-300 print:text-black">
            <style>
                {`
                    @media print {
                        body {
                            background-color: #fff !important;
                        }
                        .no-print {
                            display: none !important;
                        }
                        .printable-report-container {
                             position: absolute !important;
                             left: 0 !important;
                             top: 0 !important;
                             width: 100% !important;
                             height: auto !important;
                             box-shadow: none !important;
                             border: none !important;
                        }
                        .print-page-break {
                            page-break-before: always;
                        }
                        .bg-slate-950-print {
                             background-color: #f8fafc !important; /* slate-50 */
                        }
                    }
                `}
            </style>
            <div className="flex justify-end items-center mb-6">
                <div className="no-print flex items-center gap-2">
                    <button onClick={() => setStep('config')} className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 transition-colors" title="Voltar"><BackIcon className="w-5 h-5"/></button>
                    <button onClick={handlePrint} className="py-2 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 flex items-center gap-2 transition-colors" title="Imprimir"><PrinterIcon className="w-5 h-5"/>Imprimir</button>
                </div>
            </div>

            <div className="space-y-8">
                 {/* Section: Input Data */}
                <section>
                    <h3 className="text-xl font-semibold border-b-2 border-slate-700 pb-2 mb-4 text-sky-400 print:text-sky-600">1. Dados de Entrada</h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm p-4 bg-slate-900/50 rounded-md bg-slate-950-print">
                        <div><strong className="block text-slate-400 print:text-gray-500">Nível de Proteção:</strong> Nível {props.level}</div>
                        <div><strong className="block text-slate-400 print:text-gray-500">Raio da Esfera (R):</strong> {props.sphereRadius} m</div>
                        <div><strong className="block text-slate-400 print:text-gray-500">Altura dos Mastros (h):</strong> {props.mastHeight.toFixed(2)} m</div>
                        <div><strong className="block text-slate-400 print:text-gray-500">Distância (d):</strong> {props.distance.toFixed(2)} m</div>
                        {props.object.show && <>
                            <div><strong className="block text-slate-400 print:text-gray-500">Altura do Objeto:</strong> {props.object.height.toFixed(2)} m</div>
                            <div><strong className="block text-slate-400 print:text-gray-500">Largura do Objeto:</strong> {props.object.width.toFixed(2)} m</div>
                        </>}
                    </div>
                </section>
                {/* Section: Results */}
                <section>
                    <h3 className="text-xl font-semibold border-b-2 border-slate-700 pb-2 mb-4 text-sky-400 print:text-sky-600">2. Resultados do Cálculo</h3>
                     <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm p-4 bg-slate-900/50 rounded-md bg-slate-950-print">
                        <div><strong className="block text-slate-400 print:text-gray-500">Raio Prot. no Solo (Rp1):</strong> {props.calculationResults.protectionRadius1.toFixed(2)} m</div>
                        <div><strong className="block text-slate-400 print:text-gray-500">Raio Prot. no Solo (Rp2):</strong> {props.calculationResults.protectionRadius2.toFixed(2)} m</div>
                        <div><strong className="block text-slate-400 print:text-gray-500">Altura de Penetração (hp):</strong> {props.calculationResults.penetrationHeight !== null ? props.calculationResults.penetrationHeight.toFixed(2) + ' m' : 'N/A'}</div>
                         {props.object.show && <>
                           <div><strong className="block text-slate-400 print:text-gray-500">Raio Prot. no Topo Obj. (Rp_obj1):</strong> {props.calculationResults.protectionRadiusObjectTop1?.toFixed(2) ?? '0.00'} m</div>
                            <div><strong className="block text-slate-400 print:text-gray-500">Raio Prot. no Topo Obj. (Rp_obj2):</strong> {props.calculationResults.protectionRadiusObjectTop2?.toFixed(2) ?? '0.00'} m</div>
                         </>}
                    </div>
                    {props.calculationResults.errorMessage && <p className="mt-3 text-amber-400 bg-amber-900/50 p-3 rounded-md text-sm">{props.calculationResults.errorMessage}</p>}
                </section>

                 {/* Section: Drawings */}
                <section className="print-page-break">
                    <h3 className="text-xl font-semibold border-b-2 border-slate-700 pb-2 mb-4 text-sky-400 print:text-sky-600">3. Prancha de Desenhos</h3>
                    <div className="space-y-4">
                        <div className="h-[45vh] min-h-[400px] border border-slate-700 rounded-lg p-2">
                             <h4 className="text-sm font-semibold mb-2 ml-2 text-slate-300 print:text-black">Vista Frontal (Elevação)</h4>
                            <ProtectionVisualizer {...props} mastHeight1={props.mastHeight} mastHeight2={props.mastHeight} protectionRadius1={props.calculationResults.protectionRadius1} protectionRadius2={props.calculationResults.protectionRadius2} penetrationHeight={props.calculationResults.penetrationHeight} showObject={props.object.show} objectWidth={props.object.width} objectHeight={props.object.height} objectOffsetX={props.object.offsetX} safetyDistanceInfo={props.safetyAnalysis ? { actualDistance: props.safetyAnalysis.actualMastToObjectDistance, isSafe: props.safetyAnalysis.isSafe, closestMast: props.safetyAnalysis.closestMast } : undefined} />
                        </div>
                         <div className="h-[45vh] min-h-[400px] border border-slate-700 rounded-lg p-2">
                            <h4 className="text-sm font-semibold mb-2 ml-2 text-slate-300 print:text-black">Vista Aérea (Planta)</h4>
                            <PlanViewVisualizer protectionRadiusGround1={props.calculationResults.protectionRadius1} protectionRadiusGround2={props.calculationResults.protectionRadius2} protectionRadiusObjectTop1={props.calculationResults.protectionRadiusObjectTop1} protectionRadiusObjectTop2={props.calculationResults.protectionRadiusObjectTop2} showObject={props.object.show} objectWidth={props.object.width} objectHeight={props.object.height} objectOffsetX={props.object.offsetX} distance={props.distance} />
                        </div>
                    </div>
                </section>

                {/* Section: Costs */}
                <section className="print-page-break">
                    <h3 className="text-xl font-semibold border-b-2 border-slate-700 pb-2 mb-4 text-sky-400 print:text-sky-600">4. Estimativa de Custos e Materiais</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-300 print:text-black">
                            <thead className="text-xs text-slate-400 uppercase bg-slate-900/50 print:bg-slate-200">
                                <tr>
                                    <th scope="col" className="px-6 py-3">Item</th>
                                    <th scope="col" className="px-6 py-3">Descrição / Qtd.</th>
                                    <th scope="col" className="px-6 py-3 text-right">Custo Unit.</th>
                                    <th scope="col" className="px-6 py-3 text-right">Custo Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="border-b border-slate-700"><td colSpan={4} className="px-6 py-2 font-semibold text-slate-400 bg-slate-900/30 print:bg-slate-100">Captores</td></tr>
                                <tr className="border-b border-slate-700">
                                    <td className="px-6 py-4">Mastros</td>
                                    <td>2 unidades de {props.mastHeight.toFixed(2)} m</td>
                                    <td className="text-right">{COST_CONSTANTS.MAST_COST_PER_METER.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})} / metro</td>
                                    <td className="text-right">{costs.mastCost.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                                </tr>
                                 <tr className="border-b border-slate-700"><td colSpan={4} className="px-6 py-2 font-semibold text-slate-400 bg-slate-900/30 print:bg-slate-100">Protetores de Surto (DPS)</td></tr>
                                 <tr className="border-b border-slate-700">
                                    <td className="px-6 py-4">DPS de Energia (Classe II)</td>
                                    <td>{costs.dpsPowerUnits} unidade(s)</td>
                                    <td className="text-right">{COST_CONSTANTS.DPS_POWER_CLASS_II_COST.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                                    <td className="text-right">{costs.dpsPowerCost.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                                </tr>
                                <tr className="border-b border-slate-700">
                                    <td className="px-6 py-4">DPS de Dados/Sinal</td>
                                    <td>{costs.dataLines} unidade(s)</td>
                                    <td className="text-right">{COST_CONSTANTS.DPS_DATA_LINE_COST.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                                    <td className="text-right">{costs.dpsDataCost.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                                </tr>
                                 <tr className="border-b border-slate-700"><td colSpan={4} className="px-6 py-2 font-semibold text-slate-400 bg-slate-900/30 print:bg-slate-100">Mão de Obra</td></tr>
                                  <tr className="border-b border-slate-700">
                                    <td className="px-6 py-4">Instalação</td>
                                    <td>Base + 2 mastros</td>
                                    <td className="text-right">-</td>
                                    <td className="text-right">{costs.laborCost.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                                </tr>
                            </tbody>
                             <tfoot>
                                <tr className="font-semibold text-slate-100 print:text-black">
                                    <td colSpan={3} className="px-6 py-4 text-right text-lg">Total Estimado</td>
                                    <td className="px-6 py-4 text-right text-lg">{costs.totalCost.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <p className="text-xs text-slate-500 mt-4">Nota: Os custos são estimativas baseadas em valores de mercado e podem variar. Consulte fornecedores para cotações precisas.</p>
                </section>
            </div>
        </div>
    );


    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 no-print">
            <div className="bg-slate-800 w-full max-w-4xl max-h-[90vh] rounded-xl shadow-2xl flex flex-col printable-report-container">
                 <div className="flex-shrink-0 p-4 border-b border-slate-700 flex justify-between items-center no-print">
                    <div/>
                    <button onClick={props.onClose} className="p-2 rounded-full hover:bg-slate-700 transition-colors" aria-label="Fechar">
                        <CloseIcon className="w-6 h-6 text-slate-400" />
                    </button>
                </div>
                <div className="flex-grow p-6 md:p-8 overflow-y-auto">
                    {step === 'config' ? renderConfig() : renderReport()}
                </div>
            </div>
        </div>
    );
};

export default ReportModal;
