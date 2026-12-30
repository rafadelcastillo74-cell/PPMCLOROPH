import { formatEs } from '../lib/chemistry';
import { DoseStep, TreatmentMode } from '../lib/types';

interface RangeGaugeProps {
  mode: TreatmentMode;
  currentValue: number;
  targetValue: number;
  steps: DoseStep[];
}

export function RangeGauge({
  mode,
  currentValue,
  targetValue,
  steps,
}: RangeGaugeProps) {
  const isPh = mode === 'ph';

  const min = isPh ? 6.4 : 0;
  const max = isPh ? 8.6 : Math.max(6, Math.ceil(Math.max(currentValue, targetValue) + 1));
  const optimalMin = isPh ? 7.2 : 1.0;
  const optimalMax = isPh ? 7.6 : 2.0;

  const toPct = (val: number) => {
    const clamped = Math.max(min, Math.min(max, val));
    return ((clamped - min) / (max - min)) * 100;
  };

  const currentPct = toPct(currentValue);
  const targetPct = toPct(targetValue);
  const optStart = toPct(optimalMin);
  const optWidth = toPct(optimalMax) - optStart;

  const hasDelta = isPh ? currentValue > targetValue : targetValue > currentValue;
  const rangeStart = Math.min(currentPct, targetPct);
  const rangeWidth = Math.abs(targetPct - currentPct);

  const ticks = isPh
    ? [6.4, 6.8, 7.2, 7.6, 8.0, 8.4]
    : Array.from({ length: 5 }, (_, i) => Number(((max / 4) * i).toFixed(1)));

  const decimals = isPh ? 2 : 1;

  return (
    <div className="w-full pt-2 pb-1">
      <div className="flex items-center justify-between text-xs text-slate-600 mb-3">
        <span>
          {isPh ? 'Escala de pH' : 'Cloro libre (ppm)'}
        </span>
        <span className="font-mono tabular-nums text-slate-700">
          Rango óptimo: {formatEs(optimalMin, isPh ? 1 : 1)}–{formatEs(optimalMax, isPh ? 1 : 1)}
          {isPh ? '' : ' ppm'}
        </span>
      </div>

      {/* Track */}
      <div className="relative h-12 select-none">
        {/* Base scale bar */}
        <div className="absolute left-0 right-0 top-5 h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
          {/* Optimal band */}
          <div
            className="absolute top-0 bottom-0 bg-emerald-200/90"
            style={{ left: `${optStart}%`, width: `${optWidth}%` }}
          />
          {/* Active change segment */}
          {hasDelta && (
            <div
              className={`absolute top-0 bottom-0 ${
                isPh ? 'bg-amber-500/85' : 'bg-[#026aa2]/90'
              }`}
              style={{ left: `${rangeStart}%`, width: `${Math.max(rangeWidth, 0.8)}%` }}
            />
          )}
        </div>

        {/* Intermediate split ticks */}
        {steps.length > 1 &&
          steps.slice(0, -1).map((step) => {
            const p = toPct(step.toValue);
            return (
              <div
                key={step.stepNumber}
                className="absolute top-3.5 w-0.5 h-5 bg-slate-900/50"
                style={{ left: `${p}%`, transform: 'translateX(-50%)' }}
                title={`Fin tanda ${step.stepNumber}: ${formatEs(step.toValue, decimals)}`}
              />
            );
          })}

        {/* Current value marker */}
        <div
          className="absolute top-2.5 flex flex-col items-center pointer-events-none transition-all duration-150"
          style={{ left: `${currentPct}%`, transform: 'translateX(-50%)' }}
        >
          <span className="w-4 h-7 rounded-sm bg-white border-2 border-slate-500 shadow-sm" />
        </div>

        {/* Target value marker */}
        {hasDelta && (
          <div
            className="absolute top-2.5 flex flex-col items-center pointer-events-none transition-all duration-150"
            style={{ left: `${targetPct}%`, transform: 'translateX(-50%)' }}
          >
            <span
              className={`w-4 h-7 rounded-sm border-2 border-white shadow-sm ${
                isPh ? 'bg-amber-600' : 'bg-[#026aa2]'
              }`}
            />
          </div>
        )}

        {/* Scale ticks */}
        <div className="absolute left-0 right-0 top-10 flex justify-between text-[11px] font-mono tabular-nums text-slate-500">
          {ticks.map((t) => (
            <span key={t}>{formatEs(t, 1)}</span>
          ))}
        </div>
      </div>

      {/* Unboxed legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs border-2 border-slate-500 bg-white inline-block" />
          Actual: <strong className="font-mono tabular-nums text-slate-900">{formatEs(currentValue, decimals)}</strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-2.5 h-2.5 rounded-xs inline-block ${
              isPh ? 'bg-amber-600' : 'bg-[#026aa2]'
            }`}
          />
          Objetivo: <strong className="font-mono tabular-nums text-slate-900">{formatEs(targetValue, decimals)}</strong>
        </span>
        {steps.length > 1 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{steps.length} tandas recomendadas</span>
          </>
        )}
      </div>
    </div>
  );
}
