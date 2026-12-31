import { useState } from 'react';
import { CalculatorView } from './components/CalculatorView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ConcentrationUnit, TreatmentMode } from './lib/types';

export default function App() {
  const [mode, setMode] = useState<TreatmentMode>('ph');
  const [volumeM3, setVolumeM3] = useState<number>(50);
  const [naoclPercent, setNaoclPercent] = useState<number>(14);
  const [naoclUnit, setNaoclUnit] = useState<ConcentrationUnit>('wpw');
  const [acidPercent, setAcidPercent] = useState<number>(38);
  const [alkalinityPpm, setAlkalinityPpm] = useState<number>(100);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fa] text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./pwa-192x192.png"
              alt="AquaDosis"
              className="w-7 h-7 rounded-md shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              AquaDosis
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap shrink-0">
              Cloro y pH para piscinas
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10">
        <div className="space-y-6">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
              Calculadora de dosificación
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              Elige cloro o pH menos, indica el porcentaje del producto y los metros cúbicos del vaso para obtener la dosis exacta al momento.
            </p>
          </div>

          <CalculatorView
            mode={mode}
            onModeChange={setMode}
            volumeM3={volumeM3}
            onVolumeChange={setVolumeM3}
            naoclPercent={naoclPercent}
            onNaoclPercentChange={setNaoclPercent}
            naoclUnit={naoclUnit}
            onNaoclUnitChange={setNaoclUnit}
            acidPercent={acidPercent}
            onAcidPercentChange={setAcidPercent}
            alkalinityPpm={alkalinityPpm}
            onAlkalinityPpmChange={setAlkalinityPpm}
          />
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>AquaDosis · Cálculo según equilibrio carbónico y densidad comercial.</span>
          <span>Mide siempre el agua antes de volver a dosificar.</span>
        </div>
      </footer>
    </div>
  );
}
