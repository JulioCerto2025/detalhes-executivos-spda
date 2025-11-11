import React from 'react';
import { ReportData } from '../utils/materials';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: ReportData | null;
}

const ReportModal: React.FC<ReportModalProps> = ({ isOpen, onClose, data }) => {
  if (!isOpen || !data) return null;

  const formatCurrency = (value: number) => {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/70 z-40" onClick={onClose}></div>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-slate-800 border border-slate-700 rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col print:shadow-none print:border-none print:max-h-full print:max-w-full">
          <header className="p-4 border-b border-slate-700 flex justify-between items-center print:hidden">
            <h2 className="text-xl font-bold text-sky-400">Relatório de Materiais (Estimativa)</h2>
            <button onClick={onClose} className="text-slate-400 hover:text-white">&times;</button>
          </header>

          <main className="p-6 overflow-y-auto flex-grow">
            <div className="prose prose-invert prose-sm max-w-none mb-6 print:hidden">
              <p>
                A lista a seguir apresenta uma estimativa de materiais com base nos parâmetros do projeto.
                Os modelos e preços são apenas sugestões para fins orçamentários.
              </p>
            </div>
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-700/50 text-xs text-slate-300 uppercase">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Modelo Sugerido</th>
                  <th className="px-4 py-3 text-center">Quant.</th>
                  <th className="px-4 py-3 text-center">Un.</th>
                  <th className="px-4 py-3 text-right">Preço Unit.</th>
                  <th className="px-4 py-3 text-right">Preço Total</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(item => (
                  <tr key={item.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                    <td className="px-4 py-3 font-medium">{item.description}</td>
                    <td className="px-4 py-3 text-slate-400 font-mono">{item.model}</td>
                    <td className="px-4 py-3 text-center">{item.quantity}</td>
                    <td className="px-4 py-3 text-center text-slate-400">{item.unit}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(item.unitPrice)}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(item.totalPrice)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold text-base text-sky-300">
                  <td colSpan={5} className="text-right px-4 py-4">Total Geral Estimado:</td>
                  <td className="text-right px-4 py-4">{formatCurrency(data.totalProjectPrice)}</td>
                </tr>
              </tfoot>
            </table>
          </main>

          <footer className="p-4 border-t border-slate-700 flex justify-between items-center print:hidden">
            <p className="text-xs text-slate-500">Valores e quantidades são estimativas.</p>
            <div>
              <button onClick={() => window.print()} className="bg-slate-600 hover:bg-slate-500 text-white font-bold py-2 px-4 rounded-lg mr-2">
                Imprimir
              </button>
              <button onClick={onClose} className="bg-sky-600 hover:bg-sky-500 text-white font-bold py-2 px-4 rounded-lg">
                Fechar
              </button>
            </div>
          </footer>
        </div>
      </div>
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .fixed.inset-0.z-50 > div, .fixed.inset-0.z-50 > div * {
            visibility: visible;
          }
          .fixed.inset-0.z-50 {
            position: absolute;
            left: 0;
            top: 0;
          }
        }
      `}</style>
    </>
  );
};

export default ReportModal;
