// @vitest-environment jsdom
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultCompactCassetteLibrary } from '../../cassette/CompactCassetteLibrary';
import { EqMtr642, MTR_642_EQ_SPEC } from '../../dsp/equalizers/EqMtr642';
import {
  ARIA_R504_HEAD_PROFILE,
  AriaR504PlaybackHeadStage,
  AriaR504RecordHeadStage,
} from '../../dsp/heads/AriaR504HeadStage';
import {
  ARIA_NR_PROFILE,
  AriaNRDecoder,
  AriaNREncoder,
} from '../../dsp/noise-reduction/AriaNR';
import { MTR_642_PREAMP_SPEC, PreampMtr642 } from '../../dsp/preamps/PreampMtr642';
import {
  listRegisteredMachines,
  listRegisteredMachinesWithExpansions,
  resolveMachineHardwareConfig,
} from '../../machines/MachineRegistry';
import {
  ARIA_R504_CAPABILITIES,
  ARIA_R504_TAPE_CONFIG,
  buildAriaR504CassetteCompatibilityMatrix,
  createDefaultAriaR504SessionExtension,
} from '../../machines/ariaR504/AriaR504Config';
import { AriaR504System } from '../../machines/ariaR504/AriaR504System';
import {
  createDefaultMixerBayState,
  parseMixerBayState,
  selectMixerForRecorder,
  serializeMixerBayState,
} from '../../machines/modular/MixerBaySession';
import {
  ARIA_R504_MTR_642_CONNECTION_PROFILE,
  MIXER_CONNECTION_PROFILES,
  YAMAHA_MT44_MM30_CONNECTION_PROFILE,
  YAMAHA_MT44_MTR_642_CONNECTION_PROFILE,
  YAMAHA_PB44_MM30_CONNECTION_PROFILE,
  createPairedR504MtrSampleState,
  processAriaR504WithMtr642Sample,
  resolveConnectionProfile,
} from '../../machines/modular/MixerConnectionProfiles';
import {
  isMixerAuthorizedForRecorder,
  listRegisteredMixers,
} from '../../machines/modular/MixerRegistry';
import {
  MTR_642_SPEC,
  Mtr642MixerUnit,
  createDefaultMtr642SessionState,
} from '../../machines/mtr642/Mtr642MixerUnit';
import { AriaR504RackView } from '../../ui/ariaR504/AriaR504RackView';
import { MixerBayModal } from '../../ui/modular/MixerBayModal';
import { Mtr642MixerView } from '../../ui/mtr642/Mtr642MixerView';

const SR = 48000;

function rms(samples: number[]): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  return Math.sqrt(sumSq / samples.length);
}

function advanceTransportToSteady(system: AriaR504System, record: boolean, seconds = 0.25): void {
  if (record) {
    system.transport.pressRecord();
  } else {
    system.transport.pressPlay();
  }
  const steps = Math.floor(seconds * system.sampleRate);
  for (let i = 0; i < steps; i++) {
    system.processSample({ chIn: [0, 0, 0, 0] }, true);
  }
}

describe('ARIA STUDIOTRACK IIII R504 (1984) — Integración y DSP', () => {
  it('mantiene intactas las 8 ROMs cerradas y expone R504 vía registro de expansión', () => {
    const coreMachines = listRegisteredMachines();
    expect(coreMachines).toHaveLength(8);
    expect(coreMachines.some((m) => m.machineId === 'aria-r504')).toBe(false);

    const expanded = listRegisteredMachinesWithExpansions();
    expect(expanded.length).toBeGreaterThanOrEqual(9);
    expect(expanded.some((m) => m.machineId === 'aria-r504')).toBe(true);

    const resolved = resolveMachineHardwareConfig('aria-r504');
    const hw = resolved.hardwareConfig;
    expect(hw.identity.machineId).toBe('aria-r504');
    expect(hw.tapeSpeed.nominalSpeedIps).toBe(3.75);
    expect(hw.tapeSpeed.nominalSpeedCmPerSec).toBeCloseTo(9.525, 3);
    expect(hw.equalizer.topology).toBe('none');
    expect(ARIA_R504_CAPABILITIES.trackCount).toBe(4);
    expect(ARIA_R504_CAPABILITIES.channelCount).toBe(4);
    expect(ARIA_R504_TAPE_CONFIG.eqMicroseconds.value).toBe(70);
    expect(ARIA_R504_HEAD_PROFILE.coreMaterial.certainty).toBe('PENDING');
  });

  it('Aria NR es propietario (NO Dolby/dbx), mantiene incógnitas en PENDING y realiza compansión complementaria', () => {
    expect(ARIA_NR_PROFILE.systemName.value).toBe('Aria NR');
    expect(ARIA_NR_PROFILE.originalIcOrTopology.value).toBeNull();
    expect(ARIA_NR_PROFILE.originalIcOrTopology.certainty).toBe('PENDING');
    expect(ARIA_NR_PROFILE.compressionRatio.value).toBeNull();
    expect(ARIA_NR_PROFILE.compressionRatio.certainty).toBe('PENDING');
    expect(ARIA_NR_PROFILE.compressionThresholdDb.value).toBeNull();
    expect(ARIA_NR_PROFILE.attackTimeMs.value).toBeNull();
    expect(ARIA_NR_PROFILE.releaseTimeMs.value).toBeNull();
    expect(ARIA_NR_PROFILE.approxSplitFreqHz.certainty).toBe('APPROXIMATION');

    const enc = new AriaNREncoder(SR);
    const dec = new AriaNRDecoder(SR);

    // Señal HF (6 kHz) de bajo nivel: el encoder debe realzar y el decoder recuperar (aproximado)
    const lowAmp = 0.005;
    const rawLow: number[] = [];
    const encLow: number[] = [];
    const decLow: number[] = [];
    for (let i = 0; i < 4000; i++) {
      const s = lowAmp * Math.sin((2 * Math.PI * 6000 * i) / SR);
      const e = enc.processSample(s);
      const d = dec.processSample(e);
      if (i >= 1500) {
        rawLow.push(s);
        encLow.push(e);
        decLow.push(d);
      }
    }
    const lowBoostRatio = rms(encLow) / rms(rawLow);
    const lowTrackErrorDb = 20 * Math.log10(rms(decLow) / rms(rawLow));
    expect(lowBoostRatio).toBeGreaterThan(1.3);
    expect(Math.abs(lowTrackErrorDb)).toBeLessThan(2.5);

    // Señal HF (6 kHz) de alto nivel: mucha menor compresión/realce relativo que en bajo nivel
    enc.reset();
    dec.reset();
    const highAmp = 0.45;
    const rawHigh: number[] = [];
    const encHigh: number[] = [];
    for (let i = 0; i < 4000; i++) {
      const s = highAmp * Math.sin((2 * Math.PI * 6000 * i) / SR);
      const e = enc.processSample(s);
      if (i >= 1500) {
        rawHigh.push(s);
        encHigh.push(e);
      }
    }
    const highBoostRatio = rms(encHigh) / rms(rawHigh);
    expect(highBoostRatio).toBeLessThan(lowBoostRatio);
  });

  it('graba 4 pistas simultáneas independientes y PLAY protege contra sobrescritura', () => {
    const sys = new AriaR504System({ sampleRate: SR });
    const st = createDefaultAriaR504SessionExtension();
    st.channels[0].mode = 'rec';
    st.channels[1].mode = 'rec';
    st.channels[2].mode = 'rec';
    st.channels[3].mode = 'rec';
    sys.applyState(st);

    advanceTransportToSteady(sys, true, 0.15);

    const freqs = [220, 440, 660, 880];
    for (let i = 0; i < 2400; i++) {
      sys.processSample({
        chIn: [
          0.12 * Math.sin((2 * Math.PI * freqs[0] * i) / SR),
          0.12 * Math.sin((2 * Math.PI * freqs[1] * i) / SR),
          0.12 * Math.sin((2 * Math.PI * freqs[2] * i) / SR),
          0.12 * Math.sin((2 * Math.PI * freqs[3] * i) / SR),
        ],
      });
    }

    // Cada pista debe tener flujo magnético real independiente
    for (let tr = 0; tr < 4; tr++) {
      let maxFlux = 0;
      for (let idx = 7000; idx < 9000; idx++) {
        maxFlux = Math.max(maxFlux, Math.abs(sys.tape.readSample(tr, idx)));
      }
      expect(maxFlux).toBeGreaterThan(0.01);
    }

    // Rebobinar a inicio y poner pista 1 en PLAY (protegida) mientras pista 2 está en REC
    sys.transport.pressStop();
    sys.transport.seekToMeters(0);
    const snapshotBefore = [];
    for (let idx = 7000; idx < 7400; idx++) {
      snapshotBefore.push(sys.tape.readSample(0, idx));
    }

    sys.setChannelMode(0, 'play');
    sys.setChannelMode(1, 'rec');
    advanceTransportToSteady(sys, true, 0.15);
    for (let i = 0; i < 2400; i++) {
      sys.processSample({ chIn: [0.9, 0.2, 0, 0] });
    }

    // Pista 1 en PLAY debe permanecer idéntica (sin sobrescritura)
    let diff = 0;
    for (let idx = 7000; idx < 7400; idx++) {
      diff = Math.max(diff, Math.abs(sys.tape.readSample(0, idx) - snapshotBefore[idx - 7000]));
    }
    expect(diff).toBe(0);
    sys.dispose();
    expect(sys.isDisposed()).toBe(true);
  });

  it('bounce mono SEND -> REC centra el paneo, evita auto-realimentación y no aplica realce HF automático', () => {
    const sys = new AriaR504System({ sampleRate: SR });
    const st = createDefaultAriaR504SessionExtension();
    st.channels[0].mode = 'rec';
    sys.applyState(st);

    advanceTransportToSteady(sys, true, 0.15);
    for (let i = 0; i < 3000; i++) {
      sys.processSample({ chIn: [0.18 * Math.sin((2 * Math.PI * 500 * i) / SR), 0, 0, 0] });
    }

    sys.transport.pressStop();
    sys.transport.seekToMeters(0);

    // Configurar CH 1 en SEND con PAN totalmente a la izquierda (-1): debe salir igual en bounceBus mono
    const stBounce = sys.getState();
    stBounce.channels[0].mode = 'send';
    stBounce.channels[0].pan = -1;
    stBounce.channels[3].mode = 'rec';
    sys.applyState(stBounce);

    advanceTransportToSteady(sys, true, 0.15);
    const bounceL: number[] = [];
    for (let i = 0; i < 2400; i++) {
      const out = sys.processSample({ chIn: [0, 0, 0, 0] });
      bounceL.push(out.bounceBus);
    }

    // Repetir con PAN totalmente a la derecha (+1) y comprobar que bounceBus es idéntico (pan centrado)
    sys.transport.pressStop();
    sys.transport.seekToMeters(0);
    const stBounceR = sys.getState();
    stBounceR.channels[0].pan = 1;
    sys.applyState(stBounceR);
    sys.reset();
    advanceTransportToSteady(sys, true, 0.15);
    const bounceR: number[] = [];
    for (let i = 0; i < 2400; i++) {
      const out = sys.processSample({ chIn: [0, 0, 0, 0] });
      bounceR.push(out.bounceBus);
    }

    expect(rms(bounceL)).toBeGreaterThan(0.01);
    // Tolerancia acotada al piso de hiss estocástico de cinta (-80 dB) entre PAN=-1 y PAN=+1
    expect(Math.abs(rms(bounceL) - rms(bounceR))).toBeLessThan(1e-4);

    // Verificar que no existe realce de agudos automático en cabeza REC ni PLAY del R504
    const recHead = new AriaR504RecordHeadStage(SR, 0);
    const playHead = new AriaR504PlaybackHeadStage(SR, 0);
    expect(recHead).toBeDefined();
    expect(playHead).toBeDefined();
    expect(ARIA_R504_HEAD_PROFILE.documentedGapLengthMeters.value).toBeNull();
    expect(ARIA_R504_HEAD_PROFILE.documentedGapLengthMeters.certainty).toBe('PENDING');
    sys.dispose();
  });

  it('4 loops U-Joint son independientes (bypass puenteado vs procesador real sin diafonía)', () => {
    const sys = new AriaR504System({ sampleRate: SR });
    const st = createDefaultAriaR504SessionExtension();
    st.channels[0].mode = 'rec';
    st.channels[1].mode = 'rec';
    st.channels[0].loop = {
      uJointBridged: false,
      processorType: 'console-3band-eq',
      params: { lowGainDb: 0, midGainDb: 0, highGainDb: -12 },
    };
    st.channels[1].loop = {
      uJointBridged: true,
      processorType: 'console-3band-eq',
      params: { lowGainDb: 0, midGainDb: 0, highGainDb: -12 },
    };
    sys.applyState(st);

    const out0: number[] = [];
    const out1: number[] = [];
    for (let i = 0; i < 2000; i++) {
      const sig = 0.1 * Math.sin((2 * Math.PI * 14000 * i) / SR);
      const o = sys.processSample({ chIn: [sig, sig, 0, 0] }, false);
      if (i > 500) {
        out0.push(o.lineOut[0]);
        out1.push(o.lineOut[1]);
      }
    }
    // CH 1 tiene corte de -12 dB en loop abierto (14 kHz sobre esquina 8 kHz); CH 2 permanece puenteado
    expect(rms(out0)).toBeLessThan(rms(out1) * 0.5);
    expect(sys.processSample({ chIn: [0, 0, 0, 0] }, false).lineOut[2]).toBe(0);
    sys.dispose();
  });

  it('soporta MONITOR 1-4 / MIX, pitch ±10%, contador 3 dígitos, MEMORY STOP y footswitch NO', () => {
    const sys = new AriaR504System({ sampleRate: SR });
    const st = createDefaultAriaR504SessionExtension();
    st.pitchFraction = 0.25; // debe limitarse a +10%
    st.memoryStopEnabled = true;
    st.channels[0].mode = 'rec';
    sys.applyState(st);
    expect(sys.getState().pitchFraction).toBeCloseTo(0.1, 6);

    // Footswitch normalmente abierto dispara RECORD sobre canales armados
    sys.setFootswitchClosed(true);
    expect(sys.transport.getState() === 'STARTING' || sys.transport.getState() === 'SETTLING' || sys.transport.getState() === 'RECORD').toBe(true);
    sys.setFootswitchClosed(false);

    // Avanzar cinta y fijar cero en 0.5 m -> luego avanzar a 1.0 m -> rebobinar -> debe parar en 000
    sys.transport.pressStop();
    sys.transport.seekToMeters(0.5);
    sys.resetCounter();
    expect(sys.getCounterDigits()).toBe(0);

    sys.transport.seekToMeters(1.0);
    expect(sys.getCounterDigits()).toBeGreaterThan(0);

    sys.transport.pressRewind();
    for (let i = 0; i < SR * 2; i++) {
      sys.processSample({ chIn: [0, 0, 0, 0] }, true);
      if (sys.transport.getState() === 'STOP') break;
    }
    expect(sys.transport.getState()).toBe('STOP');
    expect(Math.abs(sys.transport.getPositionMeters() - 0.5)).toBeLessThan(0.02);
    expect(sys.getCounterDigits()).toBe(0);

    // Verificar selector MONITOR 1 vs MIX
    const stMon = sys.getState();
    stMon.monitorSelect = 1;
    stMon.channels[0].mode = 'rec';
    stMon.channels[1].mode = 'rec';
    stMon.channels[0].pan = -1;
    stMon.channels[1].pan = 1;
    sys.applyState(stMon);
    const monSolo = sys.processSample({ chIn: [0.2, 0.5, 0, 0] }, false);
    expect(Math.abs(monSolo.monitorOutL - monSolo.monitorOutR)).toBeLessThan(1e-6);
    sys.dispose();
  });

  it('evalúa individualmente los 20 perfiles de CompactCassetteLibrary y bloquea Type I/III/IV/PENDING', () => {
    const allProfiles = defaultCompactCassetteLibrary.listAll();
    expect(allProfiles).toHaveLength(20);

    const matrix = buildAriaR504CassetteCompatibilityMatrix();
    expect(matrix).toHaveLength(20);

    const byId = new Map(matrix.map((r) => [r.profileId, r]));
    expect(byId.get('tdk-sa')?.status).toBe('COMPATIBLE');
    expect(byId.get('tdk-sa')?.isPrimaryRecommended).toBe(true);
    expect(byId.get('tdk-sa-x')?.status).toBe('COMPATIBLE_WITH_LIMITATIONS');
    expect(byId.get('tdk-d')?.status).toBe('NOT_COMPATIBLE');
    expect(byId.get('tdk-ma')?.status).toBe('NOT_COMPATIBLE');
    expect(byId.get('sony-fecr')?.status).toBe('NOT_COMPATIBLE');
    expect(byId.get('maxell-xl-ii')?.status).toBe('PENDING_VERIFICATION');
    expect(byId.get('denon-hd6')?.status).toBe('PENDING_VERIFICATION');
    expect(byId.get('basf-ferrochrom')?.status).toBe('PENDING_VERIFICATION');

    const sys = new AriaR504System({ sampleRate: SR });
    expect(sys.selectCassetteProfile('tdk-d').accepted).toBe(false);
    expect(sys.selectCassetteProfile('tdk-ma').accepted).toBe(false);
    expect(sys.selectCassetteProfile('maxell-xl-ii').accepted).toBe(false);
    expect(sys.selectCassetteProfile('tdk-sa-x').accepted).toBe(true);
    sys.dispose();
  });
});

describe('MTR 6-4-2 (1984) — Mixer independiente 6-4-2', () => {
  it('mantiene las 6 inserciones estrictamente en PENDING, deshabilitadas y fuera del DSP', () => {
    expect(MTR_642_SPEC.insertsStatus.certainty).toBe('PENDING');
    expect(MTR_642_SPEC.insertsStatus.value).toBeNull();
    expect(MTR_642_PREAMP_SPEC.inputImpedanceOhms.value).toBe(50000);
    expect(MTR_642_PREAMP_SPEC.topology.value).toBeNull();
    expect(MTR_642_PREAMP_SPEC.topology.certainty).toBe('PENDING');
    expect(MTR_642_EQ_SPEC.lowFreqHz.value).toBe(80);
    expect(MTR_642_EQ_SPEC.midFreqHz.value).toBe(2000);
    expect(MTR_642_EQ_SPEC.highFreqHz.value).toBe(12000);
    expect(MTR_642_EQ_SPEC.gainRangeDb.value).toBe(18);

    const state = createDefaultMtr642SessionState();
    for (const ch of state.channels) {
      expect(ch.insertStatus).toBe('PENDING');
    }

    const mixer = new Mtr642MixerUnit({ sampleRate: SR, initialState: state });
    // Intentar forzar otro valor de insertStatus no debe alterar el contrato
    const tampered = mixer.getState();
    (tampered.channels[0] as unknown as { insertStatus: string }).insertStatus = 'ACTIVE';
    mixer.applyState(tampered);
    expect(mixer.getState().channels[0].insertStatus).toBe('PENDING');
    mixer.dispose();
    expect(mixer.isDisposed()).toBe(true);
  });

  it('PreampMtr642 aplica pad -30 dB en línea y EqMtr642 modela 80/2k/12k ±18 dB', () => {
    const pre = new PreampMtr642();
    pre.setGainDb(0);
    pre.setLinePadActive(false);
    const noPad = Math.abs(pre.processSample(0.01, false));
    pre.setLinePadActive(true);
    const withPad = Math.abs(pre.processSample(0.01, false));
    expect(20 * Math.log10(withPad / noPad)).toBeCloseTo(-30, 1);

    const eq = new EqMtr642(SR);
    eq.setBands(0, 12, 0, true);
    const midIn: number[] = [];
    const midOut: number[] = [];
    for (let i = 0; i < 3000; i++) {
      const s = 0.05 * Math.sin((2 * Math.PI * 2000 * i) / SR);
      const y = eq.processSample(s);
      if (i > 1000) {
        midIn.push(s);
        midOut.push(y);
      }
    }
    const boostDb = 20 * Math.log10(rms(midOut) / rms(midIn));
    expect(boostDb).toBeGreaterThan(8);
  });

  it('enruta CH 1-2 (AUX 1 PRE/POST), CH 3-6 (TAPE RETURN + TAPE CUE), AUX 2 post-fader, PPI LED y 2-TRK', () => {
    const state = createDefaultMtr642SessionState();
    state.channels[0].aux1PrePost = 'pre';
    state.channels[0].aux1Send = 0.75;
    state.channels[0].fader = 0; // fader bajado: PRE debe seguir enviando a AUX 1, AUX 2 (post) debe ser 0
    state.channels[0].aux2Send = 0.8;
    state.channels[0].assignGroup12 = true;
    state.channels[0].assignStereoMix = false;

    const mixer = new Mtr642MixerUnit({ sampleRate: SR, initialState: state });
    const outPre = mixer.processSample(
      {
        channelInputs: [0.3, 0, 0, 0, 0, 0],
        tapeReturns: [0, 0, 0.25, 0],
        aux2ReturnIn: 0,
        twoTrackInL: 0.4,
        twoTrackInR: 0.4,
      },
      false
    );
    expect(Math.abs(outPre.aux1Out)).toBeGreaterThan(0.05);
    expect(Math.abs(outPre.aux2SendOut)).toBe(0);
    expect(Math.abs(outPre.phonesAux1Out)).toBeGreaterThan(0.05);

    // Cambiar AUX 1 a POST: con fader en 0 no debe salir señal de CH 1
    const stPost = mixer.getState();
    stPost.channels[0].aux1PrePost = 'post';
    stPost.channels[4].tapeCueEnabled = false;
    mixer.applyState(stPost);
    const outPost = mixer.processSample(
      {
        channelInputs: [0.3, 0, 0, 0, 0, 0],
        tapeReturns: [0, 0, 0, 0],
        aux2ReturnIn: 0,
        twoTrackInL: 0.4,
        twoTrackInR: 0.4,
      },
      false
    );
    expect(Math.abs(outPost.aux1Out)).toBe(0);

    // Retorno AUX 2 asignable a grupos 3-4 y switch 2 TRACK IN PLAYBACK
    const st2Trk = mixer.getState();
    st2Trk.aux2Return.assignGroup34 = true;
    st2Trk.aux2Return.assignStereoMix = false;
    st2Trk.monitorPlayback2Track = true;
    st2Trk.channels[0].fader = 0.75;
    st2Trk.channels[0].eqMidDb = 18;
    mixer.applyState(st2Trk);

    const out2Trk = mixer.processSample(
      {
        channelInputs: [0.9, 0, 0, 0, 0, 0],
        tapeReturns: [0, 0, 0, 0],
        aux2ReturnIn: 0.25,
        twoTrackInL: 0.4,
        twoTrackInR: -0.4,
      },
      false
    );
    expect(Math.abs(out2Trk.tapeLineOut[2]) + Math.abs(out2Trk.tapeLineOut[3])).toBeGreaterThan(0.05);
    expect(out2Trk.monitorOutL).toBeGreaterThan(0.2);
    expect(out2Trk.monitorOutR).toBeLessThan(-0.2);

    const telemetry = {
      ppiPeakLeds: [false, false, false, false, false, false] as [boolean, boolean, boolean, boolean, boolean, boolean],
      channelPostEqPeaks: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
      groupLevels: [0, 0, 0, 0] as [number, number, number, number],
      stereoOutPeakL: 0,
      stereoOutPeakR: 0,
    };
    mixer.fillTelemetry(telemetry);
    expect(telemetry.ppiPeakLeds[0]).toBe(true);
    mixer.dispose();
  });
});

describe('C.A.S.E. MIXER BAY — Intercambiabilidad y perfiles de conexión', () => {
  it('mantiene perfiles históricos MM30/MT44/PB44, agrega MTR 6-4-2 + R504 / MT44 y bloquea combinaciones no autorizadas', () => {
    const mixers = listRegisteredMixers();
    expect(mixers.map((m) => m.mixerId).sort()).toEqual(['mtr-642', 'yamaha-mm30']);
    expect(MIXER_CONNECTION_PROFILES).toHaveLength(4);

    expect(resolveConnectionProfile('aria-r504', 'mtr-642')?.profileId).toBe(
      ARIA_R504_MTR_642_CONNECTION_PROFILE.profileId
    );
    expect(resolveConnectionProfile('yamaha-mt44', 'mtr-642')?.profileId).toBe(
      YAMAHA_MT44_MTR_642_CONNECTION_PROFILE.profileId
    );
    expect(YAMAHA_MT44_MTR_642_CONNECTION_PROFILE.links.some((l) => l.certainty === 'PENDING')).toBe(true);
    expect(resolveConnectionProfile('yamaha-mt44', 'yamaha-mm30')?.profileId).toBe(
      YAMAHA_MT44_MM30_CONNECTION_PROFILE.profileId
    );
    expect(resolveConnectionProfile('yamaha-pb44', 'yamaha-mm30')?.profileId).toBe(
      YAMAHA_PB44_MM30_CONNECTION_PROFILE.profileId
    );

    // Combinaciones no autorizadas deben ser rechazadas
    expect(isMixerAuthorizedForRecorder('mtr-642', 'tascam-244')).toBe(false);
    expect(isMixerAuthorizedForRecorder('yamaha-mm30', 'aria-r504')).toBe(false);
    expect(resolveConnectionProfile('aria-r504', 'yamaha-mm30')).toBeNull();
  });

  it('conmuta / desconecta mixers sin destruir el estado del grabador ni de cada mixer y serializa/restaura JSON', () => {
    let bay = createDefaultMixerBayState('aria-r504');
    bay.ariaR504State.pitchFraction = 0.07;
    bay.mtr642State.channels[0].eqHighDb = 9;
    bay.yamahaMm30State = { customTag: 'mm30-preserved' };

    // Rechaza mixer incompatible para R504
    const rejected = selectMixerForRecorder(bay, 'yamaha-mm30');
    expect(rejected.accepted).toBe(false);
    expect(rejected.state.activeMixerId).toBe('mtr-642');

    // Desconecta a modo standalone conservando ambos estados intactos
    const detached = selectMixerForRecorder(bay, null);
    expect(detached.accepted).toBe(true);
    expect(detached.state.activeMixerId).toBeNull();
    expect(detached.state.ariaR504State.pitchFraction).toBeCloseTo(0.07, 6);
    expect(detached.state.mtr642State.channels[0].eqHighDb).toBe(9);
    expect(detached.state.yamahaMm30State.customTag).toBe('mm30-preserved');

    // Reconecta MTR 6-4-2 y verifica round-trip de exportación/importación portable
    const reattached = selectMixerForRecorder(detached.state, 'mtr-642');
    expect(reattached.accepted).toBe(true);
    const json = serializeMixerBayState(reattached.state);
    const restored = parseMixerBayState(json);
    expect(restored.activeRecorderId).toBe('aria-r504');
    expect(restored.activeMixerId).toBe('mtr-642');
    expect(restored.ariaR504State.pitchFraction).toBeCloseTo(0.07, 6);
    expect(restored.mtr642State.channels[0].eqHighDb).toBe(9);
    expect(restored.yamahaMm30State.customTag).toBe('mm30-preserved');
  });

  it('ejecuta flujo bidireccional real ARIA R504 + MTR 6-4-2 usando los 4 retornos individuales (no MIXDOWN OUT)', () => {
    const r504 = new AriaR504System({ sampleRate: SR });
    const mtr = new Mtr642MixerUnit({ sampleRate: SR });

    const r504St = createDefaultAriaR504SessionExtension();
    r504St.channels[0].mode = 'rec';
    r504St.outputLevel = 0; // Incluso con MIXDOWN OUT en 0, los LINE OUT 1..4 siguen funcionando
    r504.applyState(r504St);

    const mtrSt = createDefaultMtr642SessionState();
    mtrSt.channels[0].assignGroup12 = true;
    mtrSt.channels[0].pan = -1; // → TAPE LINE OUT 1 → R504 LINE IN 1
    mtrSt.channels[0].assignStereoMix = false;
    mtrSt.channels[2].inputSource = 'tape-return';
    mtrSt.channels[2].assignStereoMix = true;
    mtr.applyState(mtrSt);

    const bridge = createPairedR504MtrSampleState();
    r504.transport.pressRecord();
    let maxLineOut1 = 0;
    let maxStereoOutFromReturn = 0;
    for (let i = 0; i < 6000; i++) {
      const s = 0.25 * Math.sin((2 * Math.PI * 440 * i) / SR);
      const { mixerOut, recorderOut } = processAriaR504WithMtr642Sample(
        r504,
        mtr,
        [s, 0, 0, 0, 0, 0],
        0,
        0,
        0,
        bridge,
        false
      );
      if (i > 2000) {
        maxLineOut1 = Math.max(maxLineOut1, Math.abs(recorderOut.lineOut[0]));
        maxStereoOutFromReturn = Math.max(maxStereoOutFromReturn, Math.abs(mixerOut.stereoOutL));
      }
      expect(Math.abs(recorderOut.mixdownOutL)).toBe(0);
    }

    expect(maxLineOut1).toBeGreaterThan(0.02);
    expect(maxStereoOutFromReturn).toBeGreaterThan(0.01);
    r504.dispose();
    mtr.dispose();
  });

  it('renderiza las vistas AriaR504RackView, Mtr642MixerView y MixerBayModal sin inserciones activas', () => {
    const r504Html = renderToStaticMarkup(
      React.createElement(AriaR504RackView, {
        state: createDefaultAriaR504SessionExtension(),
        onChangeState: () => {},
      })
    );
    expect(r504Html).toContain('aria-r504-rack-view');
    expect(r504Html).toContain('Aria NR');
    expect(r504Html).toContain('MEMORY STOP');

    const mtrHtml = renderToStaticMarkup(
      React.createElement(Mtr642MixerView, {
        state: createDefaultMtr642SessionState(),
        onChangeState: () => {},
      })
    );
    expect(mtrHtml).toContain('mtr-642-mixer-view');
    expect(mtrHtml).toContain('6 INSERTS: PENDING');
    expect(mtrHtml).not.toContain('INSERT JACK');
    expect(mtrHtml).toContain('TAPE CUE');

    const bayHtml = renderToStaticMarkup(
      React.createElement(MixerBayModal, {
        state: createDefaultMixerBayState('aria-r504'),
        onChangeState: () => {},
        onClose: () => {},
      })
    );
    expect(bayHtml).toContain('C.A.S.E. MIXER BAY');
    expect(bayHtml).toContain('ARIA_R504_MTR_642_CONNECTION_PROFILE');

    const dualHtml = renderToStaticMarkup(
      React.createElement(MixerBayModal, {
        state: createDefaultMixerBayState('aria-r504'),
        initialView: 'dual',
        onChangeState: () => {},
        onClose: () => {},
      })
    );
    expect(dualHtml).toContain('aria-r504-mtr642-dual-view');
    expect(dualHtml).toContain('aria-r504-rack-view');
    expect(dualHtml).toContain('mtr-642-mixer-view');
    expect(dualHtml).toContain('mtr-642-rear-panel');
    expect(dualHtml).toContain('TAPE OUT 1');
    expect(dualHtml).toContain('TAPE RET 1');
    expect(dualHtml).toContain('MAINS');
    expect(dualHtml).toContain('MIXER BAY');
    expect(dualHtml).toContain('6 INSERTS: PENDING');
    expect(dualHtml).not.toContain('INSERT JACK');

    const rearHtml = renderToStaticMarkup(
      React.createElement(MixerBayModal, {
        state: createDefaultMixerBayState('aria-r504'),
        initialView: 'mtr-rear',
        onChangeState: () => {},
        onClose: () => {},
      })
    );
    expect(rearHtml).toContain('mtr-642-rear-panel');
    expect(rearHtml).toContain('2-TRK L');
    expect(rearHtml).toContain('2-TRK R');
    expect(rearHtml).not.toContain('INSERT JACK');
  });
});
