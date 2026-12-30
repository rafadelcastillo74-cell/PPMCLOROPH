import { useState } from 'react';
import { X } from 'lucide-react';
import { calculatePoolVolume, formatEs } from '../lib/chemistry';
import { PoolShape } from '../lib/types';

interface VolumeHelperModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (volumeM3: number, shape: PoolShape, lengthM: number, widthM: number, depthAvgM: number) => void;
}

export function VolumeHelperModal({
  open,
  onClose,
  onApply,
}: VolumeHelperModalProps) {
  const [shape, setShape] = useState<PoolShape>('rectangular');
  const [lengthM, setLengthM] = useState<string>('8');
  const [widthM, setWidthM] = useState<string>('4');
  const [depthMin, setDepthMin] = useState<string>('1.1');
  const [depthMax, setDepthMax] = useState<string>('1.7');

  if (!open) return null;

  const parseNum = (s: string) => {
    const n = parseFloat(s.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const l = parseNum(lengthM);
  const w = parseNum(widthM);
  const dMin = parseNum(depthMin);
  const dMax = parseNum(depthMax);
  const dAvg = dMax > 0 ? (dMin + dMax) / 2 : dMin;

  const computed = calculatePoolVolume({
    shape,
    lengthM: l,
    widthM: shape === 'circular' ? l : w,
    depthAvgM: dAvg,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (computed <= 0) return;
    onApply(computed, shape, l, shape === 'circular' ? l : w, Number(dAvg.toFixed(2)));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="volume-helper-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="volume-helper-title" className="text-lg font-semibold text-slate-900">
            Calcular metros cúbicos
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <span className="block text-xs font-medium text-slate-600 mb-2">
              Forma de la piscina
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {([
                ['rectangular', 'Rectangular'],
                ['circular', 'Circular'],
                ['oval', 'Ovalada'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setShape(key)}
                  className={`min-h-[40px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    shape === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                {shape === 'circular' ? 'Diámetro (m)' : 'Largo (m)'}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={lengthM}
                onChange={(e) => setLengthM(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
              />
            </label>

            {shape !== 'circular' && (
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  Ancho (m)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={widthM}
                  onChange={(e) => setWidthM(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Prof. mínima (m)
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={depthMin}
                onChange={(e) => setDepthMin(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Prof. máxima (m)
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={depthMax}
                onChange={(e) => setDepthMax(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
            <div className="text-xs text-slate-600">
              Profundidad media: <span className="font-mono tabular-nums text-slate-900">{formatEs(dAvg, 2)} m</span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                {formatEs(computed, 1)}
              </span>
              <span className="text-xs font-mono text-slate-500 ml-1">m³</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={computed <= 0}
              className="flex-1 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#026aa2] rounded-lg hover:bg-[#035687] disabled:opacity-50 transition-colors cursor-pointer"
            >
              Aplicar volumen
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
