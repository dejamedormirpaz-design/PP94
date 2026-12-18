import { CalibratedParam, param } from '../../machines/Machine';
import { BiquadFilter } from '../filters/BiquadFilter';

/**
 * Ecualizador fijo de 3 bandas propio de la mezcladora **MTR 6-4-2 (1984)**.
 *
 * Fuente documental: Ian Gilby, «MTR 6-4-2 Mixer», Home & Studio Recording, junio de 1984.
 * - LOW: 80 Hz shelving (VERIFIED).
 * - MID: 2 kHz banda ancha (VERIFIED).
 * - HIGH: 12 kHz shelving (VERIFIED).
 * - Rango aproximado publicado: ±18 dB (VERIFIED como valor aproximado de reseña).
 * - Factor Q, pendientes y curvas exactas: APPROXIMATION.
 * - NO copia el EQ de Yamaha MM30 ni de otros mixers.
 */
export interface Mtr642EqSpec {
  readonly modelId: 'mtr-642';
  readonly lowFreqHz: CalibratedParam<number>;
  readonly midFreqHz: CalibratedParam<number>;
  readonly highFreqHz: CalibratedParam<number>;
  readonly gainRangeDb: CalibratedParam<number>;
  readonly approxMidQ: CalibratedParam<number>;
  readonly approxShelfQ: CalibratedParam<number>;
}

export const MTR_642_EQ_SPEC: Mtr642EqSpec = {
  modelId: 'mtr-642',
  lowFreqHz: param(80, 'VERIFIED', 'Home & Studio Recording (junio 1984): graves 80 Hz shelving'),
  midFreqHz: param(2000, 'VERIFIED', 'Home & Studio Recording (junio 1984): medios 2 kHz banda ancha'),
  highFreqHz: param(12000, 'VERIFIED', 'Home & Studio Recording (junio 1984): agudos 12 kHz shelving'),
  gainRangeDb: param(18, 'VERIFIED', 'Home & Studio Recording (junio 1984): rango publicado ±18 dB'),
  approxMidQ: param(0.65, 'APPROXIMATION', 'Banda ancha descrita en reseña; Q exacto pendiente de esquema'),
  approxShelfQ: param(0.65, 'APPROXIMATION', 'Pendiente shelving suave; curva exacta pendiente de esquema'),
};

export class EqMtr642 {
  public readonly modelId = 'mtr-642' as const;
  private readonly lowFilter: BiquadFilter;
  private readonly midFilter: BiquadFilter;
  private readonly highFilter: BiquadFilter;
  private lowDb = 0;
  private midDb = 0;
  private highDb = 0;
  private active = false;

  constructor(sampleRate: number) {
    const sr = Math.max(8000, sampleRate);
    this.lowFilter = new BiquadFilter(sr);
    this.midFilter = new BiquadFilter(sr);
    this.highFilter = new BiquadFilter(sr);
    this.setBands(0, 0, 0, true);
  }

  public setBands(lowDb: number, midDb: number, highDb: number, immediate = false): void {
    const maxDb = MTR_642_EQ_SPEC.gainRangeDb.value;
    const l = Math.max(-maxDb, Math.min(maxDb, Number.isFinite(lowDb) ? lowDb : 0));
    const m = Math.max(-maxDb, Math.min(maxDb, Number.isFinite(midDb) ? midDb : 0));
    const h = Math.max(-maxDb, Math.min(maxDb, Number.isFinite(highDb) ? highDb : 0));

    if (!immediate && l === this.lowDb && m === this.midDb && h === this.highDb) return;
    this.lowDb = l;
    this.midDb = m;
    this.highDb = h;
    this.active = Math.abs(l) > 0.01 || Math.abs(m) > 0.01 || Math.abs(h) > 0.01;

    this.lowFilter.setParameters('lowshelf', MTR_642_EQ_SPEC.lowFreqHz.value, MTR_642_EQ_SPEC.approxShelfQ.value, l, immediate);
    this.midFilter.setParameters('peaking', MTR_642_EQ_SPEC.midFreqHz.value, MTR_642_EQ_SPEC.approxMidQ.value, m, immediate);
    this.highFilter.setParameters('highshelf', MTR_642_EQ_SPEC.highFreqHz.value, MTR_642_EQ_SPEC.approxShelfQ.value, h, immediate);
  }

  public getBands(): { lowDb: number; midDb: number; highDb: number } {
    return { lowDb: this.lowDb, midDb: this.midDb, highDb: this.highDb };
  }

  public reset(): void {
    this.lowFilter.resetState();
    this.midFilter.resetState();
    this.highFilter.resetState();
  }

  public processSample(x: number): number {
    if (!this.active) return x;
    return this.highFilter.processSample(this.midFilter.processSample(this.lowFilter.processSample(x)));
  }
}
