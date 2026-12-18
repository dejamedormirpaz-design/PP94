import { PROJECT_SAMPLE_RATE } from '../../audio/AudioStandard';
import { SparseTapeMedium } from '../../cassette/Cassette';
import {
  defaultCompactCassetteLibrary,
  getDspApplicationParamsForCompactCassette,
} from '../../cassette/CompactCassetteLibrary';
import {
  UniversalDspProcessorInstance,
  type UniversalProcessorType,
} from '../../dsp/effects/UniversalProcessorCatalog';
import {
  AriaR504PlaybackHeadStage,
  AriaR504RecordHeadStage,
} from '../../dsp/heads/AriaR504HeadStage';
import { ChannelMeterAccumulator, type StageMeterTelemetry } from '../../dsp/metering/ChannelMeter';
import { AriaNRDecoder, AriaNREncoder } from '../../dsp/noise-reduction/AriaNR';
import { NOMINAL_0VU_INTERNAL } from '../../dsp/preamps/TascamPreamp';
import { MagneticTapeStage } from '../../dsp/tape/MagneticTapeStage';
import { cubicHermiteRead } from '../../dsp/tape/TapeInterpolation';
import { TransportEngine } from '../../engine/TransportEngine';
import type { TransportSnapshot } from '../../session/Session';
import {
  ARIA_R504_CASSETTE_FORMAT,
  ARIA_R504_HARDWARE_CONFIG,
  ARIA_R504_MACHINE_ID,
  ARIA_R504_TAPE_CONFIG,
  createDefaultAriaR504SessionExtension,
  evaluateCompactCassetteForAriaR504,
} from './AriaR504Config';
import type {
  AriaR504ChannelMode,
  AriaR504ChannelState,
  AriaR504SystemSessionExtension,
  AriaR504TelemetryData,
} from './AriaR504Types';

const BASE_SPEED_M_PER_SEC = ARIA_R504_TAPE_CONFIG.nominalSpeedCmPerSec.value / 100; // 0.09525 m/s
const COUNTER_UNITS_PER_METER = 7.7; // APPROXIMATION: 000..999 on C-60/C-90 @ 3¾ ips

function levelToGain(level01: number): number {
  const c = Math.max(0, Math.min(1, Number.isFinite(level01) ? level01 : 0));
  if (c <= 0.002) return 0;
  return Math.pow(c / 0.75, 1.65);
}

function equalPowerPanGains(pan: number): [number, number] {
  const p = Math.max(-1, Math.min(1, Number.isFinite(pan) ? pan : 0));
  const angle = ((p + 1) * 0.5) * (Math.PI * 0.5);
  return [Math.cos(angle), Math.sin(angle)];
}

export interface AriaR504StepInputs {
  /** External line/mic inputs for channels 1..4 (e.g., from MTR 6-4-2 TAPE LINE OUT 1..4). */
  chIn: readonly [number, number, number, number];
}

export interface AriaR504StepOutputs {
  /** Four individual off-tape/channel LINE OUT RCA outputs (connect to external mixer returns). */
  lineOut: [number, number, number, number];
  /** Stereo MONITOR OUT L/R (feeds headphones & MONITOR OUT RCA). */
  monitorOutL: number;
  monitorOutR: number;
  /** Stereo MIXDOWN OUT L/R (controlled by OUTPUT LEVEL). */
  mixdownOutL: number;
  mixdownOutR: number;
  /** Internal mono bounce SEND bus (pan centered, no automatic treble boost). */
  bounceBus: number;
}

/**
 * ARIA STUDIOTRACK IIII R504 (1984) — Grabador rack independiente de cuatro pistas.
 *
 * Reutiliza la infraestructura compartida de C.A.S.E. sin duplicar motores:
 * - SparseTapeMedium (4 pistas unidireccionales)
 * - TransportEngine (3¾ ips, ±10% pitch, Memory Stop en 000)
 * - MagneticTapeStage (CrO₂ / High Bias 70 µs)
 * - AriaNREncoder / AriaNRDecoder (sistema propietario aproximado, activo fijo)
 * - UniversalDspProcessorInstance (4 loops individuales U-Joint EFFECT SEND/RETURN)
 * - defaultCompactCassetteLibrary (matriz individual sobre los 20 perfiles)
 */
export class AriaR504System {
  public readonly machineId = ARIA_R504_MACHINE_ID;
  public readonly sampleRate: number;
  public readonly tape: SparseTapeMedium;
  public readonly transport: TransportEngine;

  private state: AriaR504SystemSessionExtension;
  private readonly nrEncoders: [AriaNREncoder, AriaNREncoder, AriaNREncoder, AriaNREncoder];
  private readonly nrDecoders: [AriaNRDecoder, AriaNRDecoder, AriaNRDecoder, AriaNRDecoder];
  private readonly tapeStages: [MagneticTapeStage, MagneticTapeStage, MagneticTapeStage, MagneticTapeStage];
  private readonly recHeads: [AriaR504RecordHeadStage, AriaR504RecordHeadStage, AriaR504RecordHeadStage, AriaR504RecordHeadStage];
  private readonly playHeads: [AriaR504PlaybackHeadStage, AriaR504PlaybackHeadStage, AriaR504PlaybackHeadStage, AriaR504PlaybackHeadStage];
  private readonly loopProcessors: [
    UniversalDspProcessorInstance,
    UniversalDspProcessorInstance,
    UniversalDspProcessorInstance,
    UniversalDspProcessorInstance,
  ];
  private readonly vuMeters: [
    ChannelMeterAccumulator,
    ChannelMeterAccumulator,
    ChannelMeterAccumulator,
    ChannelMeterAccumulator,
  ];
  private readonly meterSnapScratch: StageMeterTelemetry = { instant: 0, vu: 0, peak: 0, clip: false };
  private readonly trSnapScratch: TransportSnapshot = {
    state: 'STOP',
    positionMeters: 0,
    linearVelocityMetersPerSec: 0,
    headEngagement: 0,
    pitchFraction: 0,
    zeroReferenceMeters: 0,
  };
  private readonly stepOut: AriaR504StepOutputs = {
    lineOut: [0, 0, 0, 0],
    monitorOutL: 0,
    monitorOutR: 0,
    mixdownOutL: 0,
    mixdownOutR: 0,
    bounceBus: 0,
  };
  private readonly lastWrittenIdx: [number, number, number, number] = [-1, -1, -1, -1];
  private readonly lastWrittenFlux: [number, number, number, number] = [0, 0, 0, 0];
  private readonly eraseResidualLinear = Math.pow(
    10,
    ARIA_R504_TAPE_CONFIG.headProfile.eraseResidualDb.value / 20
  );
  private memoryStopTriggered = false;
  private disposed = false;

  constructor(options?: {
    sampleRate?: number;
    tape?: SparseTapeMedium;
    transport?: TransportEngine;
    initialState?: AriaR504SystemSessionExtension;
  }) {
    this.sampleRate = Math.max(8000, options?.sampleRate ?? PROJECT_SAMPLE_RATE);
    this.tape =
      options?.tape ??
      new SparseTapeMedium(85.725, BASE_SPEED_M_PER_SEC, this.sampleRate);
    this.transport =
      options?.transport ??
      new TransportEngine(
        85.725,
        ARIA_R504_HARDWARE_CONFIG.transport,
        ARIA_R504_CASSETTE_FORMAT,
        {
          hasZeroReturn: true,
          hasDualTapeSpeed: false,
          hasPitchEnableSwitch: false,
          hasMemorySearch: false,
        }
      );

    this.state = options?.initialState
      ? structuredClone(options.initialState)
      : createDefaultAriaR504SessionExtension();

    this.nrEncoders = [
      new AriaNREncoder(this.sampleRate),
      new AriaNREncoder(this.sampleRate),
      new AriaNREncoder(this.sampleRate),
      new AriaNREncoder(this.sampleRate),
    ];
    this.nrDecoders = [
      new AriaNRDecoder(this.sampleRate),
      new AriaNRDecoder(this.sampleRate),
      new AriaNRDecoder(this.sampleRate),
      new AriaNRDecoder(this.sampleRate),
    ];
    this.tapeStages = [
      new MagneticTapeStage(this.sampleRate, undefined, 0),
      new MagneticTapeStage(this.sampleRate, undefined, 1),
      new MagneticTapeStage(this.sampleRate, undefined, 2),
      new MagneticTapeStage(this.sampleRate, undefined, 3),
    ];
    this.recHeads = [
      new AriaR504RecordHeadStage(this.sampleRate, 0),
      new AriaR504RecordHeadStage(this.sampleRate, 1),
      new AriaR504RecordHeadStage(this.sampleRate, 2),
      new AriaR504RecordHeadStage(this.sampleRate, 3),
    ];
    this.playHeads = [
      new AriaR504PlaybackHeadStage(this.sampleRate, 0),
      new AriaR504PlaybackHeadStage(this.sampleRate, 1),
      new AriaR504PlaybackHeadStage(this.sampleRate, 2),
      new AriaR504PlaybackHeadStage(this.sampleRate, 3),
    ];
    this.loopProcessors = [
      new UniversalDspProcessorInstance(this.sampleRate),
      new UniversalDspProcessorInstance(this.sampleRate),
      new UniversalDspProcessorInstance(this.sampleRate),
      new UniversalDspProcessorInstance(this.sampleRate),
    ];
    this.vuMeters = [
      new ChannelMeterAccumulator(this.sampleRate),
      new ChannelMeterAccumulator(this.sampleRate),
      new ChannelMeterAccumulator(this.sampleRate),
      new ChannelMeterAccumulator(this.sampleRate),
    ];

    this.applyState(this.state);
  }

  public getState(): AriaR504SystemSessionExtension {
    return structuredClone(this.state);
  }

  public applyState(next: AriaR504SystemSessionExtension): void {
    this.state = structuredClone(next);
    const clampedPitch = Math.max(-0.1, Math.min(0.1, next.pitchFraction));
    this.state.pitchFraction = clampedPitch;
    this.transport.setPitch(clampedPitch);
    const snap = this.transport.getSnapshot();
    this.transport.restoreSnapshot({
      ...snap,
      zeroReferenceMeters: next.counterZeroMeters,
    });

    // Apply Compact Cassette profile strictly if compatible with R504
    const requestedProfile = defaultCompactCassetteLibrary.getById(next.activeCassetteProfileId);
    const effectiveProfile =
      requestedProfile && evaluateCompactCassetteForAriaR504(requestedProfile).isSelectable
        ? requestedProfile
        : defaultCompactCassetteLibrary.getById('tdk-sa')!;
    this.state.activeCassetteProfileId = effectiveProfile.id;
    const dspParams = getDspApplicationParamsForCompactCassette(effectiveProfile);

    for (let i = 0; i < 4; i++) {
      this.tapeStages[i].configure(
        dspParams.dspProfileId,
        dspParams.biasTrim,
        1.0,
        70, // R504 fixed 70 µs High Bias / CrO2
        dspParams.calibrationTrimDb
      );
      const loop = this.state.channels[i].loop;
      const procType: UniversalProcessorType = loop.uJointBridged ? 'bypass' : loop.processorType;
      this.loopProcessors[i].configure(procType, loop.params ?? {}, loop.uJointBridged);
    }
  }

  public setChannelMode(channelIndex: 0 | 1 | 2 | 3, mode: AriaR504ChannelMode): void {
    this.state.channels[channelIndex].mode = mode;
  }

  public setChannelLoop(
    channelIndex: 0 | 1 | 2 | 3,
    uJointBridged: boolean,
    processorType: UniversalProcessorType,
    params: Record<string, number> = {}
  ): void {
    this.state.channels[channelIndex].loop = {
      uJointBridged,
      processorType,
      params: { ...params },
    };
    this.loopProcessors[channelIndex].configure(
      uJointBridged ? 'bypass' : processorType,
      params,
      uJointBridged
    );
  }

  /**
   * Contacto momentáneo normalmente abierto del pedal remoto (REMOTE FOOT SWITCH).
   * Al cerrarse, activa grabación sobre todos los canales en estado REC.
   */
  public setFootswitchClosed(closed: boolean): void {
    const prev = this.state.footswitchClosed;
    this.state.footswitchClosed = Boolean(closed);
    if (closed && !prev) {
      const hasArmed = this.state.channels.some((c) => c.mode === 'rec');
      if (hasArmed && this.state.powerOn) {
        this.transport.pressRecord();
      }
    }
  }

  public resetCounter(): void {
    this.state.counterZeroMeters = this.transport.getPositionMeters();
    this.transport.resetZeroCounter();
    this.memoryStopTriggered = false;
  }

  public getCounterDigits(): number {
    const deltaMeters = this.transport.getPositionMeters() - this.state.counterZeroMeters;
    const raw = Math.round(deltaMeters * COUNTER_UNITS_PER_METER);
    return ((raw % 1000) + 1000) % 1000;
  }

  public selectCassetteProfile(profileId: string): { accepted: boolean; reason: string } {
    const profile = defaultCompactCassetteLibrary.getById(profileId);
    if (!profile) {
      return { accepted: false, reason: `Perfil "${profileId}" no encontrado en CompactCassetteLibrary.` };
    }
    const evalRow = evaluateCompactCassetteForAriaR504(profile);
    if (!evalRow.isSelectable) {
      return { accepted: false, reason: evalRow.reason };
    }
    this.state.activeCassetteProfileId = profile.id;
    const dspParams = getDspApplicationParamsForCompactCassette(profile);
    for (let i = 0; i < 4; i++) {
      this.tapeStages[i].configure(dspParams.dspProfileId, dspParams.biasTrim, 1.0, 70, dspParams.calibrationTrimDb);
    }
    return { accepted: true, reason: evalRow.reason };
  }

  public getRecordHeadStage(trackIndex: number): AriaR504RecordHeadStage | null {
    return trackIndex >= 0 && trackIndex < 4 ? this.recHeads[trackIndex] : null;
  }

  public getPlaybackHeadStage(trackIndex: number): AriaR504PlaybackHeadStage | null {
    return trackIndex >= 0 && trackIndex < 4 ? this.playHeads[trackIndex] : null;
  }

  public getNrEncoder(trackIndex: number): AriaNREncoder | null {
    return trackIndex >= 0 && trackIndex < 4 ? this.nrEncoders[trackIndex] : null;
  }

  public getNrDecoder(trackIndex: number): AriaNRDecoder | null {
    return trackIndex >= 0 && trackIndex < 4 ? this.nrDecoders[trackIndex] : null;
  }

  public reset(): void {
    for (let i = 0; i < 4; i++) {
      this.nrEncoders[i].reset();
      this.nrDecoders[i].reset();
      this.tapeStages[i].reset();
      this.recHeads[i].reset();
      this.playHeads[i].reset();
      this.loopProcessors[i].reset();
      this.vuMeters[i].reset();
      this.lastWrittenIdx[i] = -1;
      this.lastWrittenFlux[i] = 0;
    }
    this.memoryStopTriggered = false;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = 0; i < 4; i++) {
      this.loopProcessors[i].dispose();
    }
  }

  public isDisposed(): boolean {
    return this.disposed;
  }

  /**
   * Procesa una muestra de las 4 pistas y canales independientes del Aria R504.
   *
   * Regla estricta de estado REC / PLAY / SEND y Aria NR:
   * - PLAY: reproduce pista -> Head PLAY -> Tape PB -> AriaNRDecoder -> U-Joint Loop -> OUTPUT/PAN. Protege contra sobrescritura.
   * - SEND: reproduce pista -> Head PLAY -> Tape PB -> AriaNRDecoder -> U-Joint Loop -> OUTPUT -> bus de bounce mono (pan centrado, SIN compensación automática de agudos).
   * - REC: recibe (input externo * INPUT) o (bus de bounce si hay pistas en SEND; nunca la propia pista) -> U-Joint Loop -> AriaNREncoder -> Tape REC -> Head REC -> escritura en cinta.
   */
  public processSample(inputs: AriaR504StepInputs, advanceTransport = true): AriaR504StepOutputs {
    if (!this.state.powerOn || this.disposed) {
      this.stepOut.lineOut[0] = 0;
      this.stepOut.lineOut[1] = 0;
      this.stepOut.lineOut[2] = 0;
      this.stepOut.lineOut[3] = 0;
      this.stepOut.monitorOutL = 0;
      this.stepOut.monitorOutR = 0;
      this.stepOut.mixdownOutL = 0;
      this.stepOut.mixdownOutR = 0;
      this.stepOut.bounceBus = 0;
      return this.stepOut;
    }

    const prevPosMeters = this.transport.getPositionMeters();
    if (advanceTransport) {
      this.transport.step(1 / this.sampleRate);
    }
    this.transport.fillSnapshot(this.trSnapScratch);

    // Memory Stop stops REW strictly at 000 relative to counterZeroMeters (no digital autolocate)
    if (
      this.state.memoryStopEnabled &&
      this.trSnapScratch.state === 'REWIND' &&
      prevPosMeters > this.state.counterZeroMeters &&
      this.trSnapScratch.positionMeters <= this.state.counterZeroMeters
    ) {
      this.transport.seekToMeters(this.state.counterZeroMeters);
      this.transport.pressStop();
      this.memoryStopTriggered = true;
      this.transport.fillSnapshot(this.trSnapScratch);
    }

    const st = this.trSnapScratch.state;
    const hEng = this.trSnapScratch.headEngagement;
    const absVel = Math.abs(this.trSnapScratch.linearVelocityMetersPerSec);
    const speedRatio = absVel > 0 ? Math.max(0.5, Math.min(1.5, absVel / BASE_SPEED_M_PER_SEC)) : 1.0;
    const tapeSamplePos = this.trSnapScratch.positionMeters * (this.sampleRate / BASE_SPEED_M_PER_SEC);
    const headEngaged = hEng >= 0.85;
    const isPlaying = (st === 'PLAY' || st === 'RECORD') && headEngaged;
    const isRecordingTransport = st === 'RECORD' && headEngaged;

    // Pass 1: Read & decode PLAY and SEND tracks first so bounceBus has zero self-feedback and zero double-summing
    let bounceSum = 0;
    let sendCount = 0;
    let mixL = 0;
    let mixR = 0;
    let monL = 0;
    let monR = 0;
    const chMonitorSignals: [number, number, number, number] = [0, 0, 0, 0];

    for (let i = 0; i < 4; i++) {
      const ch = this.state.channels[i] as AriaR504ChannelState;
      this.playHeads[i].updateGeometry(hEng, Math.max(BASE_SPEED_M_PER_SEC * 0.5, absVel), 0);
      this.recHeads[i].updateGeometry(hEng, Math.max(BASE_SPEED_M_PER_SEC * 0.5, absVel));
      this.tapeStages[i].setTapeSpeedRatio(speedRatio);

      if (ch.mode === 'play' || ch.mode === 'send') {
        const rawFlux = isPlaying ? cubicHermiteRead(this.tape, i, tapeSamplePos) : 0;
        const headSig = this.playHeads[i].processSample(rawFlux);
        const tapeSig = this.tapeStages[i].processPlaybackSample(headSig, isPlaying);
        const decoded = this.nrDecoders[i].processSample(tapeSig);
        const afterLoop = ch.loop.uJointBridged
          ? decoded
          : this.loopProcessors[i].processMono(decoded);
        const outGain = levelToGain(ch.outputLevel);
        const chLineOut = afterLoop * outGain;

        this.stepOut.lineOut[i] = chLineOut;
        chMonitorSignals[i] = chLineOut;
        this.vuMeters[i].processSample(chLineOut, Math.abs(chLineOut) >= NOMINAL_0VU_INTERNAL * 1.9);

        if (ch.mode === 'send') {
          // Bounce mono: PAN is strictly centered; no automatic treble boost
          bounceSum += chLineOut;
          sendCount += 1;
        } else {
          // PLAY channel contributes to stereo mix according to OUT-PAN
          const [gL, gR] = equalPowerPanGains(ch.pan);
          mixL += chLineOut * gL;
          mixR += chLineOut * gR;
        }
      }
    }

    // Pass 2: Handle REC channels (strictly isolated from own playback to forbid feedback / self-recording)
    const rawIdx = Math.floor(tapeSamplePos);
    const totalSamples = this.tape.totalSamplesPerTrack;
    for (let i = 0; i < 4; i++) {
      const ch = this.state.channels[i];
      if (ch.mode !== 'rec') {
        this.lastWrittenIdx[i] = -1;
        continue;
      }

      const extSourceScale = ch.inputSource === 'mic' ? 1.85 : 1.0; // APPROXIMATION MIC vs LINE
      const extIn = inputs.chIn[i] * extSourceScale * levelToGain(ch.inputLevel);
      // If bouncing (sendCount > 0), destination REC track receives the mono bounce sum (plus any external input)
      const preLoop = sendCount > 0 ? bounceSum + extIn : extIn;
      const afterLoop = ch.loop.uJointBridged
        ? preLoop
        : this.loopProcessors[i].processMono(preLoop);

      // Proprietary Aria NR encoder acts exclusively in the record path before tape
      const encoded = this.nrEncoders[i].processSample(afterLoop);
      const tapeFlux = this.recHeads[i].processSample(this.tapeStages[i].processRecordSample(encoded));

      if (isRecordingTransport && rawIdx >= 0 && rawIdx < totalSamples) {
        const prevIdx = this.lastWrittenIdx[i];
        if (prevIdx < 0 || rawIdx <= prevIdx || rawIdx - prevIdx > 16) {
          const ex = this.tape.readSample(i, rawIdx);
          this.tape.writeSample(i, rawIdx, ex * this.eraseResidualLinear + tapeFlux);
        } else {
          const span = rawIdx - prevIdx;
          const prevFlux = this.lastWrittenFlux[i];
          for (let s = 1; s <= span; s++) {
            const writeIdx = prevIdx + s;
            if (writeIdx >= 0 && writeIdx < totalSamples) {
              const ex = this.tape.readSample(i, writeIdx);
              this.tape.writeSample(i, writeIdx, ex * this.eraseResidualLinear + prevFlux + (tapeFlux - prevFlux) * (s / span));
            }
          }
        }
        this.lastWrittenIdx[i] = rawIdx;
        this.lastWrittenFlux[i] = tapeFlux;
      } else {
        this.lastWrittenIdx[i] = -1;
      }

      const recMonitor = afterLoop * levelToGain(ch.outputLevel);
      this.stepOut.lineOut[i] = recMonitor;
      chMonitorSignals[i] = recMonitor;
      const [gL, gR] = equalPowerPanGains(ch.pan);
      mixL += recMonitor * gL;
      mixR += recMonitor * gR;
      this.vuMeters[i].processSample(afterLoop, Math.abs(afterLoop) >= NOMINAL_0VU_INTERNAL * 1.9);
    }

    // Monitor routing: MONITOR 1-4 (mono to both ears) or MIX (stereo)
    if (this.state.monitorSelect === 'mix') {
      monL = mixL;
      monR = mixR;
    } else {
      const idx = this.state.monitorSelect - 1;
      const soloSig = chMonitorSignals[idx] ?? 0;
      monL = soloSig;
      monR = soloSig;
    }

    const monGain = levelToGain(this.state.monitorLevel);
    const outGain = levelToGain(this.state.outputLevel);
    this.stepOut.monitorOutL = monL * monGain;
    this.stepOut.monitorOutR = monR * monGain;
    this.stepOut.mixdownOutL = mixL * outGain;
    this.stepOut.mixdownOutR = mixR * outGain;
    this.stepOut.bounceBus = bounceSum;

    return this.stepOut;
  }

  public fillTelemetry(target: AriaR504TelemetryData): AriaR504TelemetryData {
    target.active = this.state.powerOn && !this.disposed;
    for (let i = 0; i < 4; i++) {
      this.vuMeters[i].fillSnapshot(this.meterSnapScratch);
      target.vuMeters[i] = Math.max(0, Math.min(1.5, this.meterSnapScratch.vu / NOMINAL_0VU_INTERNAL));
      target.peakMeters[i] = Math.max(0, Math.min(2.0, this.meterSnapScratch.peak / NOMINAL_0VU_INTERNAL));
      target.clipLeds[i] = this.meterSnapScratch.clip;
    }
    target.counterDigits = this.getCounterDigits();
    target.memoryStopTriggered = this.memoryStopTriggered;
    this.transport.fillSnapshot(target.transport);
    target.isRecording = target.transport.state === 'RECORD' && target.transport.headEngagement >= 0.85;
    target.isPlaying = (target.transport.state === 'PLAY' || target.transport.state === 'RECORD') && target.transport.headEngagement >= 0.85;
    return target;
  }
}
