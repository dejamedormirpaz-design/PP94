import { scaleExpAlphaFrom48k } from '../../audio/AudioStandard';
import { CalibratedParam, param } from '../../machines/Machine';
import { BiquadFilter } from '../filters/BiquadFilter';

/**
 * Calibrated physical and electroacoustic profile for the Fostex X-15 (1983)
 * combined 4-track Record/Playback Permalloy head (P/N 8259 0010 00) and
 * independent 4-track Ferrite erase head (P/N 8259 0020 00).
 *
 * Strictly separates:
 * - VERIFIED historical facts from the original Fostex X-15 service manual
 * - PENDING unmeasured physical/electrical dimensions (never fabricated, stored as null)
 * - APPROXIMATION operational DSP parameters clearly identified as modeling estimates
 *
 * Architectural isolation (never duplicated inside the head model):
 * 1. Electrical-to-magnetic record transfer -> FostexX15RecordHeadStage
 * 2. Magnetic-to-electrical playback recovery -> FostexX15PlaybackHeadStage
 * 3. Head-intrinsic losses (Wallace gap + spacing + core/eddy loss + dynamic azimuth) -> FostexX15HeadStage
 * 4. Independent per-track playback calibration trims (63 Hz / 400 Hz / 6.3 kHz / 10 kHz) -> FostexX15PlaybackHeadStage
 * 5. Tape saturation, hysteresis, bias tilt, MOL/SOL, and magnetic noise -> MagneticTapeStage
 * 6. 70 µs (3180/70 µs) IEC Type II CrO₂ tape EQ -> MagneticTapeStage (NOT duplicated in the head)
 * 7. Dolby B noise reduction (Sanyo LA2730) -> DolbyBEncoder / DolbyBDecoder (NOT inside the head)
 * 8. 80 kHz bias oscillator & traps -> documented system electrical constant only (never injected as audible tone)
 *
 * Exclusively assigned to machineId === 'fostex-x15'. Never shares or borrows physical
 * parameters from TEAC 144, TASCAM 244, TASCAM 246, Fostex 250, Yamaha MT44, Clarion 5500, or Cutec MR402.
 */
export interface FostexX15HeadProfile {
  readonly manufacturer: CalibratedParam<string>;
  readonly model: CalibratedParam<string>;
  readonly releaseYear: CalibratedParam<number>;
  readonly partNumber: CalibratedParam<string>;
  readonly erasePartNumber: CalibratedParam<string>;
  readonly headArchitecture: CalibratedParam<string>;
  readonly recPlayCoreMaterial: CalibratedParam<string>;
  readonly eraseHeadMaterial: CalibratedParam<string>;
  readonly tapeFormat: CalibratedParam<string>;
  readonly physicalTrackCount: CalibratedParam<number>;
  readonly recordChannelCount: CalibratedParam<number>;
  readonly playbackChannelCount: CalibratedParam<number>;
  readonly nominalSpeedIps: CalibratedParam<number>;
  readonly nominalSpeedMetersPerSec: CalibratedParam<number>;
  readonly recommendedTapeBiasType: CalibratedParam<string>;
  readonly tapeEqMicroseconds: CalibratedParam<number>;
  readonly biasOscillatorFrequencyHz: CalibratedParam<number>;
  readonly noiseReductionArchitecture: CalibratedParam<string>;

  // System-wide validation references from service manual (NOT isolated head measurements)
  readonly publishedSystemResponseMinHz: CalibratedParam<number>;
  readonly publishedSystemResponseMaxHz: CalibratedParam<number>;
  readonly publishedSystemResponseToleranceDb: CalibratedParam<number>;
  readonly publishedSystemThdPercentAt1kHz0Vu: CalibratedParam<number>;
  readonly publishedSystemCrosstalkDbAt1kHz: CalibratedParam<number>;
  readonly publishedSystemEraseDbAt1kHz: CalibratedParam<number>;
  readonly publishedSystemSnrWeightedDb: CalibratedParam<number>;
  readonly publishedSystemSnrUnweightedDb: CalibratedParam<number>;

  // Per-track playback calibration & A-BEX SCC-377 azimuth/phase alignment references
  readonly playbackCalibrationPointsHz: CalibratedParam<readonly [63, 400, 6300, 10000]>;
  readonly playbackCalibrationToleranceDb: CalibratedParam<number>;
  readonly azimuthTestTapeReference: CalibratedParam<string>;
  readonly azimuthCoarseFreqHz: CalibratedParam<number>;
  readonly azimuthFineFreqHz: CalibratedParam<number>;
  readonly azimuthLissajousPhaseCheckFreqHz: CalibratedParam<number>;
  readonly azimuthMaxPhaseDegreesAt6k3: CalibratedParam<number>;

  // Undocumented physical/electrical dimensions — NEVER fabricated as confirmed specs
  readonly documentedGapLengthMeters: CalibratedParam<number | null>;
  readonly coilInductanceHenries: CalibratedParam<number | null>;
  readonly dcResistanceOhms: CalibratedParam<number | null>;
  readonly parasiticCapacitanceFarads: CalibratedParam<number | null>;
  readonly parasiticSelfResonanceHz: CalibratedParam<number | null>;
  readonly corePermeabilityAndComposition: CalibratedParam<string | null>;
  readonly internalHeadGeometry: CalibratedParam<string | null>;
  readonly isolatedHeadLossCurve: CalibratedParam<string | null>;
  readonly isolatedHeadBump: CalibratedParam<string | null>;
  readonly isolatedPhaseCurve: CalibratedParam<string | null>;

  // Explicitly labeled operational DSP modeling approximations
  readonly prototypeEffectiveGapMeters: CalibratedParam<number>;
  readonly recordCoreLossCornerHz: CalibratedParam<number>;
  readonly playbackCoreLossCornerHz: CalibratedParam<number>;
  readonly headBumpFreqHz: CalibratedParam<number>;
  readonly headBumpGainDb: CalibratedParam<number>;
  readonly headBumpQ: CalibratedParam<number>;
  readonly nominalAzimuthLossDb: CalibratedParam<number>;
  readonly azimuthSensitivityScale: CalibratedParam<number>;
  readonly crosstalkAttenuationDb: CalibratedParam<number>;
  readonly eraseToRecGapMeters: CalibratedParam<number>;
}

export const FOSTEX_X15_HEAD_PROFILE: FostexX15HeadProfile = {
  manufacturer: param('Fostex', 'VERIFIED', 'Fabricante documentado: Fostex (X-15 Multitracker, 1983)'),
  model: param('X-15', 'VERIFIED', 'Modelo documentado: Fostex X-15 (1983)'),
  releaseYear: param(1983, 'VERIFIED', 'Año de lanzamiento documentado del Fostex X-15: 1983'),
  partNumber: param(
    '8259 0010 00',
    'VERIFIED',
    'Manual de servicio original Fostex X-15 (despiece): cabezal combinado R/P P/N 8259 0010 00'
  ),
  erasePartNumber: param(
    '8259 0020 00',
    'VERIFIED',
    'Manual de servicio original Fostex X-15 (despiece): cabezal de borrado P/N 8259 0020 00'
  ),
  headArchitecture: param(
    '2-head transport (4-track Ferrite erase head 8259 0020 00 + 4-track Permalloy combined R/P head 8259 0010 00)',
    'VERIFIED',
    'Manual de servicio original Fostex X-15: arquitectura de 2 cabezales (sin simul-sync)'
  ),
  recPlayCoreMaterial: param(
    'Permalloy',
    'VERIFIED',
    'Manual de servicio original Fostex X-15: cabezal R/P 8259 0010 00 de permalloy'
  ),
  eraseHeadMaterial: param(
    'Ferrite',
    'VERIFIED',
    'Manual de servicio original Fostex X-15: cabezal de borrado 8259 0020 00 de ferrita'
  ),
  tapeFormat: param(
    'Compact Cassette 4-track single-direction (3.81 mm)',
    'VERIFIED',
    'Formato Compact Cassette de 4 pistas físicas unidireccionales'
  ),
  physicalTrackCount: param(
    4,
    'VERIFIED',
    'Manual de servicio Fostex X-15: 4 pistas físicas en cinta'
  ),
  recordChannelCount: param(
    2,
    'VERIFIED',
    'Manual de servicio Fostex X-15: 2 canales de grabación con Dolby B seleccionables entre las 4 pistas (A->1/3, B->2/4)'
  ),
  playbackChannelCount: param(
    4,
    'VERIFIED',
    'Manual de servicio Fostex X-15: 4 canales de reproducción independientes con Dolby B'
  ),
  nominalSpeedIps: param(
    1.875,
    'VERIFIED',
    'Manual de servicio Fostex X-15: velocidad estándar de cassette 1⅞ ips (no 3¾ ips)'
  ),
  nominalSpeedMetersPerSec: param(
    0.047625,
    'VERIFIED',
    'Velocidad métrica exacta correspondiente a 1⅞ ips: 0,047625 m/s'
  ),
  recommendedTapeBiasType: param(
    'IEC Type II / CrO₂ (High Bias, 70 µs)',
    'VERIFIED',
    'Manual de servicio Fostex X-15: calibrado para cinta Tipo II / CrO₂'
  ),
  tapeEqMicroseconds: param(
    70,
    'VERIFIED',
    'Manual de servicio Fostex X-15: ecualización de cinta 70 µs (red 3180/70 µs implementada en MagneticTapeStage)'
  ),
  biasOscillatorFrequencyHz: param(
    80000,
    'VERIFIED',
    'Manual de servicio Fostex X-15: módulo oscilador de 80 kHz y circuitos trampa de bias de 80 kHz (dato documental; no inyectado como tono audible)'
  ),
  noiseReductionArchitecture: param(
    'Dolby B (Sanyo LA2730) — 2 selectable record channels + 4 playback channels (external to head stage)',
    'VERIFIED',
    'Manual de servicio Fostex X-15: Dolby B implementado como etapa electrónica independiente fuera del cabezal'
  ),

  // System-wide validation references (NOT isolated head specs)
  publishedSystemResponseMinHz: param(
    40,
    'VERIFIED',
    'Manual de servicio Fostex X-15: límite inferior de respuesta global del sistema (40 Hz–12,5 kHz ±3 dB)'
  ),
  publishedSystemResponseMaxHz: param(
    12500,
    'VERIFIED',
    'Manual de servicio Fostex X-15: límite superior de respuesta global del sistema (NO corte brickwall aislado del cabezal)'
  ),
  publishedSystemResponseToleranceDb: param(
    3,
    'VERIFIED',
    'Manual de servicio Fostex X-15: tolerancia global de respuesta ±3 dB'
  ),
  publishedSystemThdPercentAt1kHz0Vu: param(
    1.5,
    'VERIFIED',
    'Manual de servicio Fostex X-15: THD global 1,5 % a 1 kHz, 0 VU'
  ),
  publishedSystemCrosstalkDbAt1kHz: param(
    40,
    'VERIFIED',
    'Manual de servicio Fostex X-15: separación entre canales 40 dB a 1 kHz'
  ),
  publishedSystemEraseDbAt1kHz: param(
    70,
    'VERIFIED',
    'Manual de servicio Fostex X-15: supresión de borrado 70 dB a 1 kHz'
  ),
  publishedSystemSnrWeightedDb: param(
    60,
    'VERIFIED',
    'Manual de servicio Fostex X-15: S/N ponderada global 60 dB'
  ),
  publishedSystemSnrUnweightedDb: param(
    50,
    'VERIFIED',
    'Manual de servicio Fostex X-15: S/N sin ponderar global 50 dB'
  ),

  // Calibration & azimuth references from service manual
  playbackCalibrationPointsHz: param<readonly [63, 400, 6300, 10000]>(
    [63, 400, 6300, 10000],
    'VERIFIED',
    'Manual de servicio Fostex X-15: ajuste individual de EQ de reproducción verificado a 63 Hz, 400 Hz, 6,3 kHz y 10 kHz'
  ),
  playbackCalibrationToleranceDb: param(
    2,
    'VERIFIED',
    'Manual de servicio Fostex X-15: tolerancia ±2 dB en los cuatro puntos de calibración de reproducción por pista'
  ),
  azimuthTestTapeReference: param(
    'A-BEX SCC-377',
    'VERIFIED',
    'Manual de servicio Fostex X-15: cinta patrón A-BEX SCC-377 para ajuste de azimut y fase'
  ),
  azimuthCoarseFreqHz: param(
    400,
    'VERIFIED',
    'Manual de servicio Fostex X-15: ajuste aproximado de azimut a 400 Hz'
  ),
  azimuthFineFreqHz: param(
    10000,
    'VERIFIED',
    'Manual de servicio Fostex X-15: ajuste fino de azimut a 10 kHz'
  ),
  azimuthLissajousPhaseCheckFreqHz: param(
    6300,
    'VERIFIED',
    'Manual de servicio Fostex X-15: verificación de fase entre pistas mediante patrón de Lissajous a 6,3 kHz'
  ),
  azimuthMaxPhaseDegreesAt6k3: param(
    90,
    'VERIFIED',
    'Manual de servicio Fostex X-15: desviación máxima de fase inter-pista < 90° a 6,3 kHz'
  ),

  // PENDING undocumented dimensions — never fabricated
  documentedGapLengthMeters: param<number | null>(
    null,
    'PENDING',
    'Entrehierro físico exacto del cabezal 8259 0010 00 no publicado en el manual de servicio'
  ),
  coilInductanceHenries: param<number | null>(
    null,
    'PENDING',
    'Inductancia real de bobina del cabezal 8259 0010 00 pendiente de medición LCR'
  ),
  dcResistanceOhms: param<number | null>(
    null,
    'PENDING',
    'Resistencia DC de bobina del cabezal 8259 0010 00 pendiente de medición'
  ),
  parasiticCapacitanceFarads: param<number | null>(
    null,
    'PENDING',
    'Capacitancia parásita del conjunto bobinado/cableado pendiente de medición'
  ),
  parasiticSelfResonanceHz: param<number | null>(
    null,
    'PENDING',
    'Autorresonancia L-C parásita del cabezal pendiente de medición; no se introduce pico artificial'
  ),
  corePermeabilityAndComposition: param<string | null>(
    null,
    'PENDING',
    'Permeabilidad y composición/laminación exacta del núcleo permalloy pendientes de documentación'
  ),
  internalHeadGeometry: param<string | null>(
    null,
    'PENDING',
    'Geometría interna exacta de los cabezales 8259 0010 00 y 8259 0020 00 pendiente de plano o medición'
  ),
  isolatedHeadLossCurve: param<string | null>(
    null,
    'PENDING',
    'Curva aislada de pérdidas del cabezal pendiente de medición directa (40 Hz–12,5 kHz es especificación global del sistema)'
  ),
  isolatedHeadBump: param<string | null>(
    null,
    'PENDING',
    'Head bump medido aislado del cabezal 8259 0010 00 pendiente de medición instrumental'
  ),
  isolatedPhaseCurve: param<string | null>(
    null,
    'PENDING',
    'Curva de fase aislada del cabezal 8259 0010 00 pendiente de medición instrumental'
  ),

  // APPROXIMATION operational DSP parameters (independent for X-15 at 0.047625 m/s)
  prototypeEffectiveGapMeters: param(
    1.45e-6,
    'APPROXIMATION',
    'Entrehierro efectivo operativo de ~1,45 µm para pérdida de Wallace a 0,047625 m/s (f_null ≈ 32,84 kHz, −3 dB ≈ 14,55 kHz sin corte artificial en 12,5 kHz; gap físico real PENDING)'
  ),
  recordCoreLossCornerHz: param(
    15500,
    'APPROXIMATION',
    'Esquina causal conservadora de primer orden por pérdidas HF de núcleo/corrientes parásitas en grabación del cabezal permalloy 8259 0010 00 (aproximación hasta medir inductancia real)'
  ),
  playbackCoreLossCornerHz: param(
    17800,
    'APPROXIMATION',
    'Esquina causal conservadora de primer orden por pérdidas HF de núcleo en reproducción del cabezal permalloy 8259 0010 00 (fase causal monótona; aproximación de modelado)'
  ),
  headBumpFreqHz: param(
    52,
    'APPROXIMATION',
    'Frecuencia estructural configurable del contorno LF aproximado del cabezal permalloy a 1⅞ ips (0,047625 m/s)'
  ),
  headBumpGainDb: param(
    0,
    'APPROXIMATION',
    'Realce nominal neutro (0 dB) por defecto en el perfil aislado mientras isolatedHeadBump permanezca PENDING (configurable por parámetro)'
  ),
  headBumpQ: param(
    1.0,
    'APPROXIMATION',
    'Factor Q estructural neutro para etapa opcional de contorno LF (inactivo en 0 dB por defecto)'
  ),
  nominalAzimuthLossDb: param(
    0,
    'APPROXIMATION',
    'Alineación nominal neutra de azimut (0 dB base; modulable dinámicamente por acoplador o defectos de cinta)'
  ),
  azimuthSensitivityScale: param(
    1.15,
    'APPROXIMATION',
    'Sensibilidad de azimut propia de 1⅞ ips (0,047625 m/s), mayor longitud de onda espacial que a 3¾ ips'
  ),
  crosstalkAttenuationDb: param(
    40,
    'VERIFIED',
    'Manual de servicio Fostex X-15: diafonía especificada de 40 dB a 1 kHz'
  ),
  eraseToRecGapMeters: param(
    0.0085,
    'APPROXIMATION',
    'Separación mecánica aproximada entre el cabezal de borrado de ferrita 8259 0020 00 y el cabezal R/P permalloy 8259 0010 00'
  ),
};

export interface FostexX15TrackCalibrationParams {
  /** Independent trim around the 63 Hz playback calibration point (dB, default 0) */
  readonly lowTrim63HzDb?: number;
  /** Independent reference level trim around 400 Hz (dB, default 0) */
  readonly midRef400HzTrimDb?: number;
  /** Independent trim around the 6.3 kHz playback calibration/phase point (dB, default 0) */
  readonly hf6k3TrimDb?: number;
  /** Independent trim around the 10 kHz playback calibration/azimuth point (dB, default 0) */
  readonly hf10kTrimDb?: number;
}

export interface FostexX15HeadStageParams {
  readonly nominalSpeedMetersPerSec?: number;
  readonly prototypeGapMeters?: number | null;
  readonly headBumpFreqHz?: number;
  readonly headBumpGainDb?: number;
  readonly headBumpQ?: number;
  readonly nominalAzimuthLossDb?: number;
  readonly azimuthSensitivityScale?: number;
  readonly recordCoreLossCornerHz?: number;
  readonly playbackCoreLossCornerHz?: number;
  readonly trackIndex?: number;
  readonly calibration?: FostexX15TrackCalibrationParams;
}

const FOSTEX_X15_CORE_LOSS_ASYMPTOTE_LINEAR = 0.915; // Conservative -0.77 dB HF asymptote (strictly <= 0 dB, monotonic causal phase)
const FOSTEX_X15_MIN_ENGAGEMENT_ACTIVE = 0.001;
const FOSTEX_X15_MAX_CAL_TRIM_DB = 6;
const FOSTEX_X15_AZIMUTH_SHELF_HZ = 6300; // Matches service manual A-BEX SCC-377 6.3 kHz phase verification point

interface FirstOrderIirCoeffs {
  b0: number;
  b1: number;
  a1: number;
}

interface SecondOrderIirCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function clampCalTrimDb(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(-FOSTEX_X15_MAX_CAL_TRIM_DB, Math.min(FOSTEX_X15_MAX_CAL_TRIM_DB, value));
}

function dbToLinear(db: number): number {
  return db === 0 ? 1 : Math.pow(10, db / 20);
}

/**
 * Analytical physical Wallace gap-loss transfer magnitude:
 *   |H_Wallace(f)| = |sin(π g f / v) / (π g f / v)|
 */
export function evaluateFostexX15WallaceGapLoss(
  freqHz: number,
  gapMeters: number,
  velocityMetersPerSec: number
): number {
  if (freqHz <= 0 || gapMeters <= 0 || velocityMetersPerSec <= 0) return 1;
  const x = (Math.PI * gapMeters * freqHz) / velocityMetersPerSec;
  if (Math.abs(x) < 1e-6) return 1;
  return Math.abs(Math.sin(x) / x);
}

/**
 * Exact bilinear 1st-order pole-zero HF loss coefficients for:
 *   H(s) = (1 + gamma * s / wc) / (1 + s / wc)
 * Guarantees exact 0.00 dB DC gain, zero overshoot, and strictly monotonic causal phase lag.
 */
function fillFirstOrderPoleZeroCoeffs(
  sampleRate: number,
  cornerHz: number,
  gamma: number,
  out: FirstOrderIirCoeffs
): void {
  const safeSr = Math.max(8000, sampleRate);
  const safeFc = Math.max(200, Math.min(safeSr * 0.47, cornerHz));
  const k = Math.tan((Math.PI * safeFc) / safeSr);
  const denom = k + 1;
  out.b0 = (k + gamma) / denom;
  out.b1 = (k - gamma) / denom;
  out.a1 = (k - 1) / denom;
}

/**
 * Causal minimum-phase discrete approximation fitted to the physical Wallace
 * gap-loss curve |sinc(π g f / v)| at v = 0.047625 m/s (1⅞ ips) with zero added
 * latency and without inventing a 12.5 kHz brickwall cutoff on the head.
 */
function fillFostexX15WallaceCoeffs(
  sampleRate: number,
  effectiveNullHz: number,
  outBiquad: SecondOrderIirCoeffs,
  outShape: FirstOrderIirCoeffs
): void {
  const safeSr = Math.max(8000, sampleRate);
  const safeFnull = Math.max(400, effectiveNullHz);
  const ratio = safeFnull / safeSr;

  if (ratio < 0.485) {
    const kz = Math.tan((Math.PI * Math.max(250, safeFnull)) / safeSr);
    const kzSq = kz * kz;

    const fA = Math.min(safeSr * 0.14, safeFnull * 0.2);
    const fB = Math.min(safeSr * 0.32, safeFnull * 0.42);
    const uA = Math.tan((Math.PI * fA) / safeSr);
    const uB = Math.tan((Math.PI * fB) / safeSr);
    const xA = uA * uA;
    const xB = uB * uB;
    const sA = evaluateFostexX15WallaceGapLoss(fA, 1, safeFnull);
    const sB = evaluateFostexX15WallaceGapLoss(fB, 1, safeFnull);
    const numA = 1 - xA / kzSq;
    const numB = 1 - xB / kzSq;
    const dA = (numA * numA) / Math.max(1e-9, sA * sA);
    const dB = (numB * numB) / Math.max(1e-9, sB * sB);
    const slopeA = (dA - 1) / Math.max(1e-12, xA);
    const slopeB = (dB - 1) / Math.max(1e-12, xB);
    const c2 = (slopeB - slopeA) / Math.max(1e-12, xB - xA);
    const c1 = slopeA - c2 * xA;

    let k1: number;
    let q1: number;
    if (c2 > 1e-6 && c1 > -2 * Math.sqrt(c2) + 0.05) {
      const k1Sq = 1 / Math.sqrt(c2);
      k1 = Math.sqrt(k1Sq);
      const invQ1Sq = 2 + c1 * k1Sq;
      q1 = invQ1Sq > 0.25 ? 1 / Math.sqrt(invQ1Sq) : 0.65;
    } else {
      k1 = Math.tan((Math.PI * Math.max(150, safeFnull * 0.65)) / safeSr);
      q1 = 0.66;
    }

    const k1sq = k1 * k1;
    const d1a = 1 + k1 / q1 + k1sq;

    const invKzSq = 1 / kzSq;
    const rawB0 = 1 + invKzSq;
    const rawB1 = 2 - 2 * invKzSq;
    const dcScale = (4 * k1sq) / (rawB0 + rawB1 + rawB0);

    outBiquad.b0 = (rawB0 * dcScale) / d1a;
    outBiquad.b1 = (rawB1 * dcScale) / d1a;
    outBiquad.b2 = outBiquad.b0;
    outBiquad.a1 = (2 * (k1sq - 1)) / d1a;
    outBiquad.a2 = (1 - k1 / q1 + k1sq) / d1a;

    outShape.b0 = 1;
    outShape.b1 = 0;
    outShape.a1 = 0;
    return;
  }

  const fA = Math.min(safeSr * 0.18, safeFnull * 0.25);
  const fB = Math.min(safeSr * 0.41, safeFnull * 0.58);
  const uA = Math.tan((Math.PI * fA) / safeSr);
  const uB = Math.tan((Math.PI * fB) / safeSr);
  const uA2 = uA * uA;
  const uB2 = uB * uB;

  const sA = evaluateFostexX15WallaceGapLoss(fA, 1, safeFnull);
  const sB = evaluateFostexX15WallaceGapLoss(fB, 1, safeFnull);
  const dA = 1 - sA * sA;
  const dB = 1 - sB * sB;
  const denom = dB * uA2 - dA * uB2;
  const k2 = Math.abs(denom) > 1e-12 ? (uA2 * uB2 * (dA - dB)) / denom : 0;
  const g2 = k2 > 1e-8 ? 1 - (dB * (uB2 + k2)) / uB2 : -1;

  if (k2 > 1e-8 && g2 >= 0) {
    const k = Math.sqrt(k2);
    const gamma = Math.sqrt(g2);
    const pzDenom = k + 1;

    outBiquad.b0 = 1;
    outBiquad.b1 = 0;
    outBiquad.b2 = 0;
    outBiquad.a1 = 0;
    outBiquad.a2 = 0;

    outShape.b0 = (k + gamma) / pzDenom;
    outShape.b1 = (k - gamma) / pzDenom;
    outShape.a1 = (k - 1) / pzDenom;
    return;
  }

  const fC = Math.min(safeSr * 0.42, safeFnull * 0.56);
  const uC = Math.tan((Math.PI * fC) / safeSr);
  const sC = evaluateFostexX15WallaceGapLoss(fC, 1, safeFnull);
  const k1 = Math.max(0.45, uC * Math.pow(Math.max(1e-4, 1 / Math.max(1e-4, sC * sC) - 1), -0.25));
  const k1sq = k1 * k1;
  const q1 = 0.65;
  const d1a = 1 + k1 / q1 + k1sq;

  outBiquad.b0 = k1sq / d1a;
  outBiquad.b1 = (2 * k1sq) / d1a;
  outBiquad.b2 = outBiquad.b0;
  outBiquad.a1 = (2 * (k1sq - 1)) / d1a;
  outBiquad.a2 = (1 - k1 / q1 + k1sq) / d1a;

  outShape.b0 = 1;
  outShape.b1 = 0;
  outShape.a1 = 0;
}

/**
 * Isolated Record Head stage exclusively for the Fostex X-15 (1983) combined
 * 4-track Permalloy R/P head (P/N 8259 0010 00).
 *
 * Responsibilities (electrical-to-magnetic transfer into SparseTapeMedium):
 * - Nominal speed locked to 1⅞ ips (0.047625 m/s) unless dynamically modulated by transport/pitch.
 * - Exposes documented P/Ns: R/P 8259 0010 00, Erase 8259 0020 00, and 80 kHz bias reference.
 * - Unity 0 dB pass-through at DC and nominal low/mid frequencies.
 * - Causal first-order HF core/eddy-current transfer loss scaled by velocity & head contact.
 * - Bypasses cleanly when head is not engaged (engagement <= 0.001).
 * - Strictly zero heap allocations in realtime, pre-allocated filter states, scalar/block equivalence (< 1e-12).
 * - Does NOT duplicate MagneticTapeStage (70 µs EQ, saturation, hysteresis, bias, MOL/SOL) or Dolby B.
 * - Does NOT inject any 80 kHz bias oscillation into the audio path.
 */
export class FostexX15RecordHeadStage {
  public readonly machineId = 'fostex-x15' as const;
  public readonly partNumber: string = FOSTEX_X15_HEAD_PROFILE.partNumber.value;
  public readonly erasePartNumber: string = FOSTEX_X15_HEAD_PROFILE.erasePartNumber.value;
  public readonly biasOscillatorFrequencyHz: number =
    FOSTEX_X15_HEAD_PROFILE.biasOscillatorFrequencyHz.value;
  public readonly trackIndex: number;

  private readonly sampleRate: number;
  private readonly nominalSpeedMetersPerSec: number;
  private readonly prototypeGapMeters: number;
  private readonly nominalCornerHz: number;
  private readonly smoothCoeff: number;
  private readonly coeffScratch: FirstOrderIirCoeffs = { b0: 1, b1: 0, a1: 0 };

  private b0 = 1;
  private b1 = 0;
  private a1 = 0;
  private targetB0 = 1;
  private targetB1 = 0;
  private targetA1 = 0;
  private z1 = 0;
  private coeffsSettled = true;

  private lastCoreCornerHz = 0;
  private lastHeadEngagement = 1;
  private lastVelocity = 0;
  private lastSpacingLoss = -1;
  private lastShuttle = false;
  private lastAzimuthLossDb = 0;
  private bypassed = false;

  constructor(sampleRate: number, params?: FostexX15HeadStageParams) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.nominalSpeedMetersPerSec =
      params?.nominalSpeedMetersPerSec ?? FOSTEX_X15_HEAD_PROFILE.nominalSpeedMetersPerSec.value;
    const rawGap = params?.prototypeGapMeters;
    this.prototypeGapMeters =
      typeof rawGap === 'number' && Number.isFinite(rawGap) && rawGap > 0
        ? rawGap
        : FOSTEX_X15_HEAD_PROFILE.prototypeEffectiveGapMeters.value;
    this.nominalCornerHz =
      params?.recordCoreLossCornerHz ?? FOSTEX_X15_HEAD_PROFILE.recordCoreLossCornerHz.value;
    this.trackIndex =
      typeof params?.trackIndex === 'number' && Number.isFinite(params.trackIndex)
        ? Math.max(0, Math.min(3, Math.trunc(params.trackIndex)))
        : 0;
    this.smoothCoeff = scaleExpAlphaFrom48k(0.015, this.sampleRate);

    this.updateDynamicHeadGeometry(1, this.nominalSpeedMetersPerSec, 0, false, 0, true);
  }

  public updateDynamicHeadGeometry(
    headEngagement: number,
    velocityMetersPerSec: number,
    spacingLossSeverity = 0,
    isShuttle = false,
    azimuthLossDb = 0,
    immediate = false
  ): void {
    const safeEng = Math.max(0, Math.min(1, Number.isFinite(headEngagement) ? headEngagement : 0));
    const safeVel = Math.max(
      0.005,
      Number.isFinite(velocityMetersPerSec) ? velocityMetersPerSec : this.nominalSpeedMetersPerSec
    );
    const safeSpace = Math.max(
      0,
      Math.min(1, Number.isFinite(spacingLossSeverity) ? spacingLossSeverity : 0)
    );
    const safeAzimuth = Math.max(0, Math.min(12, Number.isFinite(azimuthLossDb) ? azimuthLossDb : 0));

    this.lastHeadEngagement = safeEng;
    this.bypassed = safeEng <= FOSTEX_X15_MIN_ENGAGEMENT_ACTIVE;

    if (
      !immediate &&
      Math.abs(safeVel - this.lastVelocity) < 0.00025 &&
      Math.abs(safeSpace - this.lastSpacingLoss) < 0.003 &&
      isShuttle === this.lastShuttle &&
      Math.abs(safeAzimuth - this.lastAzimuthLossDb) < 0.01
    ) {
      return;
    }

    this.lastVelocity = safeVel;
    this.lastSpacingLoss = safeSpace;
    this.lastShuttle = isShuttle;
    this.lastAzimuthLossDb = safeAzimuth;

    const velRatio = Math.max(0.25, Math.min(2.5, safeVel / this.nominalSpeedMetersPerSec));
    const spacingScale = Math.max(0.4, 1 - safeSpace * 0.45);
    const azimuthScale = Math.max(0.55, 1 - safeAzimuth * 0.03);
    const shuttleScale = isShuttle ? 0.65 : 1.0;

    const cornerHz = Math.max(
      2500,
      Math.min(
        this.sampleRate * 0.47,
        this.nominalCornerHz * velRatio * spacingScale * azimuthScale * shuttleScale
      )
    );

    if (immediate || Math.abs(cornerHz - this.lastCoreCornerHz) > 15) {
      this.lastCoreCornerHz = cornerHz;
      fillFirstOrderPoleZeroCoeffs(
        this.sampleRate,
        cornerHz,
        FOSTEX_X15_CORE_LOSS_ASYMPTOTE_LINEAR,
        this.coeffScratch
      );
      this.targetB0 = this.coeffScratch.b0;
      this.targetB1 = this.coeffScratch.b1;
      this.targetA1 = this.coeffScratch.a1;

      if (immediate) {
        this.b0 = this.targetB0;
        this.b1 = this.targetB1;
        this.a1 = this.targetA1;
        this.coeffsSettled = true;
      } else {
        this.coeffsSettled =
          this.b0 === this.targetB0 && this.b1 === this.targetB1 && this.a1 === this.targetA1;
      }
    }
  }

  public getEffectiveCoreLossCornerHz(): number {
    return this.lastCoreCornerHz;
  }

  public getNominalSpeedMetersPerSec(): number {
    return this.nominalSpeedMetersPerSec;
  }

  public getPrototypeGapMeters(): number {
    return this.prototypeGapMeters;
  }

  public getSampleRate(): number {
    return this.sampleRate;
  }

  public getHeadEngagement(): number {
    return this.lastHeadEngagement;
  }

  public isEngaged(): boolean {
    return !this.bypassed;
  }

  public isBypassed(): boolean {
    return this.bypassed;
  }

  public reset(): void {
    this.z1 = 0;
  }

  private stepCoeffSmoothing(): void {
    const c = this.smoothCoeff;
    const db0 = this.targetB0 - this.b0;
    const db1 = this.targetB1 - this.b1;
    const da1 = this.targetA1 - this.a1;
    if (Math.abs(db0) < 1e-13 && Math.abs(db1) < 1e-13 && Math.abs(da1) < 1e-13) {
      this.b0 = this.targetB0;
      this.b1 = this.targetB1;
      this.a1 = this.targetA1;
      this.coeffsSettled = true;
    } else {
      this.b0 += db0 * c;
      this.b1 += db1 * c;
      this.a1 += da1 * c;
    }
  }

  public processRecordSample(x: number): number {
    if (this.bypassed) return x;
    if (!this.coeffsSettled) {
      this.stepCoeffSmoothing();
    }
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y;
    return y;
  }

  public processRecordBlock(
    src: Float32Array | Float64Array,
    dst: Float32Array | Float64Array,
    count: number,
    offset = 0
  ): void {
    if (count <= 0) return;
    const end = offset + count;
    if (this.bypassed) {
      if (src !== dst) {
        for (let i = offset; i < end; i++) {
          dst[i] = src[i];
        }
      }
      return;
    }

    let i = offset;
    if (!this.coeffsSettled) {
      while (i < end && !this.coeffsSettled) {
        this.stepCoeffSmoothing();
        const x = src[i];
        const y = this.b0 * x + this.z1;
        this.z1 = this.b1 * x - this.a1 * y;
        dst[i] = y;
        i++;
      }
    }

    if (i < end) {
      const b0 = this.b0;
      const b1 = this.b1;
      const a1 = this.a1;
      let z1 = this.z1;
      for (; i < end; i++) {
        const x = src[i];
        const y = b0 * x + z1;
        z1 = b1 * x - a1 * y;
        dst[i] = y;
      }
      this.z1 = z1;
    }
  }

  public processRecordBlockInPlace(
    buffer: Float32Array | Float64Array,
    count: number,
    offset = 0
  ): void {
    this.processRecordBlock(buffer, buffer, count, offset);
  }
}

/**
 * Isolated Playback Head stage exclusively for the Fostex X-15 (1983) combined
 * 4-track Permalloy R/P head (P/N 8259 0010 00).
 *
 * Responsibilities (magnetic-to-electrical recovery off SparseTapeMedium):
 * - Physical Wallace gap-loss model |sinc(π g f / v)| evaluated at exact 1⅞ ips (0.047625 m/s)
 *   using configurable prototypeEffectiveGapMeters (real physical gap remains PENDING).
 * - Causal first-order HF core/eddy-current recovery loss with monotonic phase lag.
 * - Dynamic azimuth tilt centered at 6.3 kHz (matching A-BEX SCC-377 Lissajous phase check).
 * - Optional LF contour filter (neutral 0 dB bypass by default while isolatedHeadBump is PENDING).
 * - Independent per-track playback calibration trims around the manual's four verification points:
 *   63 Hz, 400 Hz, 6.3 kHz, and 10 kHz (completely bypassed when all trims are 0 dB).
 * - Zero artificial 12.5 kHz brickwall cutoff; zero Dolby B processing inside the head.
 * - Zero heap allocations in realtime, exact scalar/block equivalence (< 1e-12).
 */
export class FostexX15PlaybackHeadStage {
  public readonly machineId = 'fostex-x15' as const;
  public readonly partNumber: string = FOSTEX_X15_HEAD_PROFILE.partNumber.value;
  public readonly erasePartNumber: string = FOSTEX_X15_HEAD_PROFILE.erasePartNumber.value;
  public readonly biasOscillatorFrequencyHz: number =
    FOSTEX_X15_HEAD_PROFILE.biasOscillatorFrequencyHz.value;
  public readonly trackIndex: number;

  private readonly sampleRate: number;
  private readonly nominalSpeedMetersPerSec: number;
  private readonly prototypeGapMeters: number;
  private readonly headBumpFreqHz: number;
  private readonly headBumpGainDb: number;
  private readonly headBumpQ: number;
  private readonly headBumpActive: boolean;
  private readonly nominalAzimuthLossDb: number;
  private readonly azimuthSensitivityScale: number;
  private readonly nominalCoreLossCornerHz: number;
  private readonly smoothCoeff: number;

  private readonly headBumpFilter: BiquadFilter;
  private readonly azimuthTilt: BiquadFilter;

  // Independent per-track calibration trims matching service manual verification points (63 / 400 / 6300 / 10000 Hz)
  private readonly calLow63Filter: BiquadFilter;
  private readonly calHf6k3Filter: BiquadFilter;
  private readonly calHf10kFilter: BiquadFilter;
  private calLow63Db = 0;
  private calMid400Db = 0;
  private calHf6k3Db = 0;
  private calHf10kDb = 0;
  private calMid400Gain = 1;
  private calLow63Active = false;
  private calHf6k3Active = false;
  private calHf10kActive = false;
  private calAnyActive = false;

  private readonly wallaceBiquadScratch: SecondOrderIirCoeffs = {
    b0: 1,
    b1: 0,
    b2: 0,
    a1: 0,
    a2: 0,
  };
  private readonly wallaceShapeScratch: FirstOrderIirCoeffs = { b0: 1, b1: 0, a1: 0 };
  private readonly coreCoeffScratch: FirstOrderIirCoeffs = { b0: 1, b1: 0, a1: 0 };

  private wb0 = 1;
  private wb1 = 0;
  private wb2 = 0;
  private wa1 = 0;
  private wa2 = 0;
  private targetWb0 = 1;
  private targetWb1 = 0;
  private targetWb2 = 0;
  private targetWa1 = 0;
  private targetWa2 = 0;
  private wz1 = 0;
  private wz2 = 0;

  private wsB0 = 1;
  private wsB1 = 0;
  private wsA1 = 0;
  private targetWsB0 = 1;
  private targetWsB1 = 0;
  private targetWsA1 = 0;
  private wsZ1 = 0;

  private coreB0 = 1;
  private coreB1 = 0;
  private coreA1 = 0;
  private targetCoreB0 = 1;
  private targetCoreB1 = 0;
  private targetCoreA1 = 0;
  private coreZ1 = 0;

  private coeffsSettled = true;
  private lastHeadEngagement = 1;
  private lastVelocity = 0;
  private lastSpacingLoss = -1;
  private lastShuttle = false;
  private lastAzimuthLossDb = -1;
  private lastEffectiveGapNullHz = 0;
  private lastEffectiveGapCutoffHz = 0;
  private lastCoreCornerHz = 0;
  private bypassed = false;

  constructor(sampleRate: number, params?: FostexX15HeadStageParams) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.nominalSpeedMetersPerSec =
      params?.nominalSpeedMetersPerSec ?? FOSTEX_X15_HEAD_PROFILE.nominalSpeedMetersPerSec.value;
    const rawGap = params?.prototypeGapMeters;
    this.prototypeGapMeters =
      typeof rawGap === 'number' && Number.isFinite(rawGap) && rawGap > 0
        ? rawGap
        : FOSTEX_X15_HEAD_PROFILE.prototypeEffectiveGapMeters.value;
    this.headBumpFreqHz =
      params?.headBumpFreqHz ?? FOSTEX_X15_HEAD_PROFILE.headBumpFreqHz.value;
    this.headBumpGainDb =
      params?.headBumpGainDb ?? FOSTEX_X15_HEAD_PROFILE.headBumpGainDb.value;
    this.headBumpQ = params?.headBumpQ ?? FOSTEX_X15_HEAD_PROFILE.headBumpQ.value;
    this.headBumpActive = Math.abs(this.headBumpGainDb) > 1e-4;
    this.nominalAzimuthLossDb =
      params?.nominalAzimuthLossDb ?? FOSTEX_X15_HEAD_PROFILE.nominalAzimuthLossDb.value;
    this.azimuthSensitivityScale =
      params?.azimuthSensitivityScale ?? FOSTEX_X15_HEAD_PROFILE.azimuthSensitivityScale.value;
    this.nominalCoreLossCornerHz =
      params?.playbackCoreLossCornerHz ?? FOSTEX_X15_HEAD_PROFILE.playbackCoreLossCornerHz.value;
    this.trackIndex =
      typeof params?.trackIndex === 'number' && Number.isFinite(params.trackIndex)
        ? Math.max(0, Math.min(3, Math.trunc(params.trackIndex)))
        : 0;
    this.smoothCoeff = scaleExpAlphaFrom48k(0.015, this.sampleRate);

    this.headBumpFilter = new BiquadFilter(this.sampleRate);
    this.headBumpFilter.setParameters(
      'peaking',
      this.headBumpFreqHz,
      this.headBumpQ,
      this.headBumpGainDb,
      true
    );

    this.azimuthTilt = new BiquadFilter(this.sampleRate);
    this.azimuthTilt.setParameters(
      'highshelf',
      FOSTEX_X15_AZIMUTH_SHELF_HZ,
      0.707,
      -this.nominalAzimuthLossDb,
      true
    );

    this.calLow63Filter = new BiquadFilter(this.sampleRate);
    this.calLow63Filter.setParameters('lowshelf', 63, 0.707, 0, true);
    this.calHf6k3Filter = new BiquadFilter(this.sampleRate);
    this.calHf6k3Filter.setParameters('peaking', 6300, 1.4, 0, true);
    this.calHf10kFilter = new BiquadFilter(this.sampleRate);
    this.calHf10kFilter.setParameters('highshelf', 10000, 0.707, 0, true);

    if (params?.calibration) {
      this.setTrackCalibration(params.calibration, true);
    }

    this.updateDynamicHeadGeometry(1, this.nominalSpeedMetersPerSec, 0, false, 0, true);
  }

  public setTrackCalibration(calibration: FostexX15TrackCalibrationParams, immediate = true): void {
    const low63 = clampCalTrimDb(calibration.lowTrim63HzDb);
    const mid400 = clampCalTrimDb(calibration.midRef400HzTrimDb);
    const hf6k3 = clampCalTrimDb(calibration.hf6k3TrimDb);
    const hf10k = clampCalTrimDb(calibration.hf10kTrimDb);

    this.calLow63Db = low63;
    this.calMid400Db = mid400;
    this.calHf6k3Db = hf6k3;
    this.calHf10kDb = hf10k;
    this.calMid400Gain = dbToLinear(mid400);

    this.calLow63Active = Math.abs(low63) > 1e-4;
    this.calHf6k3Active = Math.abs(hf6k3) > 1e-4;
    this.calHf10kActive = Math.abs(hf10k) > 1e-4;
    this.calAnyActive =
      this.calLow63Active ||
      Math.abs(mid400) > 1e-4 ||
      this.calHf6k3Active ||
      this.calHf10kActive;

    this.calLow63Filter.setParameters('lowshelf', 63, 0.707, low63, immediate);
    this.calHf6k3Filter.setParameters('peaking', 6300, 1.4, hf6k3, immediate);
    this.calHf10kFilter.setParameters('highshelf', 10000, 0.707, hf10k, immediate);
  }

  public getTrackCalibration(): Readonly<Required<FostexX15TrackCalibrationParams>> {
    return {
      lowTrim63HzDb: this.calLow63Db,
      midRef400HzTrimDb: this.calMid400Db,
      hf6k3TrimDb: this.calHf6k3Db,
      hf10kTrimDb: this.calHf10kDb,
    };
  }

  public updateDynamicHeadGeometry(
    headEngagement: number,
    velocityMetersPerSec: number,
    spacingLossSeverity = 0,
    isShuttle = false,
    azimuthLossDb = 0,
    immediate = false
  ): void {
    const safeEng = Math.max(0, Math.min(1, Number.isFinite(headEngagement) ? headEngagement : 0));
    const safeVel = Math.max(
      0.005,
      Number.isFinite(velocityMetersPerSec) ? velocityMetersPerSec : this.nominalSpeedMetersPerSec
    );
    const safeSpace = Math.max(
      0,
      Math.min(1, Number.isFinite(spacingLossSeverity) ? spacingLossSeverity : 0)
    );
    const safeAzimuth = Math.max(0, Math.min(12, Number.isFinite(azimuthLossDb) ? azimuthLossDb : 0));

    this.lastHeadEngagement = safeEng;
    this.bypassed = safeEng <= FOSTEX_X15_MIN_ENGAGEMENT_ACTIVE;

    const totalAzimuthLoss = Math.min(
      14,
      this.nominalAzimuthLossDb + safeAzimuth * this.azimuthSensitivityScale
    );
    const azimuthChanged = Math.abs(totalAzimuthLoss - this.lastAzimuthLossDb) > 0.015;
    const geomChanged =
      Math.abs(safeVel - this.lastVelocity) > 0.00025 ||
      Math.abs(safeSpace - this.lastSpacingLoss) > 0.003 ||
      isShuttle !== this.lastShuttle;

    if (!immediate && !geomChanged && !azimuthChanged) {
      return;
    }

    this.lastVelocity = safeVel;
    this.lastSpacingLoss = safeSpace;
    this.lastShuttle = isShuttle;

    if (immediate || geomChanged) {
      const gapLift =
        1 + (1 - safeEng) * 2.2 + safeSpace * 2.4 + (isShuttle ? 1.05 : 0);
      const effectiveGapMeters = this.prototypeGapMeters * gapLift;
      const effectiveNullHz = safeVel / Math.max(1e-7, effectiveGapMeters);
      const effectiveCutoffHz = Math.max(
        400,
        Math.min(this.sampleRate * 0.48, effectiveNullHz * 0.443)
      );

      if (immediate || Math.abs(effectiveNullHz - this.lastEffectiveGapNullHz) > 25) {
        this.lastEffectiveGapNullHz = effectiveNullHz;
        this.lastEffectiveGapCutoffHz = effectiveCutoffHz;
        fillFostexX15WallaceCoeffs(
          this.sampleRate,
          effectiveNullHz,
          this.wallaceBiquadScratch,
          this.wallaceShapeScratch
        );
        this.targetWb0 = this.wallaceBiquadScratch.b0;
        this.targetWb1 = this.wallaceBiquadScratch.b1;
        this.targetWb2 = this.wallaceBiquadScratch.b2;
        this.targetWa1 = this.wallaceBiquadScratch.a1;
        this.targetWa2 = this.wallaceBiquadScratch.a2;

        this.targetWsB0 = this.wallaceShapeScratch.b0;
        this.targetWsB1 = this.wallaceShapeScratch.b1;
        this.targetWsA1 = this.wallaceShapeScratch.a1;
      }

      const velRatio = Math.max(0.25, Math.min(2.5, safeVel / this.nominalSpeedMetersPerSec));
      const spacingScale = Math.max(0.4, 1 - safeSpace * 0.42);
      const shuttleScale = isShuttle ? 0.65 : 1.0;
      const coreCorner = Math.max(
        2500,
        Math.min(
          this.sampleRate * 0.47,
          this.nominalCoreLossCornerHz * velRatio * spacingScale * shuttleScale
        )
      );
      if (immediate || Math.abs(coreCorner - this.lastCoreCornerHz) > 20) {
        this.lastCoreCornerHz = coreCorner;
        fillFirstOrderPoleZeroCoeffs(
          this.sampleRate,
          coreCorner,
          FOSTEX_X15_CORE_LOSS_ASYMPTOTE_LINEAR,
          this.coreCoeffScratch
        );
        this.targetCoreB0 = this.coreCoeffScratch.b0;
        this.targetCoreB1 = this.coreCoeffScratch.b1;
        this.targetCoreA1 = this.coreCoeffScratch.a1;
      }

      if (immediate) {
        this.wb0 = this.targetWb0;
        this.wb1 = this.targetWb1;
        this.wb2 = this.targetWb2;
        this.wa1 = this.targetWa1;
        this.wa2 = this.targetWa2;
        this.wsB0 = this.targetWsB0;
        this.wsB1 = this.targetWsB1;
        this.wsA1 = this.targetWsA1;
        this.coreB0 = this.targetCoreB0;
        this.coreB1 = this.targetCoreB1;
        this.coreA1 = this.targetCoreA1;
        this.coeffsSettled = true;
      } else {
        this.coeffsSettled =
          this.wb0 === this.targetWb0 &&
          this.wb1 === this.targetWb1 &&
          this.wb2 === this.targetWb2 &&
          this.wa1 === this.targetWa1 &&
          this.wa2 === this.targetWa2 &&
          this.wsB0 === this.targetWsB0 &&
          this.wsB1 === this.targetWsB1 &&
          this.wsA1 === this.targetWsA1 &&
          this.coreB0 === this.targetCoreB0 &&
          this.coreB1 === this.targetCoreB1 &&
          this.coreA1 === this.targetCoreA1;
      }
    }

    if (immediate || azimuthChanged) {
      this.lastAzimuthLossDb = totalAzimuthLoss;
      this.azimuthTilt.setParameters(
        'highshelf',
        FOSTEX_X15_AZIMUTH_SHELF_HZ,
        0.707,
        -totalAzimuthLoss,
        immediate
      );
    }
  }

  public getEffectiveGapCutoffHz(): number {
    return this.lastEffectiveGapCutoffHz;
  }

  public getEffectiveGapNullHz(): number {
    return this.lastEffectiveGapNullHz;
  }

  public getEffectiveCoreLossCornerHz(): number {
    return this.lastCoreCornerHz;
  }

  public getEffectiveAzimuthLossDb(): number {
    return this.lastAzimuthLossDb;
  }

  public getNominalSpeedMetersPerSec(): number {
    return this.nominalSpeedMetersPerSec;
  }

  public getPrototypeGapMeters(): number {
    return this.prototypeGapMeters;
  }

  public getSampleRate(): number {
    return this.sampleRate;
  }

  public getHeadEngagement(): number {
    return this.lastHeadEngagement;
  }

  public isEngaged(): boolean {
    return !this.bypassed;
  }

  public isBypassed(): boolean {
    return this.bypassed;
  }

  public reset(): void {
    this.headBumpFilter.resetState();
    this.azimuthTilt.resetState();
    this.calLow63Filter.resetState();
    this.calHf6k3Filter.resetState();
    this.calHf10kFilter.resetState();
    this.wz1 = 0;
    this.wz2 = 0;
    this.wsZ1 = 0;
    this.coreZ1 = 0;
  }

  private stepCoeffSmoothing(): void {
    const c = this.smoothCoeff;
    const dwb0 = this.targetWb0 - this.wb0;
    const dwb1 = this.targetWb1 - this.wb1;
    const dwb2 = this.targetWb2 - this.wb2;
    const dwa1 = this.targetWa1 - this.wa1;
    const dwa2 = this.targetWa2 - this.wa2;
    const dwsb0 = this.targetWsB0 - this.wsB0;
    const dwsb1 = this.targetWsB1 - this.wsB1;
    const dwsa1 = this.targetWsA1 - this.wsA1;
    const dcb0 = this.targetCoreB0 - this.coreB0;
    const dcb1 = this.targetCoreB1 - this.coreB1;
    const dca1 = this.targetCoreA1 - this.coreA1;

    if (
      Math.abs(dwb0) < 1e-13 &&
      Math.abs(dwb1) < 1e-13 &&
      Math.abs(dwb2) < 1e-13 &&
      Math.abs(dwa1) < 1e-13 &&
      Math.abs(dwa2) < 1e-13 &&
      Math.abs(dwsb0) < 1e-13 &&
      Math.abs(dwsb1) < 1e-13 &&
      Math.abs(dwsa1) < 1e-13 &&
      Math.abs(dcb0) < 1e-13 &&
      Math.abs(dcb1) < 1e-13 &&
      Math.abs(dca1) < 1e-13
    ) {
      this.wb0 = this.targetWb0;
      this.wb1 = this.targetWb1;
      this.wb2 = this.targetWb2;
      this.wa1 = this.targetWa1;
      this.wa2 = this.targetWa2;
      this.wsB0 = this.targetWsB0;
      this.wsB1 = this.targetWsB1;
      this.wsA1 = this.targetWsA1;
      this.coreB0 = this.targetCoreB0;
      this.coreB1 = this.targetCoreB1;
      this.coreA1 = this.targetCoreA1;
      this.coeffsSettled = true;
    } else {
      this.wb0 += dwb0 * c;
      this.wb1 += dwb1 * c;
      this.wb2 += dwb2 * c;
      this.wa1 += dwa1 * c;
      this.wa2 += dwa2 * c;
      this.wsB0 += dwsb0 * c;
      this.wsB1 += dwsb1 * c;
      this.wsA1 += dwsa1 * c;
      this.coreB0 += dcb0 * c;
      this.coreB1 += dcb1 * c;
      this.coreA1 += dca1 * c;
    }
  }

  public processPlaybackSample(x: number): number {
    if (this.bypassed) return x;
    if (!this.coeffsSettled) {
      this.stepCoeffSmoothing();
    }

    const bumped = this.headBumpActive ? this.headBumpFilter.processSample(x) : x;

    const w2Out = this.wb0 * bumped + this.wz1;
    this.wz1 = this.wb1 * bumped - this.wa1 * w2Out + this.wz2;
    this.wz2 = this.wb2 * bumped - this.wa2 * w2Out;

    const wShapeOut = this.wsB0 * w2Out + this.wsZ1;
    this.wsZ1 = this.wsB1 * w2Out - this.wsA1 * wShapeOut;

    const coreOut = this.coreB0 * wShapeOut + this.coreZ1;
    this.coreZ1 = this.coreB1 * wShapeOut - this.coreA1 * coreOut;

    let y = this.azimuthTilt.processSample(coreOut);

    if (this.calAnyActive) {
      if (this.calMid400Gain !== 1) y *= this.calMid400Gain;
      if (this.calLow63Active) y = this.calLow63Filter.processSample(y);
      if (this.calHf6k3Active) y = this.calHf6k3Filter.processSample(y);
      if (this.calHf10kActive) y = this.calHf10kFilter.processSample(y);
    }

    return y;
  }

  public processPlaybackBlock(
    buffer: Float32Array | Float64Array,
    count: number,
    offset = 0
  ): void {
    if (count <= 0 || this.bypassed) return;

    const end = offset + count;
    let i = offset;
    const bumpActive = this.headBumpActive;
    const calAny = this.calAnyActive;
    const calMidGain = this.calMid400Gain;
    const calLowActive = this.calLow63Active;
    const cal6k3Active = this.calHf6k3Active;
    const cal10kActive = this.calHf10kActive;

    // Single-pass float64 chain per sample guarantees exact scalar/block parity (< 1e-12)
    // even when operating in-place on Float32Array buffers, with zero heap allocations.
    if (!this.coeffsSettled) {
      while (i < end && !this.coeffsSettled) {
        this.stepCoeffSmoothing();
        const x = buffer[i];
        const bumped = bumpActive ? this.headBumpFilter.processSample(x) : x;

        const w2Out = this.wb0 * bumped + this.wz1;
        this.wz1 = this.wb1 * bumped - this.wa1 * w2Out + this.wz2;
        this.wz2 = this.wb2 * bumped - this.wa2 * w2Out;

        const wShapeOut = this.wsB0 * w2Out + this.wsZ1;
        this.wsZ1 = this.wsB1 * w2Out - this.wsA1 * wShapeOut;

        const coreOut = this.coreB0 * wShapeOut + this.coreZ1;
        this.coreZ1 = this.coreB1 * wShapeOut - this.coreA1 * coreOut;

        let y = this.azimuthTilt.processSample(coreOut);
        if (calAny) {
          if (calMidGain !== 1) y *= calMidGain;
          if (calLowActive) y = this.calLow63Filter.processSample(y);
          if (cal6k3Active) y = this.calHf6k3Filter.processSample(y);
          if (cal10kActive) y = this.calHf10kFilter.processSample(y);
        }
        buffer[i] = y;
        i++;
      }
    }

    if (i < end) {
      const wb0 = this.wb0;
      const wb1 = this.wb1;
      const wb2 = this.wb2;
      const wa1 = this.wa1;
      const wa2 = this.wa2;
      let wz1 = this.wz1;
      let wz2 = this.wz2;

      const wsB0 = this.wsB0;
      const wsB1 = this.wsB1;
      const wsA1 = this.wsA1;
      let wsZ1 = this.wsZ1;

      const cb0 = this.coreB0;
      const cb1 = this.coreB1;
      const ca1 = this.coreA1;
      let cz1 = this.coreZ1;

      for (; i < end; i++) {
        const x = buffer[i];
        const bumped = bumpActive ? this.headBumpFilter.processSample(x) : x;

        const w2Out = wb0 * bumped + wz1;
        wz1 = wb1 * bumped - wa1 * w2Out + wz2;
        wz2 = wb2 * bumped - wa2 * w2Out;

        const wShapeOut = wsB0 * w2Out + wsZ1;
        wsZ1 = wsB1 * w2Out - wsA1 * wShapeOut;

        const coreOut = cb0 * wShapeOut + cz1;
        cz1 = cb1 * wShapeOut - ca1 * coreOut;

        let y = this.azimuthTilt.processSample(coreOut);
        if (calAny) {
          if (calMidGain !== 1) y *= calMidGain;
          if (calLowActive) y = this.calLow63Filter.processSample(y);
          if (cal6k3Active) y = this.calHf6k3Filter.processSample(y);
          if (cal10kActive) y = this.calHf10kFilter.processSample(y);
        }
        buffer[i] = y;
      }

      this.wz1 = wz1;
      this.wz2 = wz2;
      this.wsZ1 = wsZ1;
      this.coreZ1 = cz1;
    }
  }

  public processPlaybackBlockOut(
    src: Float32Array | Float64Array,
    dst: Float32Array | Float64Array,
    count: number,
    offset = 0
  ): void {
    if (count <= 0) return;
    if (src !== dst) {
      const end = offset + count;
      for (let i = offset; i < end; i++) {
        dst[i] = src[i];
      }
    }
    this.processPlaybackBlock(dst, count, offset);
  }
}
