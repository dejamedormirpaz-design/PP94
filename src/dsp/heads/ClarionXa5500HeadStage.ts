import { scaleExpAlphaFrom48k } from '../../audio/AudioStandard';
import { CalibratedParam, param } from '../../machines/Machine';
import type { Xa5500TapeSelector } from '../../machines/clarion5500/Clarion5500Types';
import { BiquadFilter } from '../filters/BiquadFilter';
import type { TapeFormulationId } from '../tape/TapeProfiles';

/**
 * Explicitly reserved non-inheritance declaration confirming that the
 * **Clarion XA-5500 (1983)** stereo cassette deck head profile is strictly
 * isolated from both the **Clarion XA-5600A (1984)** later revision and the
 * **Clarion XD-5500 (1983)** 4-track recorder.
 */
export interface ClarionXa5500IsolationBoundary {
  readonly moduleId: 'clarion-xa5500-stereo-deck';
  readonly inheritsXa5600aSpecs: false;
  readonly inheritsXd5500HeadProfile: false;
  readonly sendustConfirmedForXa5500: false;
  readonly note: string;
}

export const CLARION_XA5500_ISOLATION_BOUNDARY: ClarionXa5500IsolationBoundary = {
  moduleId: 'clarion-xa5500-stereo-deck',
  inheritsXa5600aSpecs: false,
  inheritsXd5500HeadProfile: false,
  sendustConfirmedForXa5500: false,
  note: 'El perfil magnético del deck estéreo Clarion XA-5500 (1983) es completamente independiente: no hereda material Sendust ni componentes del XA-5600A (1984), ni el cabezal/parámetros del grabador multipista XD-5500 (1983).',
};

export interface ClarionXa5500SpeedCalibration {
  readonly recEqCurveRef: string | null;
  readonly playbackEqCurveRef: string | null;
  readonly biasCurrentAmps: number | null;
  readonly referenceFluxNwPerM: number | null;
}

/**
 * Independent tape-selector profile for each of the four documented tape types
 * on the Clarion XA-5500 (1983) stereo cassette deck:
 * - Normal (IEC Type I ferric)
 * - FeCr (IEC Type III ferrichrome)
 * - CrO₂ (IEC Type II chrome)
 * - Metal (IEC Type IV metal particle)
 *
 * Original Clarion XA-5500 bias currents, REC EQ curves, PLAYBACK EQ curves,
 * and speed-specific calibrations remain strictly PENDING (null).
 * Operational simulation relies on shared C.A.S.E. `TAPE_PROFILES` approximations,
 * explicitly labeled as APPROXIMATION (never as verified Clarion specifications).
 */
export interface ClarionXa5500TapeSelectorProfile {
  readonly selector: Xa5500TapeSelector;
  readonly label: string;
  readonly iecType: 'I' | 'II' | 'III' | 'IV';
  readonly sharedFallbackFormulationId: CalibratedParam<TapeFormulationId>;
  readonly nominalEqReferenceMicroseconds: CalibratedParam<70 | 120>;
  readonly approximateBiasOffsetNormalized: CalibratedParam<number>;
  // Original Clarion XA-5500 calibration parameters — strictly PENDING (null)
  readonly originalBiasCurrentAmps: CalibratedParam<number | null>;
  readonly originalRecordEqCurve: CalibratedParam<string | null>;
  readonly originalPlaybackEqCurve: CalibratedParam<string | null>;
  readonly calibrationAt1875Ips: CalibratedParam<ClarionXa5500SpeedCalibration | null>;
  readonly calibrationAt375Ips: CalibratedParam<ClarionXa5500SpeedCalibration | null>;
}

const SHARED_TAPE_NOTE =
  'Aproximación heredada de la infraestructura compartida de C.A.S.E. (TAPE_PROFILES); no es una calibración original verificada del Clarion XA-5500.';

export const CLARION_XA5500_TAPE_PROFILES: Record<
  Xa5500TapeSelector,
  ClarionXa5500TapeSelectorProfile
> = {
  normal: {
    selector: 'normal',
    label: 'Normal (Type I · Ferric)',
    iecType: 'I',
    sharedFallbackFormulationId: param('tdk-d', 'APPROXIMATION', SHARED_TAPE_NOTE),
    nominalEqReferenceMicroseconds: param(
      120,
      'APPROXIMATION',
      'Constante estándar IEC Type I (120 µs) usada como referencia operativa; curva original del XA-5500 PENDING'
    ),
    approximateBiasOffsetNormalized: param(
      0.32,
      'APPROXIMATION',
      'Punto operativo alineado con TDK D en TAPE_PROFILES compartido (no es corriente de bias original de Clarion)'
    ),
    originalBiasCurrentAmps: param<number | null>(
      null,
      'PENDING',
      'Corriente original de bias del Clarion XA-5500 para Normal (Type I) no documentada'
    ),
    originalRecordEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de REC EQ del Clarion XA-5500 para Normal pendiente de manual de servicio'
    ),
    originalPlaybackEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de PLAYBACK EQ del Clarion XA-5500 para Normal pendiente de manual de servicio'
    ),
    calibrationAt1875Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para Normal @ 1⅞ ips pendiente de documentación primaria'
    ),
    calibrationAt375Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para Normal @ 3¾ ips pendiente de documentación primaria'
    ),
  },
  fecr: {
    selector: 'fecr',
    label: 'FeCr (Type III · Ferrichrome)',
    iecType: 'III',
    sharedFallbackFormulationId: param('sony-fecr', 'APPROXIMATION', SHARED_TAPE_NOTE),
    nominalEqReferenceMicroseconds: param(
      70,
      'APPROXIMATION',
      'Constante estándar IEC Type III FeCr (70 µs) usada como referencia operativa; curva original del XA-5500 PENDING'
    ),
    approximateBiasOffsetNormalized: param(
      0.42,
      'APPROXIMATION',
      'Punto operativo alineado con Sony FeCr en TAPE_PROFILES compartido (no es corriente de bias original de Clarion)'
    ),
    originalBiasCurrentAmps: param<number | null>(
      null,
      'PENDING',
      'Corriente original de bias del Clarion XA-5500 para FeCr (Type III) no documentada'
    ),
    originalRecordEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de REC EQ del Clarion XA-5500 para FeCr pendiente de manual de servicio'
    ),
    originalPlaybackEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de PLAYBACK EQ del Clarion XA-5500 para FeCr pendiente de manual de servicio'
    ),
    calibrationAt1875Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para FeCr @ 1⅞ ips pendiente de documentación primaria'
    ),
    calibrationAt375Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para FeCr @ 3¾ ips pendiente de documentación primaria'
    ),
  },
  cro2: {
    selector: 'cro2',
    label: 'CrO₂ (Type II · Chrome)',
    iecType: 'II',
    sharedFallbackFormulationId: param('tdk-sa', 'APPROXIMATION', SHARED_TAPE_NOTE),
    nominalEqReferenceMicroseconds: param(
      70,
      'APPROXIMATION',
      'Constante estándar IEC Type II CrO₂ (70 µs) usada como referencia operativa; curva original del XA-5500 PENDING'
    ),
    approximateBiasOffsetNormalized: param(
      0.5,
      'APPROXIMATION',
      'Punto operativo alineado con TDK SA en TAPE_PROFILES compartido (no es corriente de bias original de Clarion)'
    ),
    originalBiasCurrentAmps: param<number | null>(
      null,
      'PENDING',
      'Corriente original de bias del Clarion XA-5500 para CrO₂ (Type II) no documentada'
    ),
    originalRecordEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de REC EQ del Clarion XA-5500 para CrO₂ pendiente de manual de servicio'
    ),
    originalPlaybackEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de PLAYBACK EQ del Clarion XA-5500 para CrO₂ pendiente de manual de servicio'
    ),
    calibrationAt1875Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para CrO₂ @ 1⅞ ips pendiente de documentación primaria'
    ),
    calibrationAt375Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para CrO₂ @ 3¾ ips pendiente de documentación primaria'
    ),
  },
  metal: {
    selector: 'metal',
    label: 'Metal (Type IV · Metal Particle)',
    iecType: 'IV',
    sharedFallbackFormulationId: param('tdk-ma', 'APPROXIMATION', SHARED_TAPE_NOTE),
    nominalEqReferenceMicroseconds: param(
      70,
      'APPROXIMATION',
      'Constante estándar IEC Type IV Metal (70 µs) usada como referencia operativa; curva original del XA-5500 PENDING'
    ),
    approximateBiasOffsetNormalized: param(
      0.76,
      'APPROXIMATION',
      'Punto operativo alineado con TDK MA en TAPE_PROFILES compartido (no es corriente de bias original de Clarion)'
    ),
    originalBiasCurrentAmps: param<number | null>(
      null,
      'PENDING',
      'Corriente original de bias del Clarion XA-5500 para Metal (Type IV) no documentada'
    ),
    originalRecordEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de REC EQ del Clarion XA-5500 para Metal pendiente de manual de servicio'
    ),
    originalPlaybackEqCurve: param<string | null>(
      null,
      'PENDING',
      'Curva original de PLAYBACK EQ del Clarion XA-5500 para Metal pendiente de manual de servicio'
    ),
    calibrationAt1875Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para Metal @ 1⅞ ips pendiente de documentación primaria'
    ),
    calibrationAt375Ips: param<ClarionXa5500SpeedCalibration | null>(
      null,
      'PENDING',
      'Calibración específica para Metal @ 3¾ ips pendiente de documentación primaria'
    ),
  },
};

/**
 * Calibrated physical, historical, and electroacoustic profile for the
 * **Clarion XA-5500 (1983)** integrated stereo cassette deck magnetic head system.
 *
 * Strictly separates:
 * - VERIFIED documentary facts from 1983 press (E&MM June 1983, OTT Jan 1983, E&MM May 1983 ad)
 * - PENDING unknown OEM/material/gap/bias/EQ/speed-calibration parameters (strictly null)
 * - NOT_APPLICABLE attributes absent from the XA-5500 stereo deck
 * - APPROXIMATION operational DSP modeling parameters (never presented as Clarion original specs)
 */
export interface ClarionXa5500HeadProfile {
  // VERIFIED documentary attributes
  readonly manufacturer: CalibratedParam<string>;
  readonly model: CalibratedParam<string>;
  readonly releaseYear: CalibratedParam<number>;
  readonly marketingTitle: CalibratedParam<string>;
  readonly tapeFormat: CalibratedParam<string>;
  readonly channelCount: CalibratedParam<number>;
  readonly supportedSpeedsIps: CalibratedParam<readonly [1.875, 3.75]>;
  readonly baseSpeedMetersPerSec: CalibratedParam<number>;
  readonly doubleSpeedMetersPerSec: CalibratedParam<number>;
  readonly selectableTapeTypes: CalibratedParam<readonly Xa5500TapeSelector[]>;
  readonly noiseReductionArchitecture: CalibratedParam<string>;
  readonly graphicEqCenterFreqsHz: CalibratedParam<
    readonly [63, 160, 400, 1000, 2500, 6300, 16000]
  >;
  readonly graphicEqRangeDb: CalibratedParam<number>;
  readonly historicalSources: CalibratedParam<string>;

  // PENDING unknown physical / electrical / calibration parameters (NEVER fabricated; strictly null)
  readonly headArchitectureConfirmation: CalibratedParam<string | null>;
  readonly partNumber: CalibratedParam<string | null>;
  readonly originalHeadManufacturer: CalibratedParam<string | null>;
  readonly coreMaterialAndComposition: CalibratedParam<string | null>;
  readonly polePieceMaterial: CalibratedParam<string | null>;
  readonly eraseHeadMaterial: CalibratedParam<string | null>;
  readonly documentedGapLengthMeters: CalibratedParam<number | null>;
  readonly gapLengthAndGeometry: CalibratedParam<string | null>;
  readonly effectiveTapeContactWidthMeters: CalibratedParam<number | null>;
  readonly stereoTrackLayoutAndSpacing: CalibratedParam<string | null>;
  readonly biasOscillatorFrequencyHz: CalibratedParam<number | null>;
  readonly originalBiasCurrentAmps: CalibratedParam<number | null>;
  readonly originalRecordEq: CalibratedParam<string | null>;
  readonly originalPlaybackEq: CalibratedParam<string | null>;
  readonly calibrationReferenceFrequencies: CalibratedParam<string | null>;
  readonly referenceMagneticFluxLevel: CalibratedParam<string | null>;
  readonly azimuthAdjustmentProcedure: CalibratedParam<string | null>;
  readonly magneticSaturationValues: CalibratedParam<string | null>;
  readonly speedSpecificCalibrationParams: CalibratedParam<string | null>;
  readonly isolatedHeadLossCurve: CalibratedParam<string | null>;
  readonly isolatedHeadBump: CalibratedParam<string | null>;
  readonly isolatedPhaseCurve: CalibratedParam<string | null>;
  readonly coilInductanceHenries: CalibratedParam<number | null>;
  readonly dcResistanceOhms: CalibratedParam<number | null>;
  readonly parasiticSelfResonanceHz: CalibratedParam<number | null>;

  // NOT_APPLICABLE architectural features absent on XA-5500 stereo deck
  readonly fourTrackMultitrackRecording: CalibratedParam<null>;
  readonly simulSyncMonitoring: CalibratedParam<null>;
  readonly graphicEqInsideTapeDeckEq: CalibratedParam<null>;

  // APPROXIMATION operational DSP parameters (neutral/conservative, isolated from XD-5500 & XA-5600A)
  readonly prototypeEffectiveGapMeters: CalibratedParam<number>;
  readonly recordCoreLossCornerHz: CalibratedParam<number>;
  readonly playbackCoreLossCornerHz: CalibratedParam<number>;
  readonly headBumpFreqHz: CalibratedParam<number>;
  readonly headBumpGainDb: CalibratedParam<number>;
  readonly headBumpQ: CalibratedParam<number>;
  readonly nominalAzimuthLossDb: CalibratedParam<number>;
  readonly azimuthSensitivityScale: CalibratedParam<number>;
  readonly eraseResidualDb: CalibratedParam<number>;
  readonly eraseToRecGapMeters: CalibratedParam<number>;
  readonly crosstalkAttenuationDb: CalibratedParam<number>;
  readonly documentedPitchApproxNote: CalibratedParam<string>;
}

export const CLARION_XA5500_HEAD_PROFILE: ClarionXa5500HeadProfile = {
  manufacturer: param('Clarion', 'VERIFIED', 'Fabricante documentado: Clarion (XA-5500, 1983)'),
  model: param('XA-5500', 'VERIFIED', 'Modelo documentado: Clarion XA-5500 (1983)'),
  releaseYear: param(
    1983,
    'VERIFIED',
    'E&MM (junio 1983) y One Two Testing (enero 1983): lanzamiento documentado en 1983'
  ),
  marketingTitle: param(
    'Hybrid Multi Mixing Machine',
    'VERIFIED',
    'Denominación original del Clarion XA-5500 (1983)'
  ),
  tapeFormat: param(
    'Compact Cassette stereo (3.81 mm, 2-channel stereo)',
    'VERIFIED',
    'Deck de cassette estéreo integrado de dos canales en el XA-5500'
  ),
  channelCount: param(2, 'VERIFIED', 'Grabación y reproducción estéreo de 2 canales (L/R)'),
  supportedSpeedsIps: param<readonly [1.875, 3.75]>(
    [1.875, 3.75],
    'VERIFIED',
    'Velocidades nominales documentadas del deck estéreo XA-5500: 1⅞ ips y 3¾ ips'
  ),
  baseSpeedMetersPerSec: param(
    0.047625,
    'VERIFIED',
    'Velocidad física exacta correspondiente a 1⅞ ips: 0,047625 m/s'
  ),
  doubleSpeedMetersPerSec: param(
    0.09525,
    'VERIFIED',
    'Velocidad física exacta correspondiente a 3¾ ips: 0,09525 m/s'
  ),
  selectableTapeTypes: param<readonly Xa5500TapeSelector[]>(
    ['normal', 'fecr', 'cro2', 'metal'],
    'VERIFIED',
    'Selector de 4 tipos de cinta documentado en XA-5500: Normal, FeCr, CrO₂ y Metal'
  ),
  noiseReductionArchitecture: param(
    'Dolby B (switchable, external electronic stage — not duplicated in head)',
    'VERIFIED',
    'Reducción de ruido Dolby B documentada en el XA-5500; procesada fuera del cabezal magnético'
  ),
  graphicEqCenterFreqsHz: param<readonly [63, 160, 400, 1000, 2500, 6300, 16000]>(
    [63, 160, 400, 1000, 2500, 6300, 16000],
    'VERIFIED',
    'Ecualizador gráfico estéreo de 7 bandas documentado (etapa de mezcla/masterización independiente de REC/PLAY EQ)'
  ),
  graphicEqRangeDb: param(
    10,
    'VERIFIED',
    'Rango publicado aproximado ±10 dB del ecualizador gráfico de 7 bandas (E&MM junio 1983)'
  ),
  historicalSources: param(
    'E&MM June 1983 (muzines #6052); One Two Testing Jan 1983 (muzines #4704); E&MM May 1983 Clarion/Rose-Morris ad; H&SR Feb 1984 XA-5600A comparative reference only',
    'VERIFIED',
    'Fuentes históricas contemporáneas; la reseña de 1984 del XA-5600A se usa solo como referencia comparativa'
  ),

  // PENDING unknown physical/electrical/calibration specs — strictly null
  headArchitectureConfirmation: param<string | null>(
    null,
    'PENDING',
    'Referencia de cabezal combinado REC/PLAY tomada del XA-5600A (1984); confirmación primaria pendiente para XA-5500 (1983)'
  ),
  partNumber: param<string | null>(
    null,
    'PENDING',
    'Número de pieza OEM del cabezal del XA-5500 no documentado; no se inventa'
  ),
  originalHeadManufacturer: param<string | null>(
    null,
    'PENDING',
    'Fabricante original del cabezal del XA-5500 pendiente de documentación primaria'
  ),
  coreMaterialAndComposition: param<string | null>(
    null,
    'PENDING',
    'Material Sendust documentado únicamente para XA-5600A (1984); permanece PENDING para XA-5500 (1983)'
  ),
  polePieceMaterial: param<string | null>(
    null,
    'PENDING',
    'Material de piezas polares pendiente de manual de servicio primario del XA-5500'
  ),
  eraseHeadMaterial: param<string | null>(
    null,
    'PENDING',
    'Material del cabezal de borrado del XA-5500 pendiente de documentación primaria'
  ),
  documentedGapLengthMeters: param<number | null>(
    null,
    'PENDING',
    'Ancho físico del entrehierro no publicado para Clarion XA-5500'
  ),
  gapLengthAndGeometry: param<string | null>(
    null,
    'PENDING',
    'Geometría exacta del entrehierro pendiente de plano o medición directa'
  ),
  effectiveTapeContactWidthMeters: param<number | null>(
    null,
    'PENDING',
    'Dimensiones efectivas de contacto cinta-cabezal pendientes de documentación primaria'
  ),
  stereoTrackLayoutAndSpacing: param<string | null>(
    null,
    'PENDING',
    'Distribución y separación física exacta de las 2 pistas estéreo pendientes de manual de servicio'
  ),
  biasOscillatorFrequencyHz: param<number | null>(
    null,
    'PENDING',
    'Frecuencia original del oscilador de bias del XA-5500 no documentada; no se inventa'
  ),
  originalBiasCurrentAmps: param<number | null>(
    null,
    'PENDING',
    'Corriente original de bias del XA-5500 pendiente de esquemático/manual de servicio'
  ),
  originalRecordEq: param<string | null>(
    null,
    'PENDING',
    'Curvas originales de REC EQ por tipo de cinta pendientes de manual de servicio'
  ),
  originalPlaybackEq: param<string | null>(
    null,
    'PENDING',
    'Curvas originales de PLAYBACK EQ por tipo de cinta pendientes de manual de servicio'
  ),
  calibrationReferenceFrequencies: param<string | null>(
    null,
    'PENDING',
    'Frecuencias originales de referencia de calibración del XA-5500 pendientes de documentación'
  ),
  referenceMagneticFluxLevel: param<string | null>(
    null,
    'PENDING',
    'Nivel de flujo magnético de referencia (nWb/m) pendiente de documentación'
  ),
  azimuthAdjustmentProcedure: param<string | null>(
    null,
    'PENDING',
    'Procedimiento original de ajuste de azimut pendiente de manual de servicio'
  ),
  magneticSaturationValues: param<string | null>(
    null,
    'PENDING',
    'Valores medidos de saturación magnética del cabezal pendientes de documentación'
  ),
  speedSpecificCalibrationParams: param<string | null>(
    null,
    'PENDING',
    'Calibraciones eléctricas diferenciadas para 1⅞ ips y 3¾ ips pendientes de manual de servicio'
  ),
  isolatedHeadLossCurve: param<string | null>(
    null,
    'PENDING',
    'Curva aislada de pérdidas del cabezal pendiente de medición directa'
  ),
  isolatedHeadBump: param<string | null>(
    null,
    'PENDING',
    'Contorno LF (head bump) aislado del cabezal pendiente de medición'
  ),
  isolatedPhaseCurve: param<string | null>(
    null,
    'PENDING',
    'Curva de fase aislada del cabezal pendiente de medición'
  ),
  coilInductanceHenries: param<number | null>(
    null,
    'PENDING',
    'Inductancia real de bobina pendiente de medición LCR'
  ),
  dcResistanceOhms: param<number | null>(
    null,
    'PENDING',
    'Resistencia DC real de bobina pendiente de medición'
  ),
  parasiticSelfResonanceHz: param<number | null>(
    null,
    'PENDING',
    'Frecuencia de autorresonancia L-C parásita pendiente de medición'
  ),

  // NOT_APPLICABLE attributes absent from XA-5500 stereo deck
  fourTrackMultitrackRecording: param(
    null,
    'NOT_APPLICABLE',
    'El deck integrado del XA-5500 es estéreo de 2 canales; la grabación de 4 pistas pertenece al XD-5500 independiente'
  ),
  simulSyncMonitoring: param(
    null,
    'NOT_APPLICABLE',
    'Monitoreo simul-sync de 3 cabezales no aplicable al deck estéreo del XA-5500'
  ),
  graphicEqInsideTapeDeckEq: param(
    null,
    'NOT_APPLICABLE',
    'El ecualizador gráfico de 7 bandas pertenece exclusivamente al bus de mezcla/masterización, nunca a REC/PLAY EQ'
  ),

  // APPROXIMATION operational DSP parameters (neutral, independent from XD-5500 & XA-5600A)
  prototypeEffectiveGapMeters: param(
    1.5e-6,
    'APPROXIMATION',
    'Entrehierro efectivo operativo (~1,5 µm) para modelar pérdida de Wallace dependiente de velocidad real en 1⅞ ips (0,047625 m/s, f_null ≈ 31,75 kHz) y 3¾ ips (0,09525 m/s, f_null ≈ 63,5 kHz); gap físico real PENDING'
  ),
  recordCoreLossCornerHz: param(
    16500,
    'APPROXIMATION',
    'Esquina causal conservadora de primer orden por pérdidas HF de núcleo en grabación (escalada por velocidad física real; aproximación operativa)'
  ),
  playbackCoreLossCornerHz: param(
    19500,
    'APPROXIMATION',
    'Esquina causal conservadora de primer orden por pérdidas HF de núcleo en reproducción (escalada por velocidad física real; fase monótona causal)'
  ),
  headBumpFreqHz: param(
    54,
    'APPROXIMATION',
    'Frecuencia estructural configurable del contorno LF opcional del cabezal (inactivo en 0 dB por defecto)'
  ),
  headBumpGainDb: param(
    0,
    'APPROXIMATION',
    'Realce nominal neutro (0 dB) por defecto mientras isolatedHeadBump permanezca PENDING (configurable por parámetro)'
  ),
  headBumpQ: param(
    1.0,
    'APPROXIMATION',
    'Factor Q estructural neutro para etapa opcional de contorno LF (inactivo en 0 dB por defecto)'
  ),
  nominalAzimuthLossDb: param(
    0,
    'APPROXIMATION',
    'Alineación nominal neutra (0 dB base; modulable dinámicamente por defectos o deriva)'
  ),
  azimuthSensitivityScale: param(
    1.0,
    'APPROXIMATION',
    'Escala operativa de sensibilidad de azimut frente a deriva dinámica'
  ),
  eraseResidualDb: param(
    -70,
    'APPROXIMATION',
    'Atenuación residual operativa de borrado propia del deck estéreo XA-5500 (independiente de XD-5500; material de borrado PENDING)'
  ),
  eraseToRecGapMeters: param(
    0.009,
    'APPROXIMATION',
    'Separación mecánica aproximada entre etapa de borrado y cabezal R/P del deck estéreo XA-5500'
  ),
  crosstalkAttenuationDb: param(
    42,
    'APPROXIMATION',
    'Aislamiento estéreo L/R aproximado de referencia (no medido en manual primario del XA-5500)'
  ),
  documentedPitchApproxNote: param(
    'Documentación de 1983 cita pitch variable ~±10 %; el transporte existente conserva ±15 % por compatibilidad con sesiones y pruebas previas de C.A.S.E.',
    'APPROXIMATION',
    'Nota de compatibilidad entre documentación histórica (~±10 %) y rango existente del transporte en C.A.S.E. (±15 %)'
  ),
};

/**
 * Shared physical head identity representing the single REC/PLAY head unit per
 * stereo channel (shared between Record and Playback functional stages so
 * geometry and nominal speed are never duplicated or allowed to drift apart).
 * Physical confirmation remains PENDING for the 1983 XA-5500.
 */
export interface ClarionXa5500CombinedHeadIdentity {
  readonly machineId: 'clarion-5500';
  readonly moduleId: 'clarion-xa5500-stereo-deck';
  readonly channelIndex: 0 | 1;
  readonly architectureStatus: 'PENDING_COMBINED_RP_REFERENCE';
  readonly partNumber: string | null;
  readonly coreMaterial: string | null;
  readonly baseSpeedMetersPerSec: number;
  readonly doubleSpeedMetersPerSec: number;
  readonly prototypeGapMeters: number;
}

export interface ClarionXa5500HeadCalibrationTrim {
  readonly lowTrimDb?: number;
  readonly midTrimDb?: number;
  readonly hfTrimDb?: number;
}

export interface ClarionXa5500HeadStageParams {
  readonly channelIndex?: 0 | 1;
  readonly sharedIdentity?: ClarionXa5500CombinedHeadIdentity;
  readonly baseSpeedMetersPerSec?: number;
  readonly prototypeGapMeters?: number | null;
  readonly headBumpFreqHz?: number;
  readonly headBumpGainDb?: number;
  readonly headBumpQ?: number;
  readonly nominalAzimuthLossDb?: number;
  readonly azimuthSensitivityScale?: number;
  readonly recordCoreLossCornerHz?: number;
  readonly playbackCoreLossCornerHz?: number;
}

export function createClarionXa5500CombinedHeadIdentity(
  channelIndex: 0 | 1,
  prototypeGapMeters?: number | null
): ClarionXa5500CombinedHeadIdentity {
  const safeGap =
    typeof prototypeGapMeters === 'number' &&
    Number.isFinite(prototypeGapMeters) &&
    prototypeGapMeters > 0
      ? prototypeGapMeters
      : CLARION_XA5500_HEAD_PROFILE.prototypeEffectiveGapMeters.value;
  return {
    machineId: 'clarion-5500',
    moduleId: 'clarion-xa5500-stereo-deck',
    channelIndex,
    architectureStatus: 'PENDING_COMBINED_RP_REFERENCE',
    partNumber: CLARION_XA5500_HEAD_PROFILE.partNumber.value,
    coreMaterial: CLARION_XA5500_HEAD_PROFILE.coreMaterialAndComposition.value,
    baseSpeedMetersPerSec: CLARION_XA5500_HEAD_PROFILE.baseSpeedMetersPerSec.value,
    doubleSpeedMetersPerSec: CLARION_XA5500_HEAD_PROFILE.doubleSpeedMetersPerSec.value,
    prototypeGapMeters: safeGap,
  };
}

export function getClarionXa5500TapeProfile(
  selector: Xa5500TapeSelector
): ClarionXa5500TapeSelectorProfile {
  return CLARION_XA5500_TAPE_PROFILES[selector] ?? CLARION_XA5500_TAPE_PROFILES.cro2;
}

const XA5500_CORE_LOSS_ASYMPTOTE_LINEAR = 0.92; // Conservative -0.72 dB HF asymptote (strictly <= 0 dB, monotonic causal phase)
const XA5500_MIN_ENGAGEMENT_ACTIVE = 0.001;
const XA5500_MAX_CAL_TRIM_DB = 6;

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

function clampTrimDb(v: number | undefined): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(-XA5500_MAX_CAL_TRIM_DB, Math.min(XA5500_MAX_CAL_TRIM_DB, v));
}

/**
 * Analytical physical Wallace gap-loss transfer magnitude:
 *   |H_Wallace(f)| = |sin(π g f / v) / (π g f / v)|
 */
export function evaluateClarionXa5500WallaceGapLoss(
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
 * Exact bilinear 1st-order pole-zero HF loss coefficients:
 *   H(s) = (1 + gamma * s / wc) / (1 + s / wc)
 * Guarantees 0.00 dB DC gain, zero overshoot, and strictly monotonic causal phase lag.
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
 * Causal minimum-phase discrete approximation fitted to |sinc(π g f / v)| across
 * both 1⅞ ips (0.047625 m/s) and 3¾ ips (0.09525 m/s) plus variable pitch.
 */
function fillClarionXa5500WallaceCoeffs(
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
    const sA = evaluateClarionXa5500WallaceGapLoss(fA, 1, safeFnull);
    const sB = evaluateClarionXa5500WallaceGapLoss(fB, 1, safeFnull);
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

  const sA = evaluateClarionXa5500WallaceGapLoss(fA, 1, safeFnull);
  const sB = evaluateClarionXa5500WallaceGapLoss(fB, 1, safeFnull);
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
  const sC = evaluateClarionXa5500WallaceGapLoss(fC, 1, safeFnull);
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
 * Isolated Record Head functional stage for the **Clarion XA-5500 (1983)** stereo deck.
 * Shares its `ClarionXa5500CombinedHeadIdentity` with `ClarionXa5500PlaybackHeadStage`.
 * - Electrical-to-magnetic transfer scaled continuously by actual transport velocity
 *   (1⅞ ips = 0.047625 m/s, 3¾ ips = 0.09525 m/s, plus variable pitch).
 * - Independent from MagneticTapeStage (tape EQ, saturation, bias, noise), Dolby B, and 7-band Graphic EQ.
 * - Zero heap allocations in realtime, exact scalar/block equivalence (< 1e-12).
 */
export class ClarionXa5500RecordHeadStage {
  public readonly machineId = 'clarion-5500' as const;
  public readonly moduleId = 'clarion-xa5500-stereo-deck' as const;
  public readonly sharedIdentity: ClarionXa5500CombinedHeadIdentity;
  public readonly channelIndex: 0 | 1;
  public readonly partNumber: string | null;

  private readonly sampleRate: number;
  private readonly baseSpeedMetersPerSec: number;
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

  constructor(sampleRate: number, params?: ClarionXa5500HeadStageParams) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.channelIndex = params?.channelIndex ?? 0;
    this.sharedIdentity =
      params?.sharedIdentity ??
      createClarionXa5500CombinedHeadIdentity(this.channelIndex, params?.prototypeGapMeters);
    this.partNumber = this.sharedIdentity.partNumber;
    this.baseSpeedMetersPerSec =
      params?.baseSpeedMetersPerSec ?? this.sharedIdentity.baseSpeedMetersPerSec;
    this.prototypeGapMeters = this.sharedIdentity.prototypeGapMeters;
    this.nominalCornerHz =
      params?.recordCoreLossCornerHz ?? CLARION_XA5500_HEAD_PROFILE.recordCoreLossCornerHz.value;
    this.smoothCoeff = scaleExpAlphaFrom48k(0.015, this.sampleRate);

    this.updateDynamicHeadGeometry(1, this.baseSpeedMetersPerSec, 0, false, 0, true);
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
      Number.isFinite(velocityMetersPerSec) ? velocityMetersPerSec : this.baseSpeedMetersPerSec
    );
    const safeSpace = Math.max(
      0,
      Math.min(1, Number.isFinite(spacingLossSeverity) ? spacingLossSeverity : 0)
    );
    const safeAzimuth = Math.max(0, Math.min(12, Number.isFinite(azimuthLossDb) ? azimuthLossDb : 0));

    this.lastHeadEngagement = safeEng;
    this.bypassed = safeEng <= XA5500_MIN_ENGAGEMENT_ACTIVE;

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

    const velRatio = Math.max(0.25, Math.min(2.6, safeVel / this.baseSpeedMetersPerSec));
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
        XA5500_CORE_LOSS_ASYMPTOTE_LINEAR,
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

  public getLastVelocityMetersPerSec(): number {
    return this.lastVelocity;
  }

  public getPrototypeGapMeters(): number {
    return this.prototypeGapMeters;
  }

  public getSampleRate(): number {
    return this.sampleRate;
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
 * Isolated Playback Head functional stage for the **Clarion XA-5500 (1983)** stereo deck.
 * Shares its `ClarionXa5500CombinedHeadIdentity` with `ClarionXa5500RecordHeadStage`.
 * - Physical Wallace gap-loss `|sinc(π g f / v)|` driven directly by real transport velocity
 *   (1⅞ ips = 0.047625 m/s, 3¾ ips = 0.09525 m/s, plus variable pitch).
 * - Causal first-order HF core/eddy recovery loss and dynamic azimuth tilt.
 * - Future-ready optional per-speed/per-tape calibration trim slots (bypassed at 0 dB default).
 * - Zero Dolby B, zero 7-band Graphic EQ, zero heap allocations, exact scalar/block (< 1e-12) parity.
 */
export class ClarionXa5500PlaybackHeadStage {
  public readonly machineId = 'clarion-5500' as const;
  public readonly moduleId = 'clarion-xa5500-stereo-deck' as const;
  public readonly sharedIdentity: ClarionXa5500CombinedHeadIdentity;
  public readonly channelIndex: 0 | 1;
  public readonly partNumber: string | null;

  private readonly sampleRate: number;
  private readonly baseSpeedMetersPerSec: number;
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

  // Optional future-ready calibration trims (completely bypassed at 0 dB until primary docs exist)
  private readonly calLowFilter: BiquadFilter;
  private readonly calHfFilter: BiquadFilter;
  private calMidGain = 1;
  private calLowActive = false;
  private calHfActive = false;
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

  constructor(sampleRate: number, params?: ClarionXa5500HeadStageParams) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.channelIndex = params?.channelIndex ?? 0;
    this.sharedIdentity =
      params?.sharedIdentity ??
      createClarionXa5500CombinedHeadIdentity(this.channelIndex, params?.prototypeGapMeters);
    this.partNumber = this.sharedIdentity.partNumber;
    this.baseSpeedMetersPerSec =
      params?.baseSpeedMetersPerSec ?? this.sharedIdentity.baseSpeedMetersPerSec;
    this.prototypeGapMeters = this.sharedIdentity.prototypeGapMeters;
    this.headBumpFreqHz =
      params?.headBumpFreqHz ?? CLARION_XA5500_HEAD_PROFILE.headBumpFreqHz.value;
    this.headBumpGainDb =
      params?.headBumpGainDb ?? CLARION_XA5500_HEAD_PROFILE.headBumpGainDb.value;
    this.headBumpQ = params?.headBumpQ ?? CLARION_XA5500_HEAD_PROFILE.headBumpQ.value;
    this.headBumpActive = Math.abs(this.headBumpGainDb) > 1e-4;
    this.nominalAzimuthLossDb =
      params?.nominalAzimuthLossDb ?? CLARION_XA5500_HEAD_PROFILE.nominalAzimuthLossDb.value;
    this.azimuthSensitivityScale =
      params?.azimuthSensitivityScale ??
      CLARION_XA5500_HEAD_PROFILE.azimuthSensitivityScale.value;
    this.nominalCoreLossCornerHz =
      params?.playbackCoreLossCornerHz ??
      CLARION_XA5500_HEAD_PROFILE.playbackCoreLossCornerHz.value;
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
    this.azimuthTilt.setParameters('highshelf', 6500, 0.707, -this.nominalAzimuthLossDb, true);

    this.calLowFilter = new BiquadFilter(this.sampleRate);
    this.calLowFilter.setParameters('lowshelf', 80, 0.707, 0, true);
    this.calHfFilter = new BiquadFilter(this.sampleRate);
    this.calHfFilter.setParameters('highshelf', 8000, 0.707, 0, true);

    this.updateDynamicHeadGeometry(1, this.baseSpeedMetersPerSec, 0, false, 0, true);
  }

  public setCalibrationTrim(trim: ClarionXa5500HeadCalibrationTrim, immediate = true): void {
    const low = clampTrimDb(trim.lowTrimDb);
    const mid = clampTrimDb(trim.midTrimDb);
    const hf = clampTrimDb(trim.hfTrimDb);

    this.calMidGain = mid === 0 ? 1 : Math.pow(10, mid / 20);
    this.calLowActive = Math.abs(low) > 1e-4;
    this.calHfActive = Math.abs(hf) > 1e-4;
    this.calAnyActive = this.calLowActive || Math.abs(mid) > 1e-4 || this.calHfActive;

    this.calLowFilter.setParameters('lowshelf', 80, 0.707, low, immediate);
    this.calHfFilter.setParameters('highshelf', 8000, 0.707, hf, immediate);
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
      Number.isFinite(velocityMetersPerSec) ? velocityMetersPerSec : this.baseSpeedMetersPerSec
    );
    const safeSpace = Math.max(
      0,
      Math.min(1, Number.isFinite(spacingLossSeverity) ? spacingLossSeverity : 0)
    );
    const safeAzimuth = Math.max(0, Math.min(12, Number.isFinite(azimuthLossDb) ? azimuthLossDb : 0));

    this.lastHeadEngagement = safeEng;
    this.bypassed = safeEng <= XA5500_MIN_ENGAGEMENT_ACTIVE;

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
      const gapLift = 1 + (1 - safeEng) * 2.2 + safeSpace * 2.4 + (isShuttle ? 1.05 : 0);
      const effectiveGapMeters = this.prototypeGapMeters * gapLift;
      const effectiveNullHz = safeVel / Math.max(1e-7, effectiveGapMeters);
      const effectiveCutoffHz = Math.max(
        400,
        Math.min(this.sampleRate * 0.48, effectiveNullHz * 0.443)
      );

      if (immediate || Math.abs(effectiveNullHz - this.lastEffectiveGapNullHz) > 25) {
        this.lastEffectiveGapNullHz = effectiveNullHz;
        this.lastEffectiveGapCutoffHz = effectiveCutoffHz;
        fillClarionXa5500WallaceCoeffs(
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

      const velRatio = Math.max(0.25, Math.min(2.6, safeVel / this.baseSpeedMetersPerSec));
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
          XA5500_CORE_LOSS_ASYMPTOTE_LINEAR,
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
      this.azimuthTilt.setParameters('highshelf', 6500, 0.707, -totalAzimuthLoss, immediate);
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

  public getLastVelocityMetersPerSec(): number {
    return this.lastVelocity;
  }

  public getPrototypeGapMeters(): number {
    return this.prototypeGapMeters;
  }

  public getSampleRate(): number {
    return this.sampleRate;
  }

  public isBypassed(): boolean {
    return this.bypassed;
  }

  public reset(): void {
    this.headBumpFilter.resetState();
    this.azimuthTilt.resetState();
    this.calLowFilter.resetState();
    this.calHfFilter.resetState();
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
      if (this.calMidGain !== 1) y *= this.calMidGain;
      if (this.calLowActive) y = this.calLowFilter.processSample(y);
      if (this.calHfActive) y = this.calHfFilter.processSample(y);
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
    const calMidGain = this.calMidGain;
    const calLowActive = this.calLowActive;
    const calHfActive = this.calHfActive;

    // Single-pass float64 chain per sample guarantees exact scalar/block parity (< 1e-12)
    // even on Float32Array buffers, with zero heap allocations.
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
          if (calLowActive) y = this.calLowFilter.processSample(y);
          if (calHfActive) y = this.calHfFilter.processSample(y);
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
          if (calLowActive) y = this.calLowFilter.processSample(y);
          if (calHfActive) y = this.calHfFilter.processSample(y);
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
