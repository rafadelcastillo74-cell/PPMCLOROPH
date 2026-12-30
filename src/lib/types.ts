export type TreatmentMode = 'cloro' | 'ph';

export type ConcentrationUnit = 'wpw' | 'wpv';

export type PoolShape = 'rectangular' | 'circular' | 'oval';

export interface DoseStep {
  stepNumber: number;
  fromValue: number;
  toValue: number;
  liters: number;
  milliliters: number;
  waitHours: number;
}

export interface ChlorineResult {
  mode: 'cloro';
  deltaPpm: number;
  activeChlorineGrams: number;
  densityKgL: number;
  activeGramsPerLiter: number;
  litersNeeded: number;
  millilitersNeeded: number;
  litersPer10M3: number;
  steps: DoseStep[];
  warnings: string[];
  notes: string[];
}

export interface PhResult {
  mode: 'ph';
  deltaPh: number;
  pureAcidGrams: number;
  densityKgL: number;
  pureAcidGramsPerLiter: number;
  litersNeeded: number;
  millilitersNeeded: number;
  litersPer100M3Per02: number;
  resultingAlkalinityPpm: number;
  steps: DoseStep[];
  warnings: string[];
  notes: string[];
}
