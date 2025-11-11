import React, { useEffect, useState } from 'react';
import { ProtectionLevel } from '../types';
import ProtectionVisualizer from './ProtectionVisualizer';
import PlanViewVisualizer from './PlanViewVisualizer';
import { LightningIcon } from './icons/LightningIcon';
import { GoogleGenAI, Type } from "@google/genai";
import { SPHERE_RADII } from '../constants';

interface ProjectData {
  level: ProtectionLevel;
  mastHeight: number;
  showObject: boolean;
  objectWidth: number;
  objectHeight: number;
  objectOffsetX: number;
  equipotentialDistance: number;
  sphereRadius: number;
  protectionRadius: number;
  protectionRadiusObjectTop: number;
  requiredSafetyDistance: number;
  lengthL: number;
  actualSafetyDistance: number;
  safetyStatus: 'ok' | 'fail';
  isObjectProtected: boolean;
}

interface ProjectSummaryProps {
  projectData: ProjectData;
  onBackToDesign: () => void;
}

interface Suggestions {
    captores: {
        tipo: string;
        descricao: string;
        preco_estimado: string;
        justificativa: string;
    }[];
    dps: {
        tipo: string;
        descricao: string;
        preco_estimado: string;
        justificativa: string;
    }[];
}

interface CostEstimation {
    custo_total_materiais: string;
    custo_total_mao_de_obra: string;
    custo_total_estimado: string;
    consideracoes: string;
}


const ProjectSummary: React.FC<ProjectSummaryProps> = ({ projectData: pd, onBackToDesign }) => {
    const [suggestions, setSuggestions] = useState<Suggestions | null>(null);
    const [costEstimation, setCostEstimation] = useState<CostEstimation | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // State for the new modal
    const [isModalOpen, setIsModalOpen] = useState(true);
    const [hasPowerLine, setHasPowerLine] = useState<'yes' | 'no' | null>(null);
    const [powerSystem, setPowerSystem] = useState('');
    const [hasDataLine, setHasDataLine] = useState<'yes' | 'no' | null>(null);
    const [dataSystem, setDataSystem] = useState('');

    const handleGenerateSuggestions = async (skip: boolean = false) => {
        setIsModalOpen(false);
        setIsLoading(true);
        setError(null);

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

            const dpsStatus = (pd.isObjectProtected && pd.safetyStatus === 'ok') 
                ? "O objeto está protegido e a distância de segurança foi atendida. O DPS pode ser para surtos induzidos (S2)."
                : "O objeto não está totalmente protegido ou a distância de segurança não foi atendida. O DPS deve ser capaz de suportar o impulso de corrente do raio (S1).";
            
            let extraPromptInfo = '';
            if (!skip) {
                if (hasPowerLine === 'yes' && powerSystem) {
                    extraPromptInfo += `\n- A alimentação elétrica é do tipo: ${powerSystem}. Calcule o custo total considerando a quantidade de DPS de fase e de neutro necessária para este sistema.`;
                }
                if (hasDataLine === 'yes' && dataSystem) {
                    extraPromptInfo += `\n- Possui uma linha de dados do tipo: ${dataSystem}. Inclua a sugestão e o custo de um protetor para este tipo de linha.`;
                }
            }
             if (!pd.showObject) {
                 setIsModalOpen(false); // Don't show modal if there's no object
             }


            const prompt = `
                Baseado nos seguintes dados de um projeto de SPDA (mastro único), forneça sugestões de componentes comerciais disponíveis no mercado brasileiro e uma estimativa de custo.
                
                Dados do Projeto:
                - Nível de Proteção: ${pd.level} (Raio da esfera R=${SPHERE_RADII[pd.level]}m)
                - Altura do Mastro: ${pd.mastHeight.toFixed(2)} m
                - Objeto a proteger está presente: ${pd.showObject ? 'Sim' : 'Não'}
                - Dimensões do objeto (LxA): ${pd.objectWidth.toFixed(2)}m x ${pd.objectHeight.toFixed(2)}m
                - Status de proteção do DPS: ${dpsStatus}
                ${extraPromptInfo}
                
                Tarefas:
                1.  **Sugestão de Componentes:** Retorne uma lista de sugestões para "captores" (mastros) e para "DPS". Para cada item, inclua: tipo, breve descrição, preço estimado em Reais (BRL), e justificativa.
                2.  **Estimativa de Custo:**
                    -   Some o preço de todos os componentes sugeridos para obter o 'custo_total_materiais'.
                    -   Adicione uma estimativa para 'custo_total_mao_de_obra' considerando 1 dia de trabalho de um eletricista e um ajudante para instalar o mastro e o(s) DPS na fronteira da ZPR 0b com a ZPR 1.
                    -   Some os materiais e a mão de obra para obter o 'custo_total_estimado'.
                    -   Crie um parágrafo em 'consideracoes' explicando que os valores são estimativas, não incluem todos os custos (como cabos, conectores, impostos, etc.) e que um profissional deve ser consultado para um orçamento formal.
            `;

            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            captores: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        tipo: { type: Type.STRING },
                                        descricao: { type: Type.STRING },
                                        preco_estimado: { type: Type.STRING },
                                        justificativa: { type: Type.STRING },
                                    },
                                },
                            },
                            dps: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        tipo: { type: Type.STRING },
                                        descricao: { type: Type.STRING },
                                        preco_estimado: { type: Type.STRING },
                                        justificativa: { type: Type.STRING },
                                    },
                                },
                            },
                             estimativa_custo: {
                                type: Type.OBJECT,
                                properties: {
                                    custo_total_materiais: { type: Type.STRING },
                                    custo_total_mao_de_obra: { type: Type.STRING },
                                    custo_total_estimado: { type: Type.STRING },
                                    consideracoes: { type: Type.STRING },
                                }
                            }
                        },
                    },
                },
            });

            const jsonResponse = JSON.parse(response.text);
            setSuggestions({ captores: jsonResponse.captores, dps: jsonResponse.dps });
            setCostEstimation(jsonResponse.estimativa_custo);
        } catch (err) {
            console.error("Error fetching AI suggestions:", err);
            setError("Não foi possível carregar as sugestões da IA. Por favor, tente novamente mais tarde.");
        } finally {
            setIsLoading(false);
        }
    };
    
    // Auto-trigger suggestion generation if no object is being analyzed
    useEffect(() => {
        if (!pd.showObject) {
            handleGenerateSuggestions(true);
        }
    }, [pd.showObject]);


    const renderDpsModal = () => {
        if (!isModalOpen || !pd.showObject) return null;

        return (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 print:hidden">
                <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg">
                    <h3 className="text-xl font-bold text-slate-800 mb-2">Detalhes para Orçamento de DPS</h3>
                    <p className="text-sm text-slate-600 mb-4">Forneça mais detalhes sobre as instalações do objeto para receber sugestões de DPS mais precisas.</p>
                    
                    <div className="space-y-4">
                        {/* Power Line Question */}
                        <div>
                            <label className="font-semibold text-slate-700">1. O objeto possui alimentação elétrica?</label>
                            <div className="flex gap-4 mt-2">
                                <button onClick={() => setHasPowerLine('yes')} className={`px-4 py-2 text-sm rounded-md w-full ${hasPowerLine === 'yes' ? 'bg-blue-600 text-white' : 'bg-slate-200'}`}>Sim</button>
                                <button onClick={() => setHasPowerLine('no')} className={`px-4 py-2 text-sm rounded-md w-full ${hasPowerLine === 'no' ? 'bg-blue-600 text-white' : 'bg-slate-200'}`}>Não</button>
                            </div>
                            {hasPowerLine === 'yes' && (
                                <select value={powerSystem} onChange={(e) => setPowerSystem(e.target.value)} className="mt-2 w-full bg-slate-50 border border-slate-300 rounded-md p-2 text-sm">
                                    <option value="" disabled>Selecione o sistema...</option>
                                    <option value="Monofásico (F+N)">Monofásico (F+N)</option>
                                    <option value="Monofásico (F+F)">Monofásico (F+F)</option>
                                    <option value="Bifásico (F+F+N)">Bifásico (F+F+N)</option>
                                    <option value="Trifásico (F+F+F+N)">Trifásico (F+F+F+N)</option>
                                    <option value="Trifásico (F+F+F)">Trifásico (F+F+F)</option>
                                </select>
                            )}
                        </div>

                        {/* Data Line Question */}
                        <div>
                            <label className="font-semibold text-slate-700">2. O objeto possui linhas de dados/comunicação?</label>
                             <div className="flex gap-4 mt-2">
                                <button onClick={() => setHasDataLine('yes')} className={`px-4 py-2 text-sm rounded-md w-full ${hasDataLine === 'yes' ? 'bg-blue-600 text-white' : 'bg-slate-200'}`}>Sim</button>
                                <button onClick={() => setHasDataLine('no')} className={`px-4 py-2 text-sm rounded-md w-full ${hasDataLine === 'no' ? 'bg-blue-600 text-white' : 'bg-slate-200'}`}>Não</button>
                            </div>
                            {hasDataLine === 'yes' && (
                                <select value={dataSystem} onChange={(e) => setDataSystem(e.target.value)} className="mt-2 w-full bg-slate-50 border border-slate-300 rounded-md p-2 text-sm">
                                     <option value="" disabled>Selecione o tipo...</option>
                                     <option value="Rede Ethernet (RJ45)">Rede Ethernet (RJ45)</option>
                                     <option value="Linha Telefônica (RJ11)">Linha Telefônica (RJ11)</option>
                                     <option value="Cabo Coaxial (TV/Internet)">Cabo Coaxial (TV/Internet)</option>
                                </select>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 mt-6">
                        <button onClick={() => handleGenerateSuggestions(true)} className="text-sm bg-slate-500 hover:bg-slate-600 text-white font-bold py-2 px-4 rounded-lg transition-colors">Pular</button>
                        <button onClick={() => handleGenerateSuggestions(false)} className="text-sm bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">Gerar Sugestões</button>
                    </div>
                </div>
            </div>
        );
    };
    
    const InfoItem = ({ label, value, unit = '' }: { label: string, value: string | number, unit?: string }) => (
        <div className="flex justify-between border-b border-slate-200 py-1">
            <span className="text-slate-600">{label}:</span>
            <span className="font-semibold text-slate-800">{value} {unit}</span>
        </div>
    );
    
    const renderDpsRecommendation = () => {
        if (!pd.showObject) return null;

        let title;
        let message;

        if (!pd.isObjectProtected || pd.safetyStatus === 'fail') {
            title = "Atenção (DPS Classe I):";
            message = "Se o objeto possuir linhas elétricas, estas deverão ser providas de DPS Classe I capaz de receber o impulso S1.";
        } else {
            title = "Seguro (DPS Classe II):";
            message = "Se o objeto possuir linhas elétricas, estas podem ser protegidas por DPS capaz de receber surtos induzidos S2.";
        }

        const commonMessage = "O DPS deve estar na fronteira da ZPR 0b com a ZPR 1.";

        return (
            <div className={`p-3 rounded-lg border text-sm ${pd.safetyStatus === 'ok' && pd.isObjectProtected ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                <p>
                    <strong className={`font-bold ${pd.safetyStatus === 'ok' && pd.isObjectProtected ? 'text-green-800' : 'text-red-800'}`}>{title}</strong>
                    <span className="text-slate-700"> {message}</span>
                </p>
                <p className="mt-1 text-slate-600">{commonMessage}</p>
            </div>
        );
    };

  return (
    <main id="project-summary-container" className="min-h-screen bg-slate-800 text-slate-800 flex flex-col font-sans p-4 sm:p-8 print:p-0 print:bg-white">
        {renderDpsModal()}
        <div className="report-sheet w-full max-w-5xl mx-auto flex-grow bg-white rounded-lg shadow-2xl p-8 print:shadow-none print:rounded-none">
            
            {/* Ações (sem cabeçalho compacto) */}
            <div id="summary-actions" className="flex justify-end items-start mb-6 print:hidden">
                <div className="flex gap-2">
                    <button onClick={onBackToDesign} className="bg-slate-500 hover:bg-slate-600 text-white font-bold py-2 px-4 rounded-lg transition-colors">Voltar ao Editor</button>
                    <button onClick={() => window.print()} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Gerar PDF
                    </button>
                </div>
            </div>
             <div className="hidden print:block mb-8 border-b-2 border-slate-800 pb-4">
                 <h1 className="text-4xl font-bold text-slate-900 text-center">Relatório de Projeto SPDA</h1>
             </div>


            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* Left Column: Data & Status */}
                <div className="md:col-span-1 space-y-6">
                    <section>
                        <h2 className="text-xl font-bold text-slate-700 border-b-2 border-slate-300 pb-1 mb-3">Dados de Entrada</h2>
                        <div className="space-y-1 text-sm">
                            <InfoItem label="Nível de Proteção" value={pd.level} />
                            <InfoItem label="Raio da Esfera (R)" value={pd.sphereRadius.toFixed(2)} unit="m" />
                            <InfoItem label="Altura do Mastro (h)" value={pd.mastHeight.toFixed(2)} unit="m" />
                             {pd.showObject && <>
                                <InfoItem label="Largura do Objeto" value={pd.objectWidth.toFixed(2)} unit="m" />
                                <InfoItem label="Altura do Objeto" value={pd.objectHeight.toFixed(2)} unit="m" />
                                <InfoItem label="Dist. à Equipotencialização" value={pd.equipotentialDistance.toFixed(2)} unit="m" />
                            </>}
                        </div>
                    </section>
                    <section>
                        <h2 className="text-xl font-bold text-slate-700 border-b-2 border-slate-300 pb-1 mb-3">Resultados Calculados</h2>
                        <div className="space-y-1 text-sm">
                             {pd.showObject && <>
                                <InfoItem label="Dist. de Segurança Mínima (d)" value={pd.requiredSafetyDistance.toFixed(2)} unit="m" />
                                <InfoItem label="Dist. de Segurança Real" value={pd.actualSafetyDistance.toFixed(2)} unit="m" />
                            </>}
                        </div>
                    </section>
                    {pd.showObject && (
                        <section>
                            <h2 className="text-xl font-bold text-slate-700 border-b-2 border-slate-300 pb-1 mb-3">Análise de Status</h2>
                            <div className="space-y-2">
                                <div className={`p-2 rounded text-center font-bold ${pd.safetyStatus === 'ok' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                    Distância de Segurança: {pd.safetyStatus === 'ok' ? 'OK' : 'INSUFICIENTE'}
                                </div>
                                <div className={`p-2 rounded text-center font-bold ${pd.isObjectProtected ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                    Proteção do Objeto: {pd.isObjectProtected ? 'PROTEGIDO' : 'NÃO PROTEGIDO'}
                                </div>
                                {renderDpsRecommendation()}
                            </div>
                        </section>
                    )}
                </div>
                
                {/* Right Column: Visualizations */}
                <div className="md:col-span-1 flex flex-col gap-4 min-h-[700px]">
                    <div className="print-visualizer flex-1 min-h-0 border border-slate-300 rounded-lg p-2">
                        <ProtectionVisualizer {...pd} renderMessageExternally={true} isSummaryView={true} />
                    </div>
                    <div className="print-visualizer flex-1 min-h-0 border border-slate-300 rounded-lg p-2">
                        <PlanViewVisualizer protectionRadiusGround={pd.protectionRadius} {...pd} isSummaryView={true} />
                    </div>
                </div>
            </div>
            
            {/* AI Suggestions Section */}
            <section className="mt-8 pt-6 border-t-2 border-slate-300">
                <div className="flex items-center gap-3 mb-4">
                    <LightningIcon className="w-8 h-8 text-yellow-500" />
                    <h2 className="text-2xl font-bold text-slate-700">Sugestões e Orçamento (IA)</h2>
                </div>
                {isLoading && <div className="text-center text-slate-500">Carregando sugestões e orçamento...</div>}
                {error && <div className="text-center text-red-600 bg-red-100 p-3 rounded-lg">{error}</div>}
                {!isLoading && !error && !suggestions && <div className="text-center text-slate-500">Aguardando informações para gerar sugestões...</div>}
                
                {suggestions && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Captores Suggestions */}
                        <div>
                            <h3 className="text-lg font-semibold mb-2 text-blue-800">Captores (Mastros)</h3>
                            <div className="space-y-4">
                                {suggestions.captores.map((item, index) => (
                                    <div key={index} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                                        <h4 className="font-bold text-slate-800">{item.tipo}</h4>
                                        <p className="text-sm text-slate-600 mt-1">{item.descricao}</p>
                                        <p className="text-sm text-slate-600 mt-2"><strong className="text-slate-700">Justificativa:</strong> {item.justificativa}</p>
                                        <p className="text-right font-semibold text-blue-700 mt-2">{item.preco_estimado}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                        {/* DPS Suggestions */}
                        <div>
                            <h3 className="text-lg font-semibold mb-2 text-blue-800">Dispositivos de Proteção (DPS)</h3>
                             <div className="space-y-4">
                                {suggestions.dps.map((item, index) => (
                                    <div key={index} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                                        <h4 className="font-bold text-slate-800">{item.tipo}</h4>
                                        <p className="text-sm text-slate-600 mt-1">{item.descricao}</p>
                                        <p className="text-sm text-slate-600 mt-2"><strong className="text-slate-700">Justificativa:</strong> {item.justificativa}</p>
                                        <p className="text-right font-semibold text-blue-700 mt-2">{item.preco_estimado}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
                
                 {costEstimation && (
                    <div className="mt-8 pt-4 border-t border-slate-300">
                        <h3 className="text-xl font-bold text-slate-700 mb-3">Estimativa de Custo Total</h3>
                        <div className="bg-slate-100 p-4 rounded-lg border border-slate-200">
                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Custo de Materiais:</span>
                                    <span className="font-semibold text-slate-800">{costEstimation.custo_total_materiais}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Mão de Obra (Eletricista + Ajudante):</span>
                                    <span className="font-semibold text-slate-800">{costEstimation.custo_total_mao_de_obra}</span>
                                </div>
                                <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-300">
                                    <span className="font-bold text-slate-800">Custo Total Estimado:</span>
                                    <span className="font-bold text-xl text-blue-700">{costEstimation.custo_total_estimado}</span>
                                </div>
                            </div>
                        </div>
                        <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                             <h4 className="font-semibold text-amber-800">Considerações Importantes</h4>
                             <p className="text-sm text-amber-700 mt-1">{costEstimation.consideracoes}</p>
                        </div>
                    </div>
                 )}

            </section>
        </div>
    </main>
  );
};

export default ProjectSummary;
