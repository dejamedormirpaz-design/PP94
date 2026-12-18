import { describe, expect, it } from 'vitest';
import { PROJECT_SAMPLE_RATE } from '../../audio/AudioStandard';
import { SparseTapeMedium } from '../../cassette/Cassette';
import {
  evaluateFostexX15WallaceGapLoss,
  FOSTEX_X15_HEAD_PROFILE,
  FostexX15PlaybackHeadStage,
  FostexX15RecordHeadStage,
} from '../../dsp/heads/FostexX15HeadStage';
import { NOMINAL_0VU_INTERNAL } from '../../dsp/preamps/TascamPreamp';
import { Tascam244DspKernel } from '../../dsp/tape/TapeCoreKernel';
import { extractTransportControls, TransportEngine } from '../../engine/TransportEngine';
import { CUTEC_MR402_HARDWARE_CONFIG } from '../../machines/cutecMr402/CutecMr402Config';
import { FOSTEX_250_HARDWARE_CONFIG } from '../../machines/fostex250/Fostex250Config';
import {
  FOSTEX_X15_CASSETTE_FORMAT,
  FOSTEX_X15_CONFIG,
  FOSTEX_X15_HARDWARE_CONFIG,
} from '../../machines/fostexX15/FostexX15Config';
import { FostexX15System } from '../../machines/fostexX15/FostexX15System';
import { BUILTIN_MACHINE_IDS, defaultMachineRegistry } from '../../machines/MachineRegistry';
import {
  buildFostexX15HeadStageParams,
  createMachineTapePrintChannel,
  resolveMachineHeadModelId,
  resolveMachineTapeContract,
} from '../../machines/MachineTapeContract';
import { createDefaultFostexX15SystemSessionExtension } from '../../session/MachineSessionExtensions';

function measureToneComplexResponse(
  processSample: (x: number) => number,
  freqHz: number,
  sampleRate = PROJECT_SAMPLE_RATE,
  amplitude = 0.25
): { mag: number; magDb: number; phaseDeg: number } {
  const settle = Math.max(512, Math.floor(sampleRate * 0.08));
  const measure = Math.max(2048, Math.floor(sampleRate * 0.12));
  const omega = (2 * Math.PI * freqHz) / sampleRate;

  for (let i = 0; i < settle; i++) {
    processSample(amplitude * Math.sin(omega * i));
  }

  let re = 0;
  let im = 0;
  let refSq = 0;
  for (let i = settle; i < settle + measure; i++) {
    const angle = omega * i;
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const y = processSample(amplitude * s);
    // Project onto reference sin(angle) + j*cos(angle) so phase = arg(H(e^{jω}))
    re += y * s;
    im += y * c;
    refSq += amplitude * s * s;
  }

  const norm = 1 / Math.max(1e-18, refSq);
  const hRe = re * norm;
  const hIm = im * norm;
  const mag = Math.hypot(hRe, hIm);
  const magDb = 20 * Math.log10(Math.max(1e-12, mag));
  const phaseDeg = (Math.atan2(hIm, hRe) * 180) / Math.PI;
  return { mag, magDb, phaseDeg };
}

function measureRms(buf: Float32Array, start = 0): number {
  let sum = 0;
  const n = Math.max(1, buf.length - start);
  for (let i = start; i < buf.length; i++) {
    sum += buf[i] * buf[i];
  }
  return Math.sqrt(sum / n);
}

describe('Fostex X-15 (1983) — Dedicated Head Model (8259 0010 00 / 8259 0020 00)', () => {
  it('1. Selección exclusiva para machineId === "fostex-x15" y sin colisión con los otros 7 modelos', () => {
    expect(resolveMachineHeadModelId('fostex-x15')).toBe('fostex-x15');
    for (const id of BUILTIN_MACHINE_IDS) {
      if (id === 'fostex-x15') {
        expect(resolveMachineHeadModelId(id)).toBe('fostex-x15');
      } else {
        expect(resolveMachineHeadModelId(id)).not.toBe('fostex-x15');
      }
    }

    const x15Contract = resolveMachineTapeContract(FOSTEX_X15_HARDWARE_CONFIG);
    expect(x15Contract.headModelId).toBe('fostex-x15');
    expect(x15Contract.recordHeadPlacement).toBe('post-tape');
  });

  it('2–3. Identifica P/N verificados 8259 0010 00 (R/P Permalloy) y 8259 0020 00 (borrado Ferrita)', () => {
    expect(FOSTEX_X15_HEAD_PROFILE.partNumber.value).toBe('8259 0010 00');
    expect(FOSTEX_X15_HEAD_PROFILE.partNumber.certainty).toBe('VERIFIED');
    expect(FOSTEX_X15_HEAD_PROFILE.erasePartNumber.value).toBe('8259 0020 00');
    expect(FOSTEX_X15_HEAD_PROFILE.erasePartNumber.certainty).toBe('VERIFIED');
    expect(FOSTEX_X15_HEAD_PROFILE.recPlayCoreMaterial.value).toBe('Permalloy');
    expect(FOSTEX_X15_HEAD_PROFILE.recPlayCoreMaterial.certainty).toBe('VERIFIED');
    expect(FOSTEX_X15_HEAD_PROFILE.eraseHeadMaterial.value).toBe('Ferrite');
    expect(FOSTEX_X15_HEAD_PROFILE.eraseHeadMaterial.certainty).toBe('VERIFIED');

    const rec = new FostexX15RecordHeadStage(PROJECT_SAMPLE_RATE);
    const pb = new FostexX15PlaybackHeadStage(PROJECT_SAMPLE_RATE);
    expect(rec.partNumber).toBe('8259 0010 00');
    expect(rec.erasePartNumber).toBe('8259 0020 00');
    expect(pb.partNumber).toBe('8259 0010 00');
    expect(pb.erasePartNumber).toBe('8259 0020 00');

    // Parámetros físicos no publicados permanecen estrictamente PENDING (null)
    expect(FOSTEX_X15_HEAD_PROFILE.documentedGapLengthMeters.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.documentedGapLengthMeters.certainty).toBe('PENDING');
    expect(FOSTEX_X15_HEAD_PROFILE.coilInductanceHenries.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.dcResistanceOhms.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.parasiticCapacitanceFarads.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.parasiticSelfResonanceHz.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.corePermeabilityAndComposition.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.internalHeadGeometry.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.isolatedHeadLossCurve.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.isolatedHeadBump.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.isolatedPhaseCurve.value).toBeNull();
    expect(FOSTEX_X15_HEAD_PROFILE.prototypeEffectiveGapMeters.certainty).toBe('APPROXIMATION');
  });

  it('4–5. Usa velocidad exacta 0.047625 m/s (1⅞ ips) y pérdida de Wallace dependiente de frecuencia/velocidad', () => {
    expect(FOSTEX_X15_HEAD_PROFILE.nominalSpeedIps.value).toBeCloseTo(1.875, 6);
    expect(FOSTEX_X15_HEAD_PROFILE.nominalSpeedMetersPerSec.value).toBe(0.047625);
    expect(FOSTEX_X15_HEAD_PROFILE.nominalSpeedMetersPerSec.certainty).toBe('VERIFIED');
    expect(FOSTEX_X15_HARDWARE_CONFIG.tapeSpeed.nominalSpeedMetersPerSec).toBe(0.047625);

    const g = FOSTEX_X15_HEAD_PROFILE.prototypeEffectiveGapMeters.value;
    const v = FOSTEX_X15_HEAD_PROFILE.nominalSpeedMetersPerSec.value;
    expect(evaluateFostexX15WallaceGapLoss(0, g, v)).toBe(1);
    const w1k = evaluateFostexX15WallaceGapLoss(1000, g, v);
    const w10k = evaluateFostexX15WallaceGapLoss(10000, g, v);
    const w16k = evaluateFostexX15WallaceGapLoss(16000, g, v);
    expect(w1k).toBeGreaterThan(w10k);
    expect(w10k).toBeGreaterThan(w16k);
    expect(evaluateFostexX15WallaceGapLoss(v / g, g, v)).toBeLessThan(1e-6);

    // En reproducción real, 1⅞ ips atenúa más en HF que si se acelera a 3¾ ips
    const pb = new FostexX15PlaybackHeadStage(PROJECT_SAMPLE_RATE);
    pb.updateDynamicHeadGeometry(1, 0.047625, 0, false, 0, true);
    const nullAt1875 = pb.getEffectiveGapNullHz();
    const r10kSlow = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 10000);

    pb.reset();
    pb.updateDynamicHeadGeometry(1, 0.09525, 0, false, 0, true);
    const nullAt375 = pb.getEffectiveGapNullHz();
    const r10kFast = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 10000);

    expect(nullAt375).toBeCloseTo(nullAt1875 * 2, 1);
    expect(r10kFast.magDb).toBeGreaterThan(r10kSlow.magDb);
  });

  it('6–7. Etapas de grabación y reproducción muestran respuesta en amplitud suave (sin brickwall 12.5 kHz) y fase causal monótona', () => {
    const rec = new FostexX15RecordHeadStage(PROJECT_SAMPLE_RATE);
    const pb = new FostexX15PlaybackHeadStage(PROJECT_SAMPLE_RATE);

    const recLow = measureToneComplexResponse((x) => rec.processRecordSample(x), 400);
    rec.reset();
    const rec10k = measureToneComplexResponse((x) => rec.processRecordSample(x), 10000);
    rec.reset();
    const rec14k = measureToneComplexResponse((x) => rec.processRecordSample(x), 14000);

    expect(Math.abs(recLow.magDb)).toBeLessThan(0.05);
    expect(rec10k.magDb).toBeLessThanOrEqual(0.01);
    expect(rec14k.magDb).toBeLessThan(rec10k.magDb + 0.05);
    expect(rec14k.magDb).toBeGreaterThan(-3.0);

    const pb400 = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 400);
    pb.reset();
    const pb6k3 = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 6300);
    pb.reset();
    const pb10k = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 10000);
    pb.reset();
    const pb14k = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 14000);

    expect(Math.abs(pb400.magDb)).toBeLessThan(0.05);
    expect(pb6k3.magDb).toBeGreaterThan(pb10k.magDb);
    expect(pb10k.magDb).toBeGreaterThan(pb14k.magDb);
    // Sin filtro brickwall artificial en 12.5 kHz
    expect(pb14k.magDb).toBeGreaterThan(-8.0);
    // Fase causal (sin adelanto de fase) y diferencia inter-pista < 90° a 6.3 kHz (A-BEX SCC-377)
    expect(pb6k3.phaseDeg).toBeLessThanOrEqual(0.1);
    expect(Math.abs(pb6k3.phaseDeg)).toBeLessThan(90);
    expect(pb10k.phaseDeg).toBeLessThan(pb400.phaseDeg);
  });

  it('8–11. Compatibilidad Type II CrO₂, EQ 70 µs, bias 80 kHz documental (sin tono audible) y Dolby B fuera del cabezal', () => {
    expect(FOSTEX_X15_HEAD_PROFILE.recommendedTapeBiasType.value).toContain('Type II');
    expect(FOSTEX_X15_HEAD_PROFILE.tapeEqMicroseconds.value).toBe(70);
    expect(FOSTEX_X15_HEAD_PROFILE.biasOscillatorFrequencyHz.value).toBe(80000);
    expect(FOSTEX_X15_HEAD_PROFILE.biasOscillatorFrequencyHz.certainty).toBe('VERIFIED');
    expect(FOSTEX_X15_HARDWARE_CONFIG.bias.oscillatorFrequencyHz.value).toBe(80000);
    expect(FOSTEX_X15_HARDWARE_CONFIG.bias.oscillatorFrequencyHz.certainty).toBe('VERIFIED');
    expect(FOSTEX_X15_HARDWARE_CONFIG.heads.tapeEqMicroseconds.value).toBe(70);

    // Con entrada cero, ni grabación ni reproducción inyectan oscilación de 80 kHz ni ruido
    const rec = new FostexX15RecordHeadStage(PROJECT_SAMPLE_RATE);
    const pb = new FostexX15PlaybackHeadStage(PROJECT_SAMPLE_RATE);
    let maxEnergy = 0;
    for (let i = 0; i < 2048; i++) {
      maxEnergy = Math.max(
        maxEnergy,
        Math.abs(rec.processRecordSample(0)),
        Math.abs(pb.processPlaybackSample(0))
      );
    }
    expect(maxEnergy).toBe(0);

    // Dolby B es completamente externo al cabezal (etapa de cabezal es lineal y sin compresión)
    const pbQuiet = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 5000, PROJECT_SAMPLE_RATE, 0.02);
    pb.reset();
    const pbLoud = measureToneComplexResponse((x) => pb.processPlaybackSample(x), 5000, PROJECT_SAMPLE_RATE, 0.4);
    expect(Math.abs(pbQuiet.magDb - pbLoud.magDb)).toBeLessThan(1e-6);

    // Bypass limpio cuando el cabezal no está en contacto
    rec.updateDynamicHeadGeometry(0, 0.047625, 0, false, 0, true);
    pb.updateDynamicHeadGeometry(0, 0.047625, 0, false, 0, true);
    expect(rec.isBypassed()).toBe(true);
    expect(pb.isBypassed()).toBe(true);
    expect(rec.processRecordSample(0.321)).toBe(0.321);
    expect(pb.processPlaybackSample(-0.654)).toBe(-0.654);
  });

  it('12–14. Mantiene 2 canales de grabación seleccionables entre 4 pistas, 4 canales de reproducción y calibración individual por pista', () => {
    expect(FOSTEX_X15_HEAD_PROFILE.physicalTrackCount.value).toBe(4);
    expect(FOSTEX_X15_HEAD_PROFILE.recordChannelCount.value).toBe(2);
    expect(FOSTEX_X15_HEAD_PROFILE.playbackChannelCount.value).toBe(4);
    expect(FOSTEX_X15_HEAD_PROFILE.playbackCalibrationPointsHz.value).toEqual([63, 400, 6300, 10000]);
    expect(FOSTEX_X15_HEAD_PROFILE.playbackCalibrationToleranceDb.value).toBe(2);
    expect(FOSTEX_X15_HEAD_PROFILE.azimuthTestTapeReference.value).toBe('A-BEX SCC-377');
    expect(FOSTEX_X15_HEAD_PROFILE.azimuthMaxPhaseDegreesAt6k3.value).toBe(90);
    expect(FOSTEX_X15_HARDWARE_CONFIG.noiseReduction.encoderCount?.value).toBe(2);
    expect(FOSTEX_X15_HARDWARE_CONFIG.noiseReduction.decoderCount?.value).toBe(4);
    expect(FOSTEX_X15_HARDWARE_CONFIG.noiseReduction.decoderCount?.certainty).toBe('VERIFIED');

    const tape = new SparseTapeMedium(85.725, 0.047625, PROJECT_SAMPLE_RATE);
    const transport = new TransportEngine(
      85.725,
      FOSTEX_X15_CONFIG.transport,
      FOSTEX_X15_CASSETTE_FORMAT,
      extractTransportControls(FOSTEX_X15_HARDWARE_CONFIG.controls)
    );
    const sys = new FostexX15System({
      sampleRate: PROJECT_SAMPLE_RATE,
      tapeMedium: tape,
      transport,
    });

    for (let t = 0; t < 4; t++) {
      expect(sys.getRecordHeadStage(t)).toBeInstanceOf(FostexX15RecordHeadStage);
      expect(sys.getPlaybackHeadStage(t)).toBeInstanceOf(FostexX15PlaybackHeadStage);
    }
    expect(sys.getRecordHeadStage(4)).toBeNull();
    expect(sys.getPlaybackHeadStage(4)).toBeNull();

    // Ajustar calibración de pista 0 no afecta a pista 1 (puntos del manual: 63/400/6300/10000 Hz)
    const p0 = sys.getPlaybackHeadStage(0)!;
    const p1 = sys.getPlaybackHeadStage(1)!;
    const p1At10k = measureToneComplexResponse((x) => p1.processPlaybackSample(x), 10000);
    p1.reset();
    const p1At6k3 = measureToneComplexResponse((x) => p1.processPlaybackSample(x), 6300);
    p1.reset();
    const p1At400 = measureToneComplexResponse((x) => p1.processPlaybackSample(x), 400);
    p1.reset();
    const p1At63 = measureToneComplexResponse((x) => p1.processPlaybackSample(x), 63);

    sys.setTrackPlaybackCalibration(0, { hf10kTrimDb: -2.0 });
    expect(p0.getTrackCalibration().hf10kTrimDb).toBe(-2.0);
    expect(p1.getTrackCalibration().hf10kTrimDb).toBe(0);
    const p0At10k = measureToneComplexResponse((x) => p0.processPlaybackSample(x), 10000);
    expect(p0At10k.magDb).toBeLessThan(p1At10k.magDb - 0.8);

    sys.setTrackPlaybackCalibration(0, { hf6k3TrimDb: 1.5 });
    p0.reset();
    const p0At6k3 = measureToneComplexResponse((x) => p0.processPlaybackSample(x), 6300);
    expect(p0At6k3.magDb).toBeGreaterThan(p1At6k3.magDb + 1.2);

    sys.setTrackPlaybackCalibration(0, { midRef400HzTrimDb: -1.0 });
    p0.reset();
    const p0At400 = measureToneComplexResponse((x) => p0.processPlaybackSample(x), 400);
    expect(p0At400.magDb).toBeLessThan(p1At400.magDb - 0.8);

    sys.setTrackPlaybackCalibration(0, { lowTrim63HzDb: 2.0 });
    p0.reset();
    const p0At63 = measureToneComplexResponse((x) => p0.processPlaybackSample(x), 63);
    expect(p0At63.magDb).toBeGreaterThan(p1At63.magDb + 0.8);
  });

  it('15–16. Integración completa en Tascam244DspKernel (realtime) y createMachineTapePrintChannel (offline/import/bounce)', () => {
    const tape = new SparseTapeMedium(85.725, 0.047625, PROJECT_SAMPLE_RATE);
    const transportKernel = new TransportEngine(
      85.725,
      FOSTEX_X15_CONFIG.transport,
      FOSTEX_X15_CASSETTE_FORMAT,
      extractTransportControls(FOSTEX_X15_HARDWARE_CONFIG.controls)
    );
    const kernel = new Tascam244DspKernel(
      PROJECT_SAMPLE_RATE,
      tape,
      transportKernel,
      FOSTEX_X15_HARDWARE_CONFIG
    );
    expect(kernel.getFostexX15RecordHeadStage(0)).toBeInstanceOf(FostexX15RecordHeadStage);
    expect(kernel.getFostexX15PlaybackHeadStage(3)).toBeInstanceOf(FostexX15PlaybackHeadStage);

    // Otros modelos no reciben el cabezal del X-15
    const cutecTransport = new TransportEngine(
      85.725,
      CUTEC_MR402_HARDWARE_CONFIG.transport,
      FOSTEX_X15_CASSETTE_FORMAT,
      extractTransportControls(CUTEC_MR402_HARDWARE_CONFIG.controls)
    );
    const cutecKernel = new Tascam244DspKernel(
      PROJECT_SAMPLE_RATE,
      tape,
      cutecTransport,
      CUTEC_MR402_HARDWARE_CONFIG
    );
    expect(cutecKernel.getFostexX15RecordHeadStage(0)).toBeNull();
    expect(cutecKernel.getFostexX15PlaybackHeadStage(0)).toBeNull();
    cutecKernel.dispose();

    // Print channel offline coincide con el contrato fostex-x15
    const printCh = createMachineTapePrintChannel(PROJECT_SAMPLE_RATE, FOSTEX_X15_HARDWARE_CONFIG, 0, {
      formulationId: 'tdk-sa',
      biasOffset: 0.5,
      coercivityRetention: 1.0,
    });
    expect(printCh.contract.headModelId).toBe('fostex-x15');
    expect(printCh.contract.recordHeadPlacement).toBe('post-tape');
    expect(printCh.contract.fixedRecordSpeedRatio).toBe(0.5);
    expect(printCh.contract.recordTapeEqOverrideMicroseconds).toBe(70);

    // Grabar y reproducir a través de FostexX15System
    const transport = new TransportEngine(
      85.725,
      FOSTEX_X15_CONFIG.transport,
      FOSTEX_X15_CASSETTE_FORMAT,
      extractTransportControls(FOSTEX_X15_HARDWARE_CONFIG.controls)
    );
    const sys = new FostexX15System({
      sampleRate: PROJECT_SAMPLE_RATE,
      tapeMedium: tape,
      transport,
    });
    const ext = createDefaultFostexX15SystemSessionExtension();
    ext.channels[0] = { ...ext.channels[0], inputSelect: 'line', fader: 0.75, recAssign: 1 };
    sys.applySessionExtension(ext, true);

    transport.seekToMeters(0.2);
    transport.pressRecord();
    const block = 2048;
    const tone = new Float32Array(block);
    for (let i = 0; i < block; i++) {
      tone[i] = NOMINAL_0VU_INTERNAL * Math.sin((2 * Math.PI * 1000 * i) / PROJECT_SAMPLE_RATE);
    }
    for (let b = 0; b < 14; b++) {
      sys.processBlock({ extInA: tone, extInB: null }, block);
    }

    transport.pressStop();
    ext.channels[0].recAssign = 'safe';
    sys.applySessionExtension(ext, true);
    sys.reset();
    transport.seekToMeters(0.205);
    transport.pressPlay();
    let pbOut = sys.processBlock({ extInA: null, extInB: null }, block);
    for (let b = 0; b < 5; b++) {
      pbOut = sys.processBlock({ extInA: null, extInB: null }, block);
    }
    expect(measureRms(pbOut.tapeOut[0], 256)).toBeGreaterThan(0.01);

    // Limpieza al liberar el kernel
    kernel.dispose();
    expect(kernel.getFostexX15RecordHeadStage(0)).toBeNull();
  });

  it('17–18. Equivalencia escalar vs bloque estrictamente < 1e-12 y operación determinista sin mutación de config', () => {
    const params = buildFostexX15HeadStageParams(FOSTEX_X15_HARDWARE_CONFIG);
    const n = 1024;
    const input = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      input[i] =
        0.35 * Math.sin((2 * Math.PI * 440 * i) / PROJECT_SAMPLE_RATE) +
        0.2 * Math.sin((2 * Math.PI * 7200 * i) / PROJECT_SAMPLE_RATE);
    }

    // Record scalar vs block
    const recScalar = new FostexX15RecordHeadStage(PROJECT_SAMPLE_RATE, params);
    const recBlock = new FostexX15RecordHeadStage(PROJECT_SAMPLE_RATE, params);
    const recOutS = new Float32Array(n);
    const recOutB = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      recOutS[i] = recScalar.processRecordSample(input[i]);
    }
    recBlock.processRecordBlock(input, recOutB, n);
    let maxRecDiff = 0;
    for (let i = 0; i < n; i++) {
      maxRecDiff = Math.max(maxRecDiff, Math.abs(recOutS[i] - recOutB[i]));
    }
    expect(maxRecDiff).toBeLessThan(1e-12);

    // Playback scalar vs block (with active per-track calibration trims)
    const cal = { lowTrim63HzDb: 1.2, midRef400HzTrimDb: -0.4, hf6k3TrimDb: 0.9, hf10kTrimDb: -1.1 };
    const pbScalar = new FostexX15PlaybackHeadStage(PROJECT_SAMPLE_RATE, { ...params, calibration: cal });
    const pbBlock = new FostexX15PlaybackHeadStage(PROJECT_SAMPLE_RATE, { ...params, calibration: cal });
    const pbOutS = new Float32Array(n);
    const pbOutB = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pbOutS[i] = pbScalar.processPlaybackSample(input[i]);
    }
    pbBlock.processPlaybackBlockOut(input, pbOutB, n);
    let maxPbDiff = 0;
    for (let i = 0; i < n; i++) {
      maxPbDiff = Math.max(maxPbDiff, Math.abs(pbOutS[i] - pbOutB[i]));
    }
    expect(maxPbDiff).toBeLessThan(1e-12);

    // Dynamic geometry smoothing parity (non-settled coefficients path)
    recScalar.updateDynamicHeadGeometry(0.9, 0.041, 0.2, false, 0.5, false);
    recBlock.updateDynamicHeadGeometry(0.9, 0.041, 0.2, false, 0.5, false);
    for (let i = 0; i < n; i++) {
      recOutS[i] = recScalar.processRecordSample(input[i]);
    }
    recBlock.processRecordBlock(input, recOutB, n);
    let maxRecDynDiff = 0;
    for (let i = 0; i < n; i++) {
      maxRecDynDiff = Math.max(maxRecDynDiff, Math.abs(recOutS[i] - recOutB[i]));
    }
    expect(maxRecDynDiff).toBeLessThan(1e-12);

    pbScalar.updateDynamicHeadGeometry(0.85, 0.039, 0.25, false, 1.4, false);
    pbBlock.updateDynamicHeadGeometry(0.85, 0.039, 0.25, false, 1.4, false);
    for (let i = 0; i < n; i++) {
      pbOutS[i] = pbScalar.processPlaybackSample(input[i]);
    }
    pbBlock.processPlaybackBlockOut(input, pbOutB, n);
    let maxPbDynDiff = 0;
    for (let i = 0; i < n; i++) {
      maxPbDynDiff = Math.max(maxPbDynDiff, Math.abs(pbOutS[i] - pbOutB[i]));
    }
    expect(maxPbDynDiff).toBeLessThan(1e-12);
  });

  it('19. Independencia total respecto a Fostex 250, Cutec MR402 y el resto de modelos registrados', () => {
    expect(FOSTEX_X15_HEAD_PROFILE.nominalSpeedMetersPerSec.value).not.toBe(
      FOSTEX_250_HARDWARE_CONFIG.tapeSpeed.nominalSpeedMetersPerSec
    );
    expect(FOSTEX_X15_HEAD_PROFILE.nominalSpeedMetersPerSec.value).not.toBe(
      CUTEC_MR402_HARDWARE_CONFIG.tapeSpeed.nominalSpeedMetersPerSec
    );
    expect(FOSTEX_X15_HEAD_PROFILE.partNumber.value).toBe('8259 0010 00');
    expect(FOSTEX_X15_HEAD_PROFILE.erasePartNumber.value).toBe('8259 0020 00');

    const expectedOtherHeadIds: Record<string, string> = {
      'teac-144': 'teac-144',
      'tascam-244': 'tascam-244',
      'tascam-246': 'generic',
      'fostex-250': 'fostex-250',
      'yamaha-mt44': 'yamaha-mt44',
      'cutec-mr402': 'cutec-mr402',
      'clarion-5500': 'clarion-5500',
    };
    for (const [id, expected] of Object.entries(expectedOtherHeadIds)) {
      const cfg = defaultMachineRegistry.resolveHardwareConfig(id).hardwareConfig;
      expect(resolveMachineHeadModelId(cfg.identity.machineId)).toBe(expected);
    }
  });
});
