import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Droplets,
  FlaskConical,
  Minus,
  Plus,
  Ruler,
} from 'lucide-react';
import {
  calculateChlorineDose,
  calculatePhDose,
  formatEs,
  formatSmartDose,
} from '../lib/chemistry';
import { ConcentrationUnit, TreatmentMode } from '../lib/types';
import { RangeGauge } from './RangeGauge';
import { VolumeHelperModal } from './VolumeHelperModal';

const POOL_PRESETS: Array<{ id: string; name: string; volumeM3: number }> = [
  { id: 'principal', name: 'Piscina principal', volumeM3: 1000 },
  { id: 'infantil', name: 'Piscina infantil', volumeM3: 12 },
  { id: 'interior', name: 'Piscina climatizada interior', volumeM3: 50 },
  { id: 'exterior', name: 'Piscina climatizada exterior', volumeM3: 100 },
  { id: 'habitaciones', name: 'Piscinas habitaciones', volumeM3: 8 },
];

interface CalculatorViewProps {
  mode: TreatmentMode;
  onModeChange: (mode: TreatmentMode) => void;
  volumeM3: number;
  onVolumeChange: (v: number) => void;
  naoclPercent: number;
  onNaoclPercentChange: (v: number) => void;
  naoclUnit: ConcentrationUnit;
  onNaoclUnitChange: (u: ConcentrationUnit) => void;
  acidPercent: number;
  onAcidPercentChange: (v: number) => void;
  alkalinityPpm: number;
  onAlkalinityPpmChange: (v: number) => void;
}

export function CalculatorView({
  mode,
  onModeChange,
  volumeM3,
  onVolumeChange,
  naoclPercent,
  onNaoclPercentChange,
  naoclUnit,
  onNaoclUnitChange,
  acidPercent,
  onAcidPercentChange,
  alkalinityPpm,
  onAlkalinityPpmChange,
}: CalculatorViewProps) {
  // Chlorine inputs
  const [currentPpm, setCurrentPpm] = useState<number>(0.5);
  const [targetPpm, setTargetPpm] = useState<number>(2.0);

  // pH inputs (defaults match user's example: 7.8 -> 7.2)
  const [currentPh, setCurrentPh] = useState<number>(7.8);
  const [targetPh, setTargetPh] = useState<number>(7.2);

  // Secondary UI states
  const [showVolumeHelper, setShowVolumeHelper] = useState(false);
  const [showAdvancedAlk, setShowAdvancedAlk] = useState(false);
  const [copied, setCopied] = useState(false);

  const chlorineResult = useMemo(
    () =>
      calculateChlorineDose({
        volumeM3,
        currentPpm,
        targetPpm,
        concentrationPercent: naoclPercent,
        concentrationUnit: naoclUnit,
      }),
    [volumeM3, currentPpm, targetPpm, naoclPercent, naoclUnit]
  );

  const phResult = useMemo(
    () =>
      calculatePhDose({
        volumeM3,
        currentPh,
        targetPh,
        acidPercent,
        alkalinityPpm,
      }),
    [volumeM3, currentPh, targetPh, acidPercent, alkalinityPpm]
  );

  const activeResult = mode === 'cloro' ? chlorineResult : phResult;
  const heroDose = formatSmartDose(activeResult.litersNeeded);
  const deltaPhValue = Math.max(0, Number((currentPh - targetPh).toFixed(2)));
  const deltaPpmValue = Math.max(0, Number((targetPpm - currentPpm).toFixed(1)));
  const activePool = POOL_PRESETS.find((p) => Math.abs(volumeM3 - p.volumeM3) < 0.01) ?? null;
  const volumeStep = volumeM3 >= 200 ? 50 : volumeM3 < 20 ? 1 : 5;
  const formattedVolume = volumeM3.toLocaleString('es-ES', {
    minimumFractionDigits: volumeM3 % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });

  const parseDecimal = (raw: string, fallback: number, min = 0, max = 99999) => {
    const cleaned = raw.replace(',', '.').trim();
    if (cleaned === '') return fallback;
    const n = parseFloat(cleaned);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  const handleCopySummary = async () => {
    const poolHeader = activePool
      ? `${activePool.name} (${formattedVolume} m³)`
      : `Piscina de ${formattedVolume} m³`;
    const lines: string[] = [`AquaDosis — ${poolHeader}`];

    if (mode === 'cloro') {
      lines.push(
        `Tratamiento: Hipoclorito sódico (${formatEs(naoclPercent, 1)}% ${naoclUnit === 'wpv' ? 'p/v' : 'p/p'} · ${Math.round(chlorineResult.activeGramsPerLiter)} g/L cloro activo)`
      );
      lines.push(
        `Cloro: ${formatEs(currentPpm, 1)} → ${formatEs(targetPpm, 1)} ppm (+${formatEs(chlorineResult.deltaPpm, 1)} ppm)`
      );
      lines.push(
        `Dosis total: ${heroDose.primaryValue} ${heroDose.primaryUnit} (${heroDose.secondaryText})`
      );
    } else {
      lines.push(
        `Tratamiento: pH menos — Ácido sulfúrico (${formatEs(acidPercent, 1)}% p/p)`
      );
      lines.push(
        `pH: ${formatEs(currentPh, 2)} → ${formatEs(targetPh, 2)} (−${formatEs(phResult.deltaPh, 2)} puntos)`
      );
      lines.push(
        `Dosis total: ${heroDose.primaryValue} ${heroDose.primaryUnit} (${heroDose.secondaryText})`
      );
      lines.push(
        `Alcalinidad est. final: ${Math.round(phResult.resultingAlkalinityPpm)} ppm (inicial ${Math.round(alkalinityPpm)} ppm)`
      );
    }

    if (activeResult.steps.length > 1) {
      lines.push('');
      lines.push(`Plan en ${activeResult.steps.length} tandas:`);
      activeResult.steps.forEach((s) => {
        const sd = formatSmartDose(s.liters);
        lines.push(
          `  ${s.stepNumber}. ${sd.primaryValue} ${sd.primaryUnit} (${formatEs(s.fromValue, mode === 'ph' ? 2 : 1)} → ${formatEs(s.toValue, mode === 'ph' ? 2 : 1)})${s.waitHours > 0 ? ` — esperar ${s.waitHours} h filtrando` : ''}`
        );
      });
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const hasValidDose = activeResult.litersNeeded > 0 && volumeM3 > 0;

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN — Parameter Console */}
        <section
          aria-label="Parámetros de cálculo"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
        >
          {/* Treatment selector */}
          <div>
            <span className="block text-xs font-medium text-slate-600 mb-2">
              ¿Qué vas a ajustar?
            </span>
            <div
              role="tablist"
              aria-label="Tipo de producto"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'cloro'}
                onClick={() => onModeChange('cloro')}
                className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'cloro'
                    ? 'bg-white text-[#026aa2] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Droplets className="w-4 h-4 shrink-0" />
                Cloro líquido
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'ph'}
                onClick={() => onModeChange('ph')}
                className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'ph'
                    ? 'bg-white text-amber-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FlaskConical className="w-4 h-4 shrink-0" />
                pH menos
              </button>
            </div>
          </div>

          {/* Pool Volume */}
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="volume-m3"
                className="text-xs font-medium text-slate-700"
              >
                Piscina y metros cúbicos
              </label>
              <button
                type="button"
                onClick={() => setShowVolumeHelper(true)}
                className="text-xs font-medium text-[#026aa2] hover:text-[#035687] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" />
                Calcular por medidas
              </button>
            </div>

            <div className="space-y-1.5" role="group" aria-label="Piscinas rápidas">
              {POOL_PRESETS.map((preset) => {
                const isActive = activePool?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onVolumeChange(preset.volumeM3)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-medium truncate">
                      {preset.name}
                    </span>
                    <span
                      className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap shrink-0 ${
                        isActive ? 'text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      {preset.volumeM3.toLocaleString('es-ES')} m³
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onVolumeChange(Math.max(1, Number((volumeM3 - volumeStep).toFixed(1))))
                }
                className="min-h-[44px] min-w-[44px] px-2 flex items-center justify-center gap-0.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer shrink-0 font-mono text-xs"
                aria-label={`Restar ${volumeStep} m³`}
              >
                <Minus className="w-3.5 h-3.5" />
                {volumeStep}
              </button>
              <div className="relative flex-1">
                <input
                  id="volume-m3"
                  type="number"
                  step="any"
                  min="0"
                  inputMode="decimal"
                  value={volumeM3}
                  onChange={(e) =>
                    onVolumeChange(parseDecimal(e.target.value, 0, 0, 10000))
                  }
                  aria-label="Metros cúbicos manuales"
                  className="no-spinner w-full min-h-[44px] pl-3.5 pr-12 rounded-lg border border-slate-300 bg-white font-mono text-base font-medium tabular-nums text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-500 pointer-events-none">
                  m³
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onVolumeChange(Math.min(10000, Number((volumeM3 + volumeStep).toFixed(1))))
                }
                className="min-h-[44px] min-w-[44px] px-2 flex items-center justify-center gap-0.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer shrink-0 font-mono text-xs"
                aria-label={`Sumar ${volumeStep} m³`}
              >
                <Plus className="w-3.5 h-3.5" />
                {volumeStep}
              </button>
            </div>
          </div>

          {/* Product Concentration */}
          {mode === 'cloro' ? (
            <div className="pt-5 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="naocl-percent"
                  className="text-xs font-medium text-slate-700"
                >
                  Concentración de hipoclorito sódico
                </label>
                <span className="font-mono text-xs tabular-nums text-slate-600">
                  {Math.round(chlorineResult.activeGramsPerLiter)} g/L activos
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="relative col-span-7">
                  <input
                    id="naocl-percent"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="25"
                    inputMode="decimal"
                    value={naoclPercent}
                    onChange={(e) =>
                      onNaoclPercentChange(parseDecimal(e.target.value, 14, 0.5, 25))
                    }
                    className="no-spinner w-full min-h-[44px] pl-3.5 pr-9 rounded-lg border border-slate-300 bg-white font-mono text-base font-medium tabular-nums text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-500 pointer-events-none">
                    %
                  </span>
                </div>

                <div className="col-span-5 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg min-h-[44px]">
                  <button
                    type="button"
                    onClick={() => onNaoclUnitChange('wpw')}
                    title="Porcentaje en peso sobre peso (etiqueta más habitual)"
                    className={`text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      naoclUnit === 'wpw'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    % p/p
                  </button>
                  <button
                    type="button"
                    onClick={() => onNaoclUnitChange('wpv')}
                    title="Porcentaje en peso sobre volumen (g cada 100 mL)"
                    className={`text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      naoclUnit === 'wpv'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    % p/v
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { val: 5, label: '5% (lejía)' },
                  { val: 10, label: '10%' },
                  { val: 12.5, label: '12,5%' },
                  { val: 14, label: '14%' },
                  { val: 15, label: '15%' },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => onNaoclPercentChange(preset.val)}
                    className={`min-h-[34px] px-2.5 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      Math.abs(naoclPercent - preset.val) < 0.05
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                ¿No sabes el porcentaje? Mira la etiqueta del bidón: si pone «150 g/L de cloro activo» equivale a ~12,5% p/p o 15% p/v.
              </p>
            </div>
          ) : (
            <div className="pt-5 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="acid-percent"
                  className="text-xs font-medium text-slate-700"
                >
                  Concentración de ácido sulfúrico (H₂SO₄)
                </label>
                <span className="font-mono text-xs tabular-nums text-slate-600">
                  {formatEs(phResult.pureAcidGramsPerLiter, 0)} g/L puros
                </span>
              </div>

              <div className="relative">
                <input
                  id="acid-percent"
                  type="number"
                  step="0.5"
                  min="1"
                  max="98"
                  inputMode="decimal"
                  value={acidPercent}
                  onChange={(e) =>
                    onAcidPercentChange(parseDecimal(e.target.value, 15, 1, 98))
                  }
                  className="no-spinner w-full min-h-[44px] pl-3.5 pr-9 rounded-lg border border-slate-300 bg-white font-mono text-base font-medium tabular-nums text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-500 pointer-events-none">
                  %
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { val: 15, label: '15% (UE)' },
                  { val: 35, label: '35%' },
                  { val: 38, label: '38%' },
                  { val: 40, label: '40%' },
                  { val: 50, label: '50%' },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => onAcidPercentChange(preset.val)}
                    className={`min-h-[34px] px-2.5 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      Math.abs(acidPercent - preset.val) < 0.05
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                En España/UE el pH menos líquido comercial habitual es 14,9–15%. El formato profesional suele ser 35–40%.
              </p>
            </div>
          )}

          {/* Current vs Target Readings */}
          {mode === 'cloro' ? (
            <div className="pt-5 border-t border-slate-100 space-y-5">
              {/* Current PPM */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="current-ppm" className="text-xs font-medium text-slate-700">
                    Cloro actual (ppm)
                  </label>
                  <div className="relative w-24">
                    <input
                      id="current-ppm"
                      type="number"
                      step="0.1"
                      min="0"
                      max="15"
                      inputMode="decimal"
                      value={currentPpm}
                      onChange={(e) =>
                        setCurrentPpm(parseDecimal(e.target.value, 0, 0, 15))
                      }
                      className="no-spinner w-full min-h-[38px] pl-2.5 pr-9 rounded-md border border-slate-300 bg-white font-mono text-sm font-medium tabular-nums text-right text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">
                      ppm
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  className="precision-slider"
                  min="0"
                  max="6"
                  step="0.1"
                  value={Math.min(6, currentPpm)}
                  onChange={(e) => setCurrentPpm(parseFloat(e.target.value))}
                  aria-label="Selector de cloro actual"
                />
              </div>

              {/* Target PPM */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="target-ppm" className="text-xs font-medium text-slate-700">
                    PPM deseado
                  </label>
                  <div className="relative w-24">
                    <input
                      id="target-ppm"
                      type="number"
                      step="0.1"
                      min="0"
                      max="20"
                      inputMode="decimal"
                      value={targetPpm}
                      onChange={(e) =>
                        setTargetPpm(parseDecimal(e.target.value, 2, 0, 20))
                      }
                      className="no-spinner w-full min-h-[38px] pl-2.5 pr-9 rounded-md border border-slate-300 bg-white font-mono text-sm font-medium tabular-nums text-right text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">
                      ppm
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  className="precision-slider"
                  min="0.5"
                  max="10"
                  step="0.1"
                  value={Math.min(10, targetPpm)}
                  onChange={(e) => setTargetPpm(parseFloat(e.target.value))}
                  aria-label="Selector de cloro deseado"
                />
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-500 mr-1">Subir:</span>
                  {[0.5, 1, 2, 3, 5].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => setTargetPpm(Number((currentPpm + inc).toFixed(1)))}
                      className={`min-h-[32px] px-2 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        Math.abs(deltaPpmValue - inc) < 0.05
                          ? 'bg-[#026aa2] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      +{formatEs(inc, inc % 1 === 0 ? 0 : 1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-5 border-t border-slate-100 space-y-5">
              {/* Current pH */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="current-ph" className="text-xs font-medium text-slate-700">
                    pH actual
                  </label>
                  <input
                    id="current-ph"
                    type="number"
                    step="0.05"
                    min="5"
                    max="9.5"
                    inputMode="decimal"
                    value={currentPh}
                    onChange={(e) =>
                      setCurrentPh(parseDecimal(e.target.value, 7.8, 5, 9.5))
                    }
                    className="no-spinner w-24 min-h-[38px] px-2.5 rounded-md border border-slate-300 bg-white font-mono text-sm font-medium tabular-nums text-right text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                  />
                </div>
                <input
                  type="range"
                  className="precision-slider"
                  min="6.8"
                  max="8.6"
                  step="0.05"
                  value={Math.max(6.8, Math.min(8.6, currentPh))}
                  onChange={(e) => setCurrentPh(parseFloat(e.target.value))}
                  aria-label="Selector de pH actual"
                />
              </div>

              {/* Target pH */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="target-ph" className="text-xs font-medium text-slate-700">
                    pH objetivo
                  </label>
                  <input
                    id="target-ph"
                    type="number"
                    step="0.05"
                    min="6.5"
                    max="8.5"
                    inputMode="decimal"
                    value={targetPh}
                    onChange={(e) =>
                      setTargetPh(parseDecimal(e.target.value, 7.2, 6.5, 8.5))
                    }
                    className="no-spinner w-24 min-h-[38px] px-2.5 rounded-md border border-slate-300 bg-white font-mono text-sm font-medium tabular-nums text-right text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                  />
                </div>
                <input
                  type="range"
                  className="precision-slider"
                  min="6.8"
                  max="8.0"
                  step="0.05"
                  value={Math.max(6.8, Math.min(8.0, targetPh))}
                  onChange={(e) => setTargetPh(parseFloat(e.target.value))}
                  aria-label="Selector de pH objetivo"
                />
              </div>

              {/* Direct delta pH control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="delta-ph" className="text-xs font-medium text-slate-700">
                    Puntos que quieres bajar (ΔpH)
                  </label>
                  <input
                    id="delta-ph"
                    type="number"
                    step="0.1"
                    min="0"
                    max="2"
                    inputMode="decimal"
                    value={deltaPhValue}
                    onChange={(e) => {
                      const d = parseDecimal(e.target.value, 0, 0, 2);
                      setTargetPh(Number(Math.max(6.5, currentPh - d).toFixed(2)));
                    }}
                    className="no-spinner w-24 min-h-[38px] px-2.5 rounded-md border border-slate-300 bg-white font-mono text-sm font-medium tabular-nums text-right text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[0.2, 0.4, 0.6, 0.8].map((drop) => (
                    <button
                      key={drop}
                      type="button"
                      onClick={() =>
                        setTargetPh(Number(Math.max(6.5, currentPh - drop).toFixed(2)))
                      }
                      className={`min-h-[34px] px-2.5 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        Math.abs(deltaPhValue - drop) < 0.02
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      −{formatEs(drop, 1)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional alkalinity adjuster */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAdvancedAlk((prev) => !prev)}
                  className="w-full min-h-[36px] flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <span>
                    Alcalinidad total del agua:{' '}
                    <span className="font-mono tabular-nums text-slate-900">
                      {Math.round(alkalinityPpm)} ppm
                    </span>
                  </span>
                  {showAdvancedAlk ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showAdvancedAlk && (
                  <div className="pt-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500">
                        Si no la has medido, deja 100 ppm (media habitual).
                      </span>
                      <div className="relative w-24 shrink-0">
                        <input
                          type="number"
                          step="10"
                          min="20"
                          max="250"
                          inputMode="numeric"
                          value={alkalinityPpm}
                          onChange={(e) =>
                            onAlkalinityPpmChange(
                              parseDecimal(e.target.value, 100, 20, 250)
                            )
                          }
                          aria-label="Alcalinidad total en ppm"
                          className="no-spinner w-full min-h-[38px] pl-2.5 pr-9 rounded-md border border-slate-300 bg-white font-mono text-sm font-medium tabular-nums text-right text-slate-900 focus:outline-none focus:border-[#026aa2] focus:ring-2 focus:ring-[#026aa2]/20"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">
                          ppm
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      className="precision-slider"
                      min="40"
                      max="200"
                      step="5"
                      value={Math.max(40, Math.min(200, alkalinityPpm))}
                      onChange={(e) => onAlkalinityPpmChange(parseFloat(e.target.value))}
                      aria-label="Selector de alcalinidad total"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN — Precision Output & Action Plan */}
        <section
          aria-label="Resultado del cálculo"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-8 space-y-7"
        >
          {/* Hero Dose Readout */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-6 border-b border-slate-200">
            <div className="space-y-1.5">
              <div className="text-xs text-slate-600">
                {activePool && (
                  <>
                    <span className="font-medium text-slate-900">{activePool.name}</span>
                    <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
                  </>
                )}
                {mode === 'cloro'
                  ? `Hipoclorito sódico al ${formatEs(naoclPercent, 1)}% ${naoclUnit === 'wpv' ? 'p/v' : 'p/p'}`
                  : `Ácido sulfúrico al ${formatEs(acidPercent, 1)}% p/p`}
                <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
                <span className="font-mono tabular-nums">{formattedVolume} m³</span>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-5xl sm:text-6xl font-mono font-semibold tracking-tight tabular-nums text-slate-900">
                  {heroDose.primaryValue}
                </span>
                <span className="text-2xl font-mono font-medium text-slate-500">
                  {heroDose.primaryUnit}
                </span>
              </div>
              <div className="text-sm font-mono tabular-nums text-slate-600">
                {hasValidDose
                  ? `Equivale a ${heroDose.secondaryText}`
                  : 'No es necesario añadir producto con estos valores'}
              </div>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                disabled={!hasValidDose}
                onClick={handleCopySummary}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#026aa2] rounded-lg hover:bg-[#035687] disabled:opacity-40 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    Resumen copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copiar resumen
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Range Gauge */}
          <RangeGauge
            mode={mode}
            currentValue={mode === 'cloro' ? currentPpm : currentPh}
            targetValue={mode === 'cloro' ? targetPpm : targetPh}
            steps={activeResult.steps}
          />

          {/* 3-Column Summary Metrics */}
          <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200">
            {mode === 'cloro' ? (
              <>
                <div>
                  <div className="text-xs text-slate-500">Subida cloro</div>
                  <div className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    +{formatEs(chlorineResult.deltaPpm, 1)}
                    <span className="text-xs font-normal text-slate-500 ml-1">ppm</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Cloro activo</div>
                  <div className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {formatEs(chlorineResult.activeChlorineGrams, 0)}
                    <span className="text-xs font-normal text-slate-500 ml-1">g</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Cada 10 m³</div>
                  <div className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {formatEs(chlorineResult.litersPer10M3 * 1000, 0)}
                    <span className="text-xs font-normal text-slate-500 ml-1">mL</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-xs text-slate-500">Bajada pH</div>
                  <div className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    −{formatEs(phResult.deltaPh, 2)}
                    <span className="text-xs font-normal text-slate-500 ml-1">pts</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Ácido puro</div>
                  <div className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {formatEs(phResult.pureAcidGrams, 0)}
                    <span className="text-xs font-normal text-slate-500 ml-1">g</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Alc. est. final</div>
                  <div className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {Math.round(phResult.resultingAlkalinityPpm)}
                    <span className="text-xs font-normal text-slate-500 ml-1">ppm</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Step-by-step Addition Plan */}
          {activeResult.steps.length > 0 && (
            <div className="pt-6 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  {activeResult.steps.length > 1
                    ? `Plan recomendado en ${activeResult.steps.length} tandas`
                    : 'Aplicación recomendada'}
                </h2>
                {mode === 'ph' && phResult.litersPer100M3Per02 > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    ~{formatEs(phResult.litersPer100M3Per02, 2)} L / 100 m³ por 0,2 pH
                  </span>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {activeResult.steps.map((step) => {
                  const sd = formatSmartDose(step.liters);
                  return (
                    <div
                      key={step.stepNumber}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums w-6">
                          0{step.stepNumber}.
                        </span>
                        <div>
                          <div className="text-sm text-slate-900">
                            De{' '}
                            <span className="font-mono font-medium tabular-nums">
                              {formatEs(step.fromValue, mode === 'ph' ? 2 : 1)}
                            </span>{' '}
                            a{' '}
                            <span className="font-mono font-medium tabular-nums">
                              {formatEs(step.toValue, mode === 'ph' ? 2 : 1)}
                            </span>
                            {mode === 'cloro' ? ' ppm' : ' pH'}
                          </div>
                          {step.waitHours > 0 && (
                            <div className="text-xs text-slate-500">
                              Espera {step.waitHours} h con filtración y vuelve a medir antes de la siguiente tanda.
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="font-mono font-semibold tabular-nums text-base text-slate-900 pl-9 sm:pl-0 whitespace-nowrap">
                        {sd.primaryValue} {sd.primaryUnit}
                        <span className="text-xs font-normal text-slate-500 ml-2">
                          ({sd.secondaryText})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Warnings & Safety Notes */}
          {(activeResult.warnings.length > 0 || activeResult.notes.length > 0) && (
            <div className="pt-6 border-t border-slate-200 space-y-3">
              {activeResult.warnings.map((warning, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs leading-relaxed text-amber-950"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{warning}</span>
                </div>
              ))}

              <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
                {activeResult.notes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-slate-400 select-none">•</span>
                    <span>{note}</span>
                  </li>
                ))}
                <li className="flex items-start gap-2 font-medium text-slate-700">
                  <span className="text-slate-400 select-none">•</span>
                  <span>
                    Nunca mezcles hipoclorito sódico y ácido sulfúrico en el mismo cubo o recipiente: genera gas cloro tóxico.
                  </span>
                </li>
              </ul>
            </div>
          )}
        </section>
      </div>

      <VolumeHelperModal
        open={showVolumeHelper}
        onClose={() => setShowVolumeHelper(false)}
        onApply={(vol) => onVolumeChange(vol)}
      />
    </>
  );
}
