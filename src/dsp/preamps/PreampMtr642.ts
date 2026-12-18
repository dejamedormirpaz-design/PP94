import { CalibratedParam, param } from '../../machines/Machine';

/**
 * Preamplificador propio de la mezcladora **MTR 6-4-2 (1984)**.
 *
 * Fuente documental: Ian Gilby, «MTR 6-4-2 Mixer», Home & Studio Recording, junio de 1984.
 * - Entrada jack 50 kΩ apta para micrófonos de alta impedancia (VERIFIED).
 * - Entrada LINE con atenuación nominal de -30 dB en canales 1–2 (VERIFIED).
 * - Control MIC/LINE GAIN por canal (VERIFIED).
 * - Topología interna, transistores/operacionales y headroom exacto: PENDING (null).
 * - Comportamiento analógico suave y piso de ruido modesto: APPROXIMATION.
 * - NO copia circuitos ni firmas de Yamaha MM30, Aria R504 ni Allen & Heath 621.
 */
export interface Mtr642PreampSpec {
  readonly modelId: 'mtr-642';
  readonly inputImpedanceOhms: CalibratedParam<number>;
  readonly ch12LinePadDb: CalibratedParam<number>;
  readonly topology: CalibratedParam<string | null>;
  readonly activeComponents: CalibratedParam<string | null>;
  readonly maxInputHeadroomDb: CalibratedParam<number | null>;
  readonly approxMaxGainDb: CalibratedParam<number>;
  readonly approxNoiseFloorRms: CalibratedParam<number>;
  readonly approxSaturationKnee: CalibratedParam<number>;
}

export const MTR_642_PREAMP_SPEC: Mtr642PreampSpec = {
  modelId: 'mtr-642',
  inputImpedanceOhms: param(50000, 'VERIFIED', 'Home & Studio Recording (junio 1984): entrada jack 50 kΩ'),
  ch12LinePadDb: param(-30, 'VERIFIED', 'Home & Studio Recording (junio 1984): entrada LINE de -30 dB en canales 1–2'),
  topology: param<string | null>(null, 'PENDING', 'Topología exacta de entrada pendiente de esquemático'),
  activeComponents: param<string | null>(null, 'PENDING', 'Operacionales / transistores exactos pendientes de documentación'),
  maxInputHeadroomDb: param<number | null>(null, 'PENDING', 'Headroom medido exacto pendiente de medición en banco'),
  approxMaxGainDb: param(42, 'APPROXIMATION', 'Rango operativo estimado del control MIC/LINE GAIN'),
  approxSaturationKnee: param(1.35, 'APPROXIMATION', 'Saturación suave progresiva de etapa de entrada analógica'),
  approxNoiseFloorRms: param(0.000032, 'APPROXIMATION', 'Piso de ruido propio modesto acorde a la reseña (sencilla, algo ruidosa)'),
};

export class PreampMtr642 {
  public readonly modelId = 'mtr-642' as const;
  private gainDb = 0;
  private linearGain = 1;
  private linePadLinear = 1;
  private prng = 0x9e3779b9;

  constructor(initialGainDb = 0, isLinePadActive = false) {
    this.setGainDb(initialGainDb);
    this.setLinePadActive(isLinePadActive);
  }

  public setGainDb(db: number): void {
    const safe = Math.max(0, Math.min(MTR_642_PREAMP_SPEC.approxMaxGainDb.value, Number.isFinite(db) ? db : 0));
    this.gainDb = safe;
    this.linearGain = Math.pow(10, safe / 20);
  }

  public setLinePadActive(active: boolean): void {
    // Published -30 dB line input attenuation on channels 1–2 (compensatable by gain)
    this.linePadLinear = active ? Math.pow(10, MTR_642_PREAMP_SPEC.ch12LinePadDb.value / 20) : 1;
  }

  public getGainDb(): number {
    return this.gainDb;
  }

  private nextNoise(): number {
    this.prng = (this.prng * 1664525 + 1013904223) >>> 0;
    return ((this.prng / 0x100000000) - 0.5) * 2;
  }

  public reset(): void {
    this.prng = 0x9e3779b9;
  }

  public processSample(x: number, includeNoise = true): number {
    if (!Number.isFinite(x)) return 0;
    const scaled = x * this.linePadLinear * this.linearGain;
    const noise = includeNoise
      ? this.nextNoise() * MTR_642_PREAMP_SPEC.approxNoiseFloorRms.value * (1 + this.gainDb * 0.08)
      : 0;
    const driven = scaled + noise;
    const knee = MTR_642_PREAMP_SPEC.approxSaturationKnee.value;
    // Gentle analog soft-clipping preserving unity linearity at normal levels
    if (Math.abs(driven) < 0.001) return driven;
    return Math.tanh(driven / knee) * knee;
  }
}
