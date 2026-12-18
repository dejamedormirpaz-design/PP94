import { PROJECT_SAMPLE_RATE } from '../../audio/AudioStandard';
import { EqMtr642 } from '../../dsp/equalizers/EqMtr642';
import { PreampMtr642 } from '../../dsp/preamps/PreampMtr642';
import { NOMINAL_0VU_INTERNAL } from '../../dsp/preamps/TascamPreamp';
import { param } from '../Machine';
import type {
  Mtr642ChannelNumber,
  Mtr642ChannelState,
  Mtr642SessionState,
  Mtr642TelemetryData,
} from './Mtr642Types';

export const MTR_642_MIXER_ID = 'mtr-642' as const;
export const MTR_642_DISPLAY_NAME = 'MTR 6-4-2 (1984)' as const;

export const MTR_642_SPEC = Object.freeze({
  mixerId: MTR_642_MIXER_ID,
  displayName: MTR_642_DISPLAY_NAME,
  releaseYear: param(1984, 'VERIFIED', 'Home & Studio Recording (junio 1984); E&MM (julio 1984)'),
  inputChannels: param(6, 'VERIFIED', '6 canales de entrada (CH 1–2 externos, CH 3–6 retornos de cinta)'),
  groupBuses: param(4, 'VERIFIED', '4 grupos de grabación (GROUP 1/2 y GROUP 3/4 con PAN)'),
  stereoMasterBuses: param(2, 'VERIFIED', '2 buses principales estéreo L/R'),
  faderLengthMm: param(105, 'VERIFIED', 'Faders de canal de 105 mm'),
  eqBands: param('LOW 80 Hz / MID 2 kHz / HIGH 12 kHz (±18 dB)', 'VERIFIED', 'Home & Studio Recording (junio 1984)'),
  aux1Function: param('Foldback/cue mono (PRE/POST en CH 1–2; TAPE CUE en CH 3–6)', 'VERIFIED', 'Home & Studio Recording (junio 1984)'),
  aux2Function: param('Post-fader mono SEND / RETURN con PAN y asignación a grupos/estéreo', 'VERIFIED', 'Home & Studio Recording (junio 1984)'),
  metering: param('Red PPI peak LED post-EQ per channel (no VU meters)', 'VERIFIED', 'Home & Studio Recording (junio 1984)'),
  insertsStatus: param<null>(
    null,
    'PENDING',
    'La existencia de 6 inserciones independientes por canal no está confirmada por fuentes primarias; deshabilitadas y ocultas.'
  ),
  pflTalkback: param<null>(null, 'NOT_APPLICABLE', 'PFL y talkback no están documentados en la MTR 6-4-2'),
  sources: param(
    'Ian Gilby, "MTR 6-4-2 Mixer", Home & Studio Recording (junio 1984, muzines #4046); E&MM (julio 1984)',
    'VERIFIED',
    'Fuentes históricas consultadas'
  ),
});

function fader105mmToGain(level01: number): number {
  const c = Math.max(0, Math.min(1, Number.isFinite(level01) ? level01 : 0));
  if (c <= 0.002) return 0;
  return Math.pow(c / 0.75, 1.7);
}

function equalPowerPan(pan: number): [number, number] {
  const p = Math.max(-1, Math.min(1, Number.isFinite(pan) ? pan : 0));
  const angle = ((p + 1) * 0.5) * (Math.PI * 0.5);
  return [Math.cos(angle), Math.sin(angle)];
}

export function createDefaultMtr642SessionState(): Mtr642SessionState {
  const makeCh = (channelNumber: Mtr642ChannelNumber): Mtr642ChannelState => {
    const isTapeReturn = channelNumber >= 3;
    return {
      channelNumber,
      inputSource: isTapeReturn ? 'tape-return' : 'line',
      gainDb: isTapeReturn ? 0 : 30, // Compensates published -30 dB line pad on CH 1–2
      eqLowDb: 0,
      eqMidDb: 0,
      eqHighDb: 0,
      aux1Send: 0,
      aux1PrePost: 'pre',
      tapeCueEnabled: isTapeReturn,
      tapeCueLevel: isTapeReturn ? 0.65 : 0,
      monitorPan: channelNumber === 3 || channelNumber === 5 ? -0.4 : channelNumber === 4 || channelNumber === 6 ? 0.4 : 0,
      aux2Send: 0,
      pan: 0,
      assignGroup12: false,
      assignGroup34: false,
      assignStereoMix: true,
      fader: 0.75,
      insertStatus: 'PENDING',
    };
  };

  return {
    schemaVersion: 1,
    mixerId: 'mtr-642',
    powerOn: true,
    channels: [makeCh(1), makeCh(2), makeCh(3), makeCh(4), makeCh(5), makeCh(6)],
    aux1MasterLevel: 0.75,
    aux2SendMasterLevel: 0.75,
    aux2Return: {
      level: 0.75,
      pan: 0,
      assignGroup12: false,
      assignGroup34: false,
      assignStereoMix: true,
    },
    groupFaders: [0.75, 0.75, 0.75, 0.75],
    stereoMasterFader: 0.75,
    monitorLevel: 0.75,
    phonesLevel: 0.75,
    phonesAux1Level: 0.75,
    monitorPlayback2Track: false,
  };
}

export interface Mtr642StepInputs {
  /** External MIC/LINE inputs on CH 1–2 (and MIC inputs on CH 3–6 when not switched to tape-return). */
  channelInputs: readonly [number, number, number, number, number, number];
  /** Dedicated 4 off-tape returns feeding channels 3, 4, 5 and 6 (from recorder LINE OUT 1..4). */
  tapeReturns: readonly [number, number, number, number];
  /** Mono AUX 2 RETURN jack (external shared effect return). */
  aux2ReturnIn: number;
  /** Stereo 2 TRACK IN return (listened via MIX/PLAYBACK switch without repatching). */
  twoTrackInL: number;
  twoTrackInR: number;
}

export interface Mtr642StepOutputs {
  /** Four individual TAPE LINE OUT jacks feeding recorder record inputs 1..4. */
  tapeLineOut: [number, number, number, number];
  /** Main stereo mix bus L/R (STEREO OUTPUT). */
  stereoOutL: number;
  stereoOutR: number;
  /** Stereo MONITOR OUTPUT L/R (input mix + tape cue or 2 TRACK IN). */
  monitorOutL: number;
  monitorOutR: number;
  /** Stereo PHONES output. */
  phonesOutL: number;
  phonesOutR: number;
  /** Mono PHONES AUX 1 foldback output. */
  phonesAux1Out: number;
  /** Mono AUX 1 OUT foldback/cue output. */
  aux1Out: number;
  /** Mono AUX 2 SEND post-fader output. */
  aux2SendOut: number;
}

/**
 * Unidad DSP independiente **MTR 6-4-2 (1984)**.
 * Arquitectura real: 6 canales de entrada → 4 buses de grupo + 2 buses principales estéreo.
 * - Canales 1–2: fuentes externas (MIC / LINE -30 dB), AUX 1 PRE/POST.
 * - Canales 3–6: retornos de cinta off-tape + TAPE CUE + MONITOR PAN.
 * - Inserts por canal: estrictamente deshabilitados / PENDING.
 */
export class Mtr642MixerUnit {
  public readonly mixerId = MTR_642_MIXER_ID;
  public readonly sampleRate: number;
  private state: Mtr642SessionState;
  private readonly preamps: [PreampMtr642, PreampMtr642, PreampMtr642, PreampMtr642, PreampMtr642, PreampMtr642];
  private readonly eqs: [EqMtr642, EqMtr642, EqMtr642, EqMtr642, EqMtr642, EqMtr642];
  private readonly postEqPeaks: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  private readonly ppiLeds: [boolean, boolean, boolean, boolean, boolean, boolean] = [false, false, false, false, false, false];
  private readonly groupLevels: [number, number, number, number] = [0, 0, 0, 0];
  private stereoPeakL = 0;
  private stereoPeakR = 0;
  private readonly stepOut: Mtr642StepOutputs = {
    tapeLineOut: [0, 0, 0, 0],
    stereoOutL: 0,
    stereoOutR: 0,
    monitorOutL: 0,
    monitorOutR: 0,
    phonesOutL: 0,
    phonesOutR: 0,
    phonesAux1Out: 0,
    aux1Out: 0,
    aux2SendOut: 0,
  };
  private disposed = false;

  constructor(options?: { sampleRate?: number; initialState?: Mtr642SessionState }) {
    this.sampleRate = Math.max(8000, options?.sampleRate ?? PROJECT_SAMPLE_RATE);
    this.state = options?.initialState
      ? structuredClone(options.initialState)
      : createDefaultMtr642SessionState();
    this.preamps = [
      new PreampMtr642(),
      new PreampMtr642(),
      new PreampMtr642(),
      new PreampMtr642(),
      new PreampMtr642(),
      new PreampMtr642(),
    ];
    this.eqs = [
      new EqMtr642(this.sampleRate),
      new EqMtr642(this.sampleRate),
      new EqMtr642(this.sampleRate),
      new EqMtr642(this.sampleRate),
      new EqMtr642(this.sampleRate),
      new EqMtr642(this.sampleRate),
    ];
    this.applyState(this.state);
  }

  public getState(): Mtr642SessionState {
    return structuredClone(this.state);
  }

  public applyState(next: Mtr642SessionState): void {
    this.state = structuredClone(next);
    for (let i = 0; i < 6; i++) {
      const ch = this.state.channels[i];
      // Ensure pending inserts stay disabled regardless of external input
      (ch as { insertStatus: 'PENDING' }).insertStatus = 'PENDING';
      const isLinePad = (i === 0 || i === 1) && ch.inputSource === 'line';
      this.preamps[i].setGainDb(ch.gainDb);
      this.preamps[i].setLinePadActive(isLinePad);
      this.eqs[i].setBands(ch.eqLowDb, ch.eqMidDb, ch.eqHighDb, true);
    }
  }

  public reset(): void {
    for (let i = 0; i < 6; i++) {
      this.preamps[i].reset();
      this.eqs[i].reset();
      this.postEqPeaks[i] = 0;
      this.ppiLeds[i] = false;
    }
    this.groupLevels[0] = 0;
    this.groupLevels[1] = 0;
    this.groupLevels[2] = 0;
    this.groupLevels[3] = 0;
    this.stereoPeakL = 0;
    this.stereoPeakR = 0;
  }

  public dispose(): void {
    this.disposed = true;
  }

  public isDisposed(): boolean {
    return this.disposed;
  }

  public processSample(inputs: Mtr642StepInputs, includeNoise = true): Mtr642StepOutputs {
    if (!this.state.powerOn || this.disposed) {
      this.stepOut.tapeLineOut[0] = 0;
      this.stepOut.tapeLineOut[1] = 0;
      this.stepOut.tapeLineOut[2] = 0;
      this.stepOut.tapeLineOut[3] = 0;
      this.stepOut.stereoOutL = 0;
      this.stepOut.stereoOutR = 0;
      this.stepOut.monitorOutL = 0;
      this.stepOut.monitorOutR = 0;
      this.stepOut.phonesOutL = 0;
      this.stepOut.phonesOutR = 0;
      this.stepOut.phonesAux1Out = 0;
      this.stepOut.aux1Out = 0;
      this.stepOut.aux2SendOut = 0;
      return this.stepOut;
    }

    let g1 = 0;
    let g2 = 0;
    let g3 = 0;
    let g4 = 0;
    let stL = 0;
    let stR = 0;
    let aux1Sum = 0;
    let aux2Sum = 0;
    let cueL = 0;
    let cueR = 0;

    const ppiThreshold = NOMINAL_0VU_INTERNAL * 2.5; // Post-EQ peak indicator threshold (~+8 dB over 0 VU)

    for (let i = 0; i < 6; i++) {
      const ch = this.state.channels[i];
      const isTapeCh = i >= 2;
      const rawIn =
        isTapeCh && ch.inputSource === 'tape-return'
          ? inputs.tapeReturns[i - 2]
          : inputs.channelInputs[i];

      const preOut = this.preamps[i].processSample(rawIn, includeNoise);
      // 6 channel inserts intentionally NOT instantiated/processed while status === 'PENDING'
      const eqOut = this.eqs[i].processSample(preOut);

      // Post-EQ red PPI peak LED per channel
      const absPostEq = Math.abs(eqOut);
      this.postEqPeaks[i] = absPostEq > this.postEqPeaks[i] ? absPostEq : this.postEqPeaks[i] * 0.9992;
      this.ppiLeds[i] = this.postEqPeaks[i] >= ppiThreshold;

      const faderGain = fader105mmToGain(ch.fader);
      const postFader = eqOut * faderGain;

      // AUX 1: PRE/POST on CH 1–2; TAPE CUE off-tape monitoring on CH 3–6
      if (!isTapeCh) {
        const aux1Src = ch.aux1PrePost === 'pre' ? eqOut : postFader;
        aux1Sum += aux1Src * fader105mmToGain(ch.aux1Send);
      } else if (ch.tapeCueEnabled) {
        const cueSig = inputs.tapeReturns[i - 2] * fader105mmToGain(ch.tapeCueLevel);
        const [mL, mR] = equalPowerPan(ch.monitorPan);
        cueL += cueSig * mL;
        cueR += cueSig * mR;
        // Tape cue also feeds mono foldback AUX 1 when enabled
        aux1Sum += cueSig * fader105mmToGain(ch.aux1Send);
      }

      // AUX 2: fixed post-fader mono send
      aux2Sum += postFader * fader105mmToGain(ch.aux2Send);

      // Explicit group and stereo mix bus routing (pan steers odd/even within each pair)
      const [pL, pR] = equalPowerPan(ch.pan);
      if (ch.assignGroup12) {
        g1 += postFader * pL;
        g2 += postFader * pR;
      }
      if (ch.assignGroup34) {
        g3 += postFader * pL;
        g4 += postFader * pR;
      }
      if (ch.assignStereoMix) {
        stL += postFader * pL;
        stR += postFader * pR;
      }
    }

    // AUX 2 RETURN mono -> assignable to groups 1/2, 3/4 and/or stereo mix via AUX 2 PAN
    const ret = this.state.aux2Return;
    const retSig = inputs.aux2ReturnIn * fader105mmToGain(ret.level);
    const [rL, rR] = equalPowerPan(ret.pan);
    if (ret.assignGroup12) {
      g1 += retSig * rL;
      g2 += retSig * rR;
    }
    if (ret.assignGroup34) {
      g3 += retSig * rL;
      g4 += retSig * rR;
    }
    if (ret.assignStereoMix) {
      stL += retSig * rL;
      stR += retSig * rR;
    }

    // Four group master faders -> TAPE LINE OUT 1..4
    const gf = this.state.groupFaders;
    const tOut1 = g1 * fader105mmToGain(gf[0]);
    const tOut2 = g2 * fader105mmToGain(gf[1]);
    const tOut3 = g3 * fader105mmToGain(gf[2]);
    const tOut4 = g4 * fader105mmToGain(gf[3]);

    this.stepOut.tapeLineOut[0] = tOut1;
    this.stepOut.tapeLineOut[1] = tOut2;
    this.stepOut.tapeLineOut[2] = tOut3;
    this.stepOut.tapeLineOut[3] = tOut4;

    this.groupLevels[0] = Math.abs(tOut1);
    this.groupLevels[1] = Math.abs(tOut2);
    this.groupLevels[2] = Math.abs(tOut3);
    this.groupLevels[3] = Math.abs(tOut4);

    // Stereo master bus L/R
    const stMasterGain = fader105mmToGain(this.state.stereoMasterFader);
    const finalStL = stL * stMasterGain;
    const finalStR = stR * stMasterGain;
    this.stepOut.stereoOutL = finalStL;
    this.stepOut.stereoOutR = finalStR;
    this.stereoPeakL = Math.abs(finalStL);
    this.stereoPeakR = Math.abs(finalStR);

    // AUX outputs
    const aux1Out = aux1Sum * fader105mmToGain(this.state.aux1MasterLevel);
    const aux2SendOut = aux2Sum * fader105mmToGain(this.state.aux2SendMasterLevel);
    this.stepOut.aux1Out = aux1Out;
    this.stepOut.aux2SendOut = aux2SendOut;

    // MIX / PLAYBACK switch lets operator monitor 2 TRACK IN without repatching
    const monSrcL = this.state.monitorPlayback2Track ? inputs.twoTrackInL : finalStL + cueL;
    const monSrcR = this.state.monitorPlayback2Track ? inputs.twoTrackInR : finalStR + cueR;
    const monGain = fader105mmToGain(this.state.monitorLevel);
    const phonesGain = fader105mmToGain(this.state.phonesLevel);
    const phonesAux1Gain = fader105mmToGain(this.state.phonesAux1Level);

    this.stepOut.monitorOutL = monSrcL * monGain;
    this.stepOut.monitorOutR = monSrcR * monGain;
    this.stepOut.phonesOutL = monSrcL * phonesGain;
    this.stepOut.phonesOutR = monSrcR * phonesGain;
    this.stepOut.phonesAux1Out = aux1Out * phonesAux1Gain;

    return this.stepOut;
  }

  public fillTelemetry(target: Mtr642TelemetryData): Mtr642TelemetryData {
    for (let i = 0; i < 6; i++) {
      target.ppiPeakLeds[i] = this.ppiLeds[i];
      target.channelPostEqPeaks[i] = this.postEqPeaks[i];
    }
    for (let g = 0; g < 4; g++) {
      target.groupLevels[g] = this.groupLevels[g];
    }
    target.stereoOutPeakL = this.stereoPeakL;
    target.stereoOutPeakR = this.stereoPeakR;
    return target;
  }
}
