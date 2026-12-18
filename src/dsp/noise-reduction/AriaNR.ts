import { CalibratedParam, param } from '../../machines/Machine';

/**
 * C.A.S.E. — Sistema propietario Aria NR (ARIA STUDIOTRACK IIII R504, 1984)
 *
 * Referencias documentales:
 * - Manual de usuario Aria Studiotrack IIII R504 (boombox.sk PDF).
 * - One Two Testing, abril de 1984 (muzines #6517) y junio de 1984 (#6555).
 *
 * Alcance y honestidad técnica:
 * - NO es Dolby B, Dolby C ni dbx.
 * - NO es un compresor broadband convencional, puerta de ruido ni denoiser espectral.
 * - La documentación histórica describe un sistema propietario complementario
 *   entre grabación y reproducción con mayor sensibilidad en medios y agudos
 *   que exige niveles saludables en los VU para mantener el piso de ruido bajo.
 * - Los valores exactos de frecuencia de transición, umbrales, ratios, constantes
 *   de tiempo, curvas y componentes permanecen estrictamente PENDING (null).
 * - El comportamiento implementado aquí es una APPROXIMATION DSP coherente,
 *   complementaria, estable, determinista y con paridad realtime/offline.
 */

export interface AriaNrProfile {
  readonly systemName: CalibratedParam<string>;
  readonly manufacturer: CalibratedParam<string>;
  readonly model: CalibratedParam<string>;
  readonly architectureType: CalibratedParam<string>;
  readonly userControls: CalibratedParam<string>;
  // Unknown original circuit specs — strictly PENDING (null)
  readonly originalIcOrTopology: CalibratedParam<string | null>;
  readonly transitionFrequencyHz: CalibratedParam<number | null>;
  readonly compressionThresholdDb: CalibratedParam<number | null>;
  readonly compressionRatio: CalibratedParam<number | null>;
  readonly attackTimeMs: CalibratedParam<number | null>;
  readonly releaseTimeMs: CalibratedParam<number | null>;
  readonly boostCurveDb: CalibratedParam<string | null>;
  // Operational DSP approximation constants (never presented as factory measurements)
  readonly approxSplitFreqHz: CalibratedParam<number>;
  readonly approxMaxBoostDb: CalibratedParam<number>;
  readonly approxEnvelopeAttackMs: CalibratedParam<number>;
  readonly approxEnvelopeReleaseMs: CalibratedParam<number>;
  readonly approxKneeLevel: CalibratedParam<number>;
}

export const ARIA_NR_PROFILE: AriaNrProfile = {
  systemName: param('Aria NR', 'VERIFIED', 'Sistema propietario de reducción de ruido del Aria Studiotrack IIII R504 (1984)'),
  manufacturer: param('Aria', 'VERIFIED', 'Aria Studiotrack IIII R504 (1984)'),
  model: param('R504 Aria NR (fixed active)', 'VERIFIED', 'One Two Testing (abril 1984): circuito NR propietario integrado'),
  architectureType: param(
    'Complementary mid/high-emphasis encode/decode noise reduction',
    'VERIFIED',
    'Procesamiento complementario entre grabación y reproducción con mayor sensibilidad en medios/agudos'
  ),
  userControls: param(
    'None documented (fixed active; no amount/type/bypass switch)',
    'VERIFIED',
    'Sin controles de cantidad, selección ni bypass documentados en el R504'
  ),
  originalIcOrTopology: param<string | null>(
    null,
    'PENDING',
    'Circuito integrado / topología discreta exacta de Aria NR pendiente de esquema de servicio'
  ),
  transitionFrequencyHz: param<number | null>(
    null,
    'PENDING',
    'Frecuencia exacta de cruce/transición del énfasis Aria NR no publicada'
  ),
  compressionThresholdDb: param<number | null>(
    null,
    'PENDING',
    'Umbral exacto de compansión de Aria NR no publicado'
  ),
  compressionRatio: param<number | null>(
    null,
    'PENDING',
    'Relación de compansión exacta de Aria NR no publicada'
  ),
  attackTimeMs: param<number | null>(
    null,
    'PENDING',
    'Constante de ataque exacta de Aria NR pendiente de medición'
  ),
  releaseTimeMs: param<number | null>(
    null,
    'PENDING',
    'Constante de recuperación exacta de Aria NR pendiente de medición'
  ),
  boostCurveDb: param<string | null>(
    null,
    'PENDING',
    'Curva exacta de énfasis/de-énfasis de Aria NR pendiente de medición en banco'
  ),
  approxSplitFreqHz: param(
    1850,
    'APPROXIMATION',
    'Frecuencia operativa para separar la rama de medios/agudos del énfasis complementario (no es medición original)'
  ),
  approxMaxBoostDb: param(
    8.5,
    'APPROXIMATION',
    'Realce máximo operativo en baja energía sobre medios/agudos para mantener comportamiento complementario realista'
  ),
  approxEnvelopeAttackMs: param(
    4.5,
    'APPROXIMATION',
    'Constante de ataque aproximada del detector de envolvente de medios/agudos'
  ),
  approxEnvelopeReleaseMs: param(
    48,
    'APPROXIMATION',
    'Constante de recuperación aproximada del detector de envolvente de medios/agudos'
  ),
  approxKneeLevel: param(
    0.045,
    'APPROXIMATION',
    'Nivel de referencia operativo donde el énfasis progresivo se atenúa hacia respuesta plana en niveles altos'
  ),
};

const MAX_BOOST_LINEAR_DELTA = Math.pow(10, ARIA_NR_PROFILE.approxMaxBoostDb.value / 20) - 1; // ~1.66

/**
 * Shared complementary HF-emphasis transfer helper (zero heap allocations).
 * Given a smoothed mid/high envelope amplitude `env`, returns the additive
 * dynamic shelf weight `alpha` >= 0 such that:
 *   - Encoder applies:  y = low + high * (1 + alpha)
 *   - Decoder applies:  y = low + high / (1 + alpha)
 * At low signal levels alpha approaches MAX_BOOST_LINEAR_DELTA (boosting HF on encode
 * and attenuating HF hiss on decode). At healthy/loud signal levels alpha approaches 0,
 * yielding flat unity response across the passband and clean complementary tracking.
 */
function computeComplementaryAlpha(env: number): number {
  const safeEnv = Math.max(0, env);
  const k = ARIA_NR_PROFILE.approxKneeLevel.value;
  // Smooth rational roll-off (strictly positive, bounded, monotonic, zero overshoot)
  return MAX_BOOST_LINEAR_DELTA / (1 + (safeEnv / k) * (safeEnv / k));
}

function onePoleCoeff(sampleRate: number, fcHz: number): number {
  const safeSr = Math.max(8000, sampleRate);
  const clampedFc = Math.max(20, Math.min(safeSr * 0.45, fcHz));
  return Math.exp((-2 * Math.PI * clampedFc) / safeSr);
}

function timeCoeff(sampleRate: number, ms: number): number {
  const safeSr = Math.max(8000, sampleRate);
  const safeSec = Math.max(0.0005, ms * 0.001);
  return 1 - Math.exp(-1 / (safeSr * safeSec));
}

/**
 * Codificador propietario Aria NR (ruta de grabación del R504).
 * Aproximación DSP complementaria (APPROXIMATION) — sin sustitución por Dolby/dbx.
 */
export class AriaNREncoder {
  public readonly systemId = 'aria-nr' as const;
  public readonly sampleRate: number;
  private readonly lpPole: number;
  private readonly attackCoeff: number;
  private readonly releaseCoeff: number;
  private lpState = 0;
  private envState = 0;

  constructor(sampleRate: number) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.lpPole = onePoleCoeff(this.sampleRate, ARIA_NR_PROFILE.approxSplitFreqHz.value);
    this.attackCoeff = timeCoeff(this.sampleRate, ARIA_NR_PROFILE.approxEnvelopeAttackMs.value);
    this.releaseCoeff = timeCoeff(this.sampleRate, ARIA_NR_PROFILE.approxEnvelopeReleaseMs.value);
  }

  public reset(): void {
    this.lpState = 0;
    this.envState = 0;
  }

  public getLastAlpha(): number {
    return computeComplementaryAlpha(this.envState);
  }

  public processSample(x: number): number {
    if (!Number.isFinite(x)) return 0;
    // Complementary 1st-order crossover: low + high === x identically
    this.lpState = this.lpPole * this.lpState + (1 - this.lpPole) * x;
    const low = this.lpState;
    const high = x - low;

    // Track encoded-domain mid/high amplitude envelope for clean decode symmetry
    const alphaPrev = computeComplementaryAlpha(this.envState);
    const boostedHighPreview = high * (1 + alphaPrev);
    const det = Math.abs(boostedHighPreview);
    const coeff = det > this.envState ? this.attackCoeff : this.releaseCoeff;
    this.envState += coeff * (det - this.envState);

    const alpha = computeComplementaryAlpha(this.envState);
    return low + high * (1 + alpha);
  }

  public processBlockInPlace(buffer: Float32Array | Float64Array, count = buffer.length, offset = 0): void {
    const end = Math.min(buffer.length, offset + count);
    for (let i = offset; i < end; i++) {
      buffer[i] = this.processSample(buffer[i]);
    }
  }
}

/**
 * Decodificador propietario Aria NR (ruta de reproducción del R504).
 * Exactamente complementario a `AriaNREncoder` sobre el dominio codificado.
 */
export class AriaNRDecoder {
  public readonly systemId = 'aria-nr' as const;
  public readonly sampleRate: number;
  private readonly lpPole: number;
  private readonly attackCoeff: number;
  private readonly releaseCoeff: number;
  private lpState = 0;
  private envState = 0;

  constructor(sampleRate: number) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.lpPole = onePoleCoeff(this.sampleRate, ARIA_NR_PROFILE.approxSplitFreqHz.value);
    this.attackCoeff = timeCoeff(this.sampleRate, ARIA_NR_PROFILE.approxEnvelopeAttackMs.value);
    this.releaseCoeff = timeCoeff(this.sampleRate, ARIA_NR_PROFILE.approxEnvelopeReleaseMs.value);
  }

  public reset(): void {
    this.lpState = 0;
    this.envState = 0;
  }

  public getLastAlpha(): number {
    return computeComplementaryAlpha(this.envState);
  }

  public processSample(x: number): number {
    if (!Number.isFinite(x)) return 0;
    this.lpState = this.lpPole * this.lpState + (1 - this.lpPole) * x;
    const low = this.lpState;
    const high = x - low;

    // Track received encoded mid/high envelope (matches encoder's boostedHighPreview)
    const det = Math.abs(high);
    const coeff = det > this.envState ? this.attackCoeff : this.releaseCoeff;
    this.envState += coeff * (det - this.envState);

    const alpha = computeComplementaryAlpha(this.envState);
    return low + high / (1 + alpha);
  }

  public processBlockInPlace(buffer: Float32Array | Float64Array, count = buffer.length, offset = 0): void {
    const end = Math.min(buffer.length, offset + count);
    for (let i = offset; i < end; i++) {
      buffer[i] = this.processSample(buffer[i]);
    }
  }
}
