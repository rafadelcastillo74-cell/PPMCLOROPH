import {
  ChlorineResult,
  ConcentrationUnit,
  DoseStep,
  PhResult,
  PoolShape,
} from './types';

// Reference density points (g/mL at 20 °C)
const NAOCL_DENSITY_TABLE: Array<[number, number]> = [
  [0, 1.0],
  [5, 1.07],
  [10, 1.145],
  [12.5, 1.185],
  [15, 1.225],
  [20, 1.295],
  [25, 1.36],
];

const H2SO4_DENSITY_TABLE: Array<[number, number]> = [
  [0, 0.998],
  [5, 1.032],
  [10, 1.066],
  [15, 1.102],
  [20, 1.139],
  [30, 1.219],
  [35, 1.26],
  [38, 1.286],
  [40, 1.303],
  [50, 1.395],
  [60, 1.498],
  [70, 1.611],
  [80, 1.727],
  [90, 1.814],
  [96, 1.836],
  [98, 1.836],
];

function interpolate(value: number, table: Array<[number, number]>): number {
  if (value <= table[0][0]) return table[0][1];
  for (let i = 0; i < table.length - 1; i++) {
    const [x0, y0] = table[i];
    const [x1, y1] = table[i + 1];
    if (value >= x0 && value <= x1) {
      const t = (value - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return table[table.length - 1][1];
}

export function getNaoclDensity(percentWpw: number): number {
  return interpolate(percentWpw, NAOCL_DENSITY_TABLE);
}

export function getH2SO4Density(percentWpw: number): number {
  return interpolate(percentWpw, H2SO4_DENSITY_TABLE);
}

export function getActiveChlorineGramsPerLiter(
  concentrationPercent: number,
  unit: ConcentrationUnit
): { gramsPerLiter: number; densityKgL: number } {
  const safePercent = Math.max(0.1, Math.min(30, concentrationPercent));
  const densityKgL = getNaoclDensity(safePercent);
  const gramsPerLiter =
    unit === 'wpw' ? (safePercent / 100) * densityKgL * 1000 : safePercent * 10;
  return { gramsPerLiter, densityKgL };
}

export function calculateChlorineDose(params: {
  volumeM3: number;
  currentPpm: number;
  targetPpm: number;
  concentrationPercent: number;
  concentrationUnit: ConcentrationUnit;
}): ChlorineResult {
  const volumeM3 = Math.max(0, params.volumeM3);
  const currentPpm = Math.max(0, params.currentPpm);
  const targetPpm = Math.max(0, params.targetPpm);
  const deltaPpm = Math.max(0, Number((targetPpm - currentPpm).toFixed(2)));
  const { gramsPerLiter, densityKgL } = getActiveChlorineGramsPerLiter(
    params.concentrationPercent,
    params.concentrationUnit
  );

  // 1 ppm = 1 mg/L = 1 g/m³
  const activeChlorineGrams = volumeM3 * deltaPpm;
  const litersNeeded =
    gramsPerLiter > 0 ? activeChlorineGrams / gramsPerLiter : 0;
  const millilitersNeeded = litersNeeded * 1000;
  const litersPer10M3 = volumeM3 > 0 ? (litersNeeded / volumeM3) * 10 : 0;

  const warnings: string[] = [];
  const notes: string[] = [];
  const steps: DoseStep[] = [];

  if (deltaPpm > 0 && volumeM3 > 0) {
    if (deltaPpm > 5) {
      const numSteps = 2;
      const stepDelta = deltaPpm / numSteps;
      for (let i = 0; i < numSteps; i++) {
        const fromV = Number((currentPpm + stepDelta * i).toFixed(1));
        const toV =
          i === numSteps - 1
            ? Number(targetPpm.toFixed(1))
            : Number((currentPpm + stepDelta * (i + 1)).toFixed(1));
        const stepLiters = litersNeeded / numSteps;
        steps.push({
          stepNumber: i + 1,
          fromValue: fromV,
          toValue: toV,
          liters: stepLiters,
          milliliters: stepLiters * 1000,
          waitHours: i === 0 ? 4 : 0,
        });
      }
      warnings.push(
        `Subida alta (+${formatEs(deltaPpm, 1)} ppm): conviene repartir la dosis en 2 tandas con 4 h de filtración y sin bañistas.`
      );
    } else {
      steps.push({
        stepNumber: 1,
        fromValue: Number(currentPpm.toFixed(1)),
        toValue: Number(targetPpm.toFixed(1)),
        liters: litersNeeded,
        milliliters: millilitersNeeded,
        waitHours: 0,
      });
    }

    if (targetPpm > 3 && targetPpm <= 5) {
      warnings.push(
        'Por encima de 3,0 ppm no se recomienda el baño hasta que baje al rango óptimo (1,0–2,0 ppm).'
      );
    } else if (targetPpm > 5) {
      warnings.push(
        'Nivel de cloración de choque (> 5 ppm): esperar al menos 12–24 h y volver a medir antes de abrir al baño.'
      );
    }

    notes.push(
      'Añade el hipoclorito sódico al atardecer o con baja insolación, repartido por el perímetro y con la depuradora en marcha.'
    );
    if (volumeM3 > 0 && litersNeeded / volumeM3 >= 0.02) {
      notes.push(
        'El hipoclorito sódico es muy alcalino: tras añadir esta dosis es probable que suba ligeramente el pH; revísalo pasadas unas horas.'
      );
    }
    if (params.concentrationPercent <= 5.5) {
      notes.push(
        'Con concentración baja (~5%, tipo lejía doméstica) necesitas más volumen; comprueba que no contenga perfumes ni detergentes.'
      );
    }
  } else if (targetPpm <= currentPpm && volumeM3 > 0) {
    notes.push(
      'El cloro actual ya es igual o superior al objetivo. No es necesario añadir hipoclorito sódico.'
    );
  }

  return {
    mode: 'cloro',
    deltaPpm,
    activeChlorineGrams,
    densityKgL,
    activeGramsPerLiter: gramsPerLiter,
    litersNeeded,
    millilitersNeeded,
    litersPer10M3,
    steps,
    warnings,
    notes,
  };
}

// Carbonate equilibrium constants at ~25 °C
const K1 = Math.pow(10, -6.35);
const K2 = Math.pow(10, -10.33);
const KW = Math.pow(10, -14.0);
const H2SO4_MOLAR_MASS = 98.079; // g/mol
const MAX_SINGLE_PH_DROP = 0.4;

function carbonateAlpha(ph: number): {
  alpha: number;
  h: number;
  oh: number;
} {
  const h = Math.pow(10, -ph);
  const oh = KW / h;
  const denom = h * h + h * K1 + K1 * K2;
  const f1 = (h * K1) / denom;
  const f2 = (K1 * K2) / denom;
  return { alpha: f1 + 2 * f2, h, oh };
}

function acidEqPerLiterBetweenPh(
  fromPh: number,
  toPh: number,
  initialTaEqPerL: number
): { acidEqPerL: number; nextTaEqPerL: number } {
  if (toPh >= fromPh) return { acidEqPerL: 0, nextTaEqPerL: initialTaEqPerL };
  const s0 = carbonateAlpha(fromPh);
  const s1 = carbonateAlpha(toPh);
  // Dissolved inorganic carbon stays conserved prior to CO2 outgassing
  const dic = Math.max(0, (initialTaEqPerL - s0.oh + s0.h) / s0.alpha);
  const nextTaEqPerL = Math.max(0, dic * s1.alpha + s1.oh - s1.h);
  return {
    acidEqPerL: Math.max(0, initialTaEqPerL - nextTaEqPerL),
    nextTaEqPerL,
  };
}

export function calculatePhDose(params: {
  volumeM3: number;
  currentPh: number;
  targetPh: number;
  acidPercent: number;
  alkalinityPpm: number;
}): PhResult {
  const volumeM3 = Math.max(0, params.volumeM3);
  const volumeL = volumeM3 * 1000;
  const currentPh = Math.max(4, Math.min(10, params.currentPh));
  const targetPh = Math.max(4, Math.min(10, params.targetPh));
  const acidPercent = Math.max(1, Math.min(98, params.acidPercent));
  const alkalinityPpm = Math.max(10, Math.min(300, params.alkalinityPpm));

  const deltaPh = Math.max(0, Number((currentPh - targetPh).toFixed(2)));
  const densityKgL = getH2SO4Density(acidPercent);
  const pureAcidGramsPerLiter = (acidPercent / 100) * densityKgL * 1000;

  const ta0EqPerL = alkalinityPpm / 50000;
  const { acidEqPerL, nextTaEqPerL } = acidEqPerLiterBetweenPh(
    currentPh,
    targetPh,
    ta0EqPerL
  );
  const resultingAlkalinityPpm = nextTaEqPerL * 50000;

  // H2SO4 provides 2 equivalents of H+ per mole
  const molesH2SO4 = (acidEqPerL * volumeL) / 2;
  const pureAcidGrams = molesH2SO4 * H2SO4_MOLAR_MASS;
  const litersNeeded =
    pureAcidGramsPerLiter > 0 ? pureAcidGrams / pureAcidGramsPerLiter : 0;
  const millilitersNeeded = litersNeeded * 1000;

  const litersPer100M3Per02 =
    volumeM3 > 0 && deltaPh > 0
      ? (litersNeeded / volumeM3) * 100 * (0.2 / deltaPh)
      : 0;

  const steps: DoseStep[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];

  if (deltaPh > 0 && volumeM3 > 0) {
    const numSteps = Math.max(1, Math.ceil(deltaPh / MAX_SINGLE_PH_DROP - 1e-6));
    const stepDelta = deltaPh / numSteps;
    let runningTa = ta0EqPerL;

    for (let i = 0; i < numSteps; i++) {
      const fromV = Number((currentPh - stepDelta * i).toFixed(2));
      const toV =
        i === numSteps - 1
          ? Number(targetPh.toFixed(2))
          : Number((currentPh - stepDelta * (i + 1)).toFixed(2));
      const seg = acidEqPerLiterBetweenPh(fromV, toV, runningTa);
      runningTa = seg.nextTaEqPerL;
      const segGrams = ((seg.acidEqPerL * volumeL) / 2) * H2SO4_MOLAR_MASS;
      const segLiters =
        pureAcidGramsPerLiter > 0 ? segGrams / pureAcidGramsPerLiter : 0;

      steps.push({
        stepNumber: i + 1,
        fromValue: fromV,
        toValue: toV,
        liters: segLiters,
        milliliters: segLiters * 1000,
        waitHours: i < numSteps - 1 ? 3 : 0,
      });
    }

    if (numSteps > 1) {
      warnings.push(
        `Bajón de ${formatEs(deltaPh, 2)} puntos de pH: para no desestabilizar la alcalinidad ni pasarte, divídelo en ${numSteps} tandas (máx. 0,4 puntos por tanda) esperando 3 h de filtración entre cada una.`
      );
    }

    if (targetPh < 7.0) {
      warnings.push(
        'Un pH inferior a 7,0 es demasiado ácido: puede irritar ojos y piel y corroer elementos metálicos o boquillas.'
      );
    }

    if (resultingAlkalinityPpm < 80) {
      warnings.push(
        `La alcalinidad total bajará aproximadamente a ${Math.round(resultingAlkalinityPpm)} ppm (por debajo del rango recomendado 80–120 ppm).`
      );
    }

    if (acidPercent >= 30) {
      warnings.push(
        `Ácido sulfúrico concentrado (${formatEs(acidPercent, 1)}%): usa guantes y gafas protectoras. Vierte siempre el ácido sobre el agua, nunca agua sobre el ácido.`
      );
    } else {
      notes.push(
        'Usa guantes y gafas de protección. Vierte la dosis diluida en un cubo con agua o poco a poco frente a las boquillas de impulsión.'
      );
    }

    notes.push(
      'Mantén la depuradora en filtración al menos 2–4 horas y vuelve a medir antes de corregir si hace falta una segunda tanda.'
    );
  } else if (targetPh >= currentPh && volumeM3 > 0) {
    notes.push(
      'El pH actual ya es igual o inferior al objetivo. El ácido sulfúrico solo sirve para bajar el pH.'
    );
  }

  return {
    mode: 'ph',
    deltaPh,
    pureAcidGrams,
    densityKgL,
    pureAcidGramsPerLiter,
    litersNeeded,
    millilitersNeeded,
    litersPer100M3Per02,
    resultingAlkalinityPpm,
    steps,
    warnings,
    notes,
  };
}

export function calculatePoolVolume(params: {
  shape: PoolShape;
  lengthM: number;
  widthM: number;
  depthAvgM: number;
}): number {
  const l = Math.max(0, params.lengthM);
  const w = Math.max(0, params.widthM);
  const d = Math.max(0, params.depthAvgM);

  if (params.shape === 'rectangular') {
    return Number((l * w * d).toFixed(1));
  }
  if (params.shape === 'circular') {
    // lengthM represents diameter for circular pools
    const radius = l / 2;
    return Number((Math.PI * radius * radius * d).toFixed(1));
  }
  // oval: lengthM * widthM * depth * 0.785 (ellipse area = pi * a * b)
  return Number((Math.PI * (l / 2) * (w / 2) * d).toFixed(1));
}

export function formatEs(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSmartDose(liters: number): {
  primaryValue: string;
  primaryUnit: 'L' | 'mL';
  secondaryText: string;
} {
  if (liters <= 0) {
    return {
      primaryValue: '0',
      primaryUnit: 'mL',
      secondaryText: '0,00 L',
    };
  }
  if (liters < 1) {
    const ml = Math.round(liters * 1000);
    return {
      primaryValue: ml.toLocaleString('es-ES'),
      primaryUnit: 'mL',
      secondaryText: `${formatEs(liters, 2)} L`,
    };
  }
  const ml = Math.round(liters * 1000);
  return {
    primaryValue: formatEs(liters, 2),
    primaryUnit: 'L',
    secondaryText: `${ml.toLocaleString('es-ES')} mL`,
  };
}
