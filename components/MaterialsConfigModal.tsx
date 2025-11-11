import React, { useEffect, useState } from 'react';
import { MATERIALS_DATA } from '../utils/materials';

export type MaterialsOverrides = Partial<Record<keyof typeof MATERIALS_DATA, { description?: string; model?: string; unitPrice?: number }>>;

interface MaterialsConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialOverrides?: MaterialsOverrides;
  onSave: (overrides: MaterialsOverrides) => void;
}

const groupOrder: Array<{ key: keyof typeof MATERIALS_DATA; label: string; group: 'Captação' | 'Descidas' | 'Aterramento' }>= [
  { key: 'captor', label: 'Captor', group: 'Captação' },
  { key: 'base', label: 'Base para Mastro', group: 'Captação' },
  { key: 'cable', label: 'Cabo de Cobertura', group: 'Captação' },
  { key: 'downConductor', label: 'Condutor de Descida (barra alumínio)', group: 'Descidas' },
  { key: 'clamp', label: 'Presilhas/Fixação', group: 'Descidas' },
  { key: 'groundCable', label: 'Cabo de aterramento (cobre 50mm²)', group: 'Aterramento' },
  { key: 'groundRing', label: 'Anel de aterramento (cobre 50mm²)', group: 'Aterramento' },
  { key: 'inspectionBox', label: 'Caixa de inspeção', group: 'Aterramento' },
  { key: 'exothermicMold', label: 'Molde solda exotérmica', group: 'Aterramento' },
  { key: 'exothermicWeld', label: 'Carga solda exotérmica', group: 'Aterramento' },
  // { key: 'groundRod', label: 'Haste de Aterramento', group: 'Aterramento' }, // omitido neste caso
];

const MaterialsConfigModal: React.FC<MaterialsConfigModalProps> = ({ isOpen, onClose, initialOverrides, onSave }) => {
  const [overrides, setOverrides] = useState<MaterialsOverrides>(initialOverrides ?? {});

  useEffect(() => { setOverrides(initialOverrides ?? {}); }, [initialOverrides]);

  if (!isOpen) return null;

  const handleChange = (key: keyof typeof MATERIALS_DATA, field: 'description'|'model'|'unitPrice', value: string | number) => {
    setOverrides(prev => ({
      ...prev,
      [key]: { 
        description: field === 'description' ? String(value) : (prev[key]?.description),
        model: field === 'model' ? String(value) : (prev[key]?.model),
        unitPrice: field === 'unitPrice' ? Number(value) : (prev[key]?.unitPrice),
      }
    }));
  };

  const formatCurrency = (n: number) => n?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-40" onClick={onClose}></div>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-slate-800 border border-slate-700 rounded-lg shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
          <header className="p-4 border-b border-slate-700 flex justify-between items-center">
            <h2 className="text-lg font-bold text-sky-400">Configurar Materiais</h2>
            <button onClick={onClose} className="text-slate-400 hover:text-white">&times;</button>
          </header>
          <main className="p-4 overflow-y-auto">
            <p className="text-sm text-slate-300 mb-4">Informe os materiais realmente utilizados nas etapas de Captação, Descidas e Aterramento. Suas escolhas serão refletidas na lista de materiais e nos valores unitários.</p>
            {(['Captação','Descidas','Aterramento'] as const).map(section => (
              <div key={section} className="mb-6">
                <div className="text-sky-300 font-semibold mb-2">{section}</div>
                <div className="space-y-3">
                  {groupOrder.filter(g => g.group === section).map(g => {
                    const base = MATERIALS_DATA[g.key];
                    const ov = overrides[g.key] ?? {};
                    return (
                      <div key={g.key} className="border border-slate-700 rounded-md p-3">
                        <div className="text-xs text-slate-400 mb-2">{g.label}</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <label className="flex flex-col text-sm">
                            <span className="text-slate-300 mb-1">Descrição</span>
                            <input
                              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white"
                              value={ov.description ?? base.description}
                              onChange={e => handleChange(g.key, 'description', e.target.value)}
                            />
                          </label>
                          <label className="flex flex-col text-sm">
                            <span className="text-slate-300 mb-1">Modelo/Norma</span>
                            <input
                              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white"
                              value={ov.model ?? base.model}
                              onChange={e => handleChange(g.key, 'model', e.target.value)}
                            />
                          </label>
                          <label className="flex flex-col text-sm">
                            <span className="text-slate-300 mb-1">Preço Unitário (BRL)</span>
                            <input
                              type="number"
                              step="0.01"
                              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white"
                              value={ov.unitPrice ?? base.unitPrice}
                              onChange={e => handleChange(g.key, 'unitPrice', parseFloat(e.target.value))}
                            />
                            <span className="text-[11px] text-slate-400 mt-1">Atual: {formatCurrency(ov.unitPrice ?? base.unitPrice)}</span>
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </main>
          <footer className="p-4 border-t border-slate-700 flex justify-end gap-2">
            <button onClick={onClose} className="bg-slate-600 hover:bg-slate-500 text-white font-semibold px-3 py-2 rounded">Cancelar</button>
            <button onClick={() => onSave(overrides)} className="bg-sky-600 hover:bg-sky-500 text-white font-semibold px-3 py-2 rounded">Salvar</button>
          </footer>
        </div>
      </div>
    </>
  );
};

export default MaterialsConfigModal;
