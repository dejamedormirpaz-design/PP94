import { scaleExpAlphaFrom48k } from '../../audio/AudioStandard';
import { CalibratedParam, param } from '../../machines/Machine';
import { BiquadFilter } from '../filters/BiquadFilter';

/**
 * Perfil magnético y electroacústico del cabezal del ARIA STUDIOTRACK IIII R504 (1984).
 *
 * Respeta estrictamente la distinción entre datos VERIFIED (velocidad 3¾ ips, 4 pistas,
 * CrO₂ High Bias 70 µs), PENDING (materiales, P/N OEM, gap físico, bias Hz/mA, geometría)
 * y APPROXIMATION (parámetros DSP operativos conservadores y neutrales).
 */
export interface AriaR504HeadProfile {
  readonly manufacturer: CalibratedParam<string>;
  readonly model: CalibratedParam<string>;
  readonly releaseYear: CalibratedParam<number>;
  readonly tapeFormat: CalibratedParam<string>;
  readonly channelCount: CalibratedParam<number>;
  readonly nominalSpeedIps: CalibratedParam<number>;
  readonly nominalSpeedMetersPerSec: CalibratedParam<number>;
  readonly eqMicroseconds: CalibratedParam<70>;
  readonly biasCategory: CalibratedParam<'high-bias-type-ii'>;
  // Strictly PENDING (null) — never fabricated
  readonly partNumber: CalibratedParam<string | null>;
  readonly coreMaterial: CalibratedParam<string | null>;
  readonly eraseHeadMaterial: CalibratedParam<string | null>;
  readonly documentedGapLengthMeters: CalibratedParam<number | null>;
  readonly biasOscillatorFrequencyHz: CalibratedParam<number | null>;
  readonly originalBiasCurrentAmps: CalibratedParam<number | null>;
  readonly isolatedHeadLossCurve: CalibratedParam<string | null>;
  // Operational DSP approximations
  readonly prototypeEffectiveGapMeters: CalibratedParam<number>;
  readonly recordCoreLossCornerHz: CalibratedParam<number>;
  readonly playbackCoreLossCornerHz: CalibratedParam<number>;
  readonly eraseResidualDb: CalibratedParam<number>;
  readonly crosstalkAttenuationDb: CalibratedParam<number>;
}

export const ARIA_R504_HEAD_PROFILE: AriaR504HeadProfile = {
  manufacturer: param('Aria', 'VERIFIED', 'Aria Studiotrack IIII R504 (1984)'),
  model: param('Studiotrack IIII R504', 'VERIFIED', 'Manual de usuario R504 y One Two Testing (abril 1984)'),
  releaseYear: param(1984, 'VERIFIED', 'One Two Testing abril 1984 / Mix julio 1984'),
  tapeFormat: param('Compact Cassette 4-track unidirectional (3.81 mm)', 'VERIFIED', 'Manual de usuario R504'),
  channelCount: param(4, 'VERIFIED', '4 pistas / 4 canales independientes de grabación y reproducción'),
  nominalSpeedIps: param(3.75, 'VERIFIED', 'Velocidad fija 3¾ ips (doble velocidad de cassette)'),
  nominalSpeedMetersPerSec: param(0.09525, 'VERIFIED', '3¾ ips = 9,525 cm/s = 0,09525 m/s'),
  eqMicroseconds: param(70, 'VERIFIED', 'Ecualización de cinta High Bias / CrO₂ (70 µs)'),
  biasCategory: param('high-bias-type-ii', 'VERIFIED', 'Formulación High Bias / CrO₂'),
  partNumber: param<string | null>(null, 'PENDING', 'Número de pieza OEM del cabezal R504 no documentado'),
  coreMaterial: param<string | null>(null, 'PENDING', 'Material del núcleo R/P del R504 pendiente de manual de servicio'),
  eraseHeadMaterial: param<string | null>(null, 'PENDING', 'Material del cabezal de borrado del R504 pendiente de manual de servicio'),
  documentedGapLengthMeters: param<number | null>(null, 'PENDING', 'Ancho físico del entrehierro no publicado para R504'),
  biasOscillatorFrequencyHz: param<number | null>(null, 'PENDING', 'Frecuencia del oscilador de bias del R504 no documentada'),
  originalBiasCurrentAmps: param<number | null>(null, 'PENDING', 'Corriente original de bias del R504 pendiente de documentación'),
  isolatedHeadLossCurve: param<string | null>(null, 'PENDING', 'Curva aislada de pérdidas pendiente de medición en banco'),
  prototypeEffectiveGapMeters: param(1.5e-6, 'APPROXIMATION', 'Entrehierro efectivo operativo para Wallace a 3¾ ips (f_null ≈ 63,5 kHz)'),
  recordCoreLossCornerHz: param(18500, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas de núcleo en grabación'),
  playbackCoreLossCornerHz: param(20500, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas de núcleo en reproducción'),
  eraseResidualDb: param(-68, 'APPROXIMATION', 'Atenuación residual operativa de borrado (sin dato de fábrica publicado)'),
  crosstalkAttenuationDb: param(42, 'APPROXIMATION', 'Aislamiento entre pistas adyacentes aproximado'),
};

function evaluateWallaceLoss(freqHz: number, gapMeters: number, vel: number): number {
  if (freqHz <= 0 || gapMeters <= 0 || vel <= 0) return 1;
  const x = (Math.PI * gapMeters * freqHz) / vel;
  if (Math.abs(x) < 1e-6) return 1;
  return Math.abs(Math.sin(x) / x);
}

interface FirstOrderCoeffs {
  b0: number;
  b1: number;
  a1: number;
}

function fillPoleZero(sampleRate: number, fcHz: number, gamma: number, out: FirstOrderCoeffs): void {
  const sr = Math.max(8000, sampleRate);
  const fc = Math.max(200, Math.min(sr * 0.47, fcHz));
  const k = Math.tan((Math.PI * fc) / sr);
  const denom = k + 1;
  out.b0 = (k + gamma) / denom;
  out.b1 = (k - gamma) / denom;
  out.a1 = (k - 1) / denom;
}

export class AriaR504RecordHeadStage {
  public readonly machineId = 'aria-r504' as const;
  public readonly trackIndex: 0 | 1 | 2 | 3;
  private readonly sampleRate: number;
  private readonly baseSpeed = ARIA_R504_HEAD_PROFILE.nominalSpeedMetersPerSec.value;
  private readonly smoothCoeff: number;
  private readonly scratch: FirstOrderCoeffs = { b0: 1, b1: 0, a1: 0 };
  private b0 = 1;
  private b1 = 0;
  private a1 = 0;
  private targetB0 = 1;
  private targetB1 = 0;
  private targetA1 = 0;
  private z1 = 0;
  private settled = true;
  private lastVel = 0;
  private bypassed = false;

  constructor(sampleRate: number, trackIndex: 0 | 1 | 2 | 3) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.trackIndex = trackIndex;
    this.smoothCoeff = scaleExpAlphaFrom48k(0.015, this.sampleRate);
    this.updateGeometry(1, this.baseSpeed, true);
  }

  public updateGeometry(headEngagement: number, velocityMetersPerSec: number, immediate = false): void {
    const eng = Math.max(0, Math.min(1, Number.isFinite(headEngagement) ? headEngagement : 0));
    const vel = Math.max(0.005, Number.isFinite(velocityMetersPerSec) ? velocityMetersPerSec : this.baseSpeed);
    this.bypassed = eng <= 0.001;
    if (!immediate && Math.abs(vel - this.lastVel) < 0.00025) return;
    this.lastVel = vel;
    const ratio = Math.max(0.5, Math.min(1.5, vel / this.baseSpeed));
    const fc = Math.min(this.sampleRate * 0.47, ARIA_R504_HEAD_PROFILE.recordCoreLossCornerHz.value * ratio);
    fillPoleZero(this.sampleRate, fc, 0.93, this.scratch);
    this.targetB0 = this.scratch.b0;
    this.targetB1 = this.scratch.b1;
    this.targetA1 = this.scratch.a1;
    if (immediate) {
      this.b0 = this.targetB0;
      this.b1 = this.targetB1;
      this.a1 = this.targetA1;
      this.settled = true;
    } else {
      this.settled = false;
    }
  }

  public isBypassed(): boolean {
    return this.bypassed;
  }

  public reset(): void {
    this.z1 = 0;
  }

  public processSample(x: number): number {
    if (this.bypassed) return x;
    if (!this.settled) {
      const c = this.smoothCoeff;
      this.b0 += (this.targetB0 - this.b0) * c;
      this.b1 += (this.targetB1 - this.b1) * c;
      this.a1 += (this.targetA1 - this.a1) * c;
      if (Math.abs(this.targetB0 - this.b0) < 1e-12 && Math.abs(this.targetA1 - this.a1) < 1e-12) {
        this.b0 = this.targetB0;
        this.b1 = this.targetB1;
        this.a1 = this.targetA1;
        this.settled = true;
      }
    }
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y;
    return y;
  }
}

export class AriaR504PlaybackHeadStage {
  public readonly machineId = 'aria-r504' as const;
  public readonly trackIndex: 0 | 1 | 2 | 3;
  private readonly sampleRate: number;
  private readonly baseSpeed = ARIA_R504_HEAD_PROFILE.nominalSpeedMetersPerSec.value;
  private readonly gapMeters = ARIA_R504_HEAD_PROFILE.prototypeEffectiveGapMeters.value;
  private readonly coreScratch: FirstOrderCoeffs = { b0: 1, b1: 0, a1: 0 };
  private readonly azimuthTilt: BiquadFilter;
  private coreB0 = 1;
  private coreB1 = 0;
  private coreA1 = 0;
  private coreZ1 = 0;
  private lastVel = 0;
  private lastNullHz = 0;
  private lastAzDb = -1;
  private bypassed = false;

  constructor(sampleRate: number, trackIndex: 0 | 1 | 2 | 3) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.trackIndex = trackIndex;
    this.azimuthTilt = new BiquadFilter(this.sampleRate);
    this.azimuthTilt.setParameters('highshelf', 6500, 0.707, 0, true);
    this.updateGeometry(1, this.baseSpeed, 0, true);
  }

  public updateGeometry(
    headEngagement: number,
    velocityMetersPerSec: number,
    azimuthLossDb = 0,
    immediate = false
  ): void {
    const eng = Math.max(0, Math.min(1, Number.isFinite(headEngagement) ? headEngagement : 0));
    const vel = Math.max(0.005, Number.isFinite(velocityMetersPerSec) ? velocityMetersPerSec : this.baseSpeed);
    const az = Math.max(0, Math.min(12, Number.isFinite(azimuthLossDb) ? azimuthLossDb : 0));
    this.bypassed = eng <= 0.001;

    if (immediate || Math.abs(vel - this.lastVel) > 0.00025) {
      this.lastVel = vel;
      this.lastNullHz = vel / Math.max(1e-7, this.gapMeters);
      const ratio = Math.max(0.5, Math.min(1.5, vel / this.baseSpeed));
      const wallace16k = evaluateWallaceLoss(16000, this.gapMeters, vel);
      const gamma = Math.max(0.75, Math.min(0.96, wallace16k * 0.94));
      const fc = Math.min(this.sampleRate * 0.47, ARIA_R504_HEAD_PROFILE.playbackCoreLossCornerHz.value * ratio);
      fillPoleZero(this.sampleRate, fc, gamma, this.coreScratch);
      this.coreB0 = this.coreScratch.b0;
      this.coreB1 = this.coreScratch.b1;
      this.coreA1 = this.coreScratch.a1;
    }

    if (immediate || Math.abs(az - this.lastAzDb) > 0.02) {
      this.lastAzDb = az;
      this.azimuthTilt.setParameters('highshelf', 6500, 0.707, -az, immediate);
    }
  }

  public getEffectiveGapNullHz(): number {
    return this.lastNullHz;
  }

  public isBypassed(): boolean {
    return this.bypassed;
  }

  public reset(): void {
    this.coreZ1 = 0;
    this.azimuthTilt.resetState();
  }

  public processSample(x: number): number {
    if (this.bypassed) return x;
    const c = this.coreB0 * x + this.coreZ1;
    this.coreZ1 = this.coreB1 * x - this.coreA1 * c;
    return this.azimuthTilt.processSample(c);
  }
}
