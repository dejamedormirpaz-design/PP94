import { describe, expect, it } from 'vitest';
import { PROJECT_SAMPLE_RATE } from '../../audio/AudioStandard';
import { SparseTapeMedium } from '../../cassette/Cassette';
import { Clarion7BandGraphicEq } from '../../dsp/equalizers/EqClarion5500';
import {
  CLARION_XA5500_HEAD_PROFILE,
  CLARION_XA5500_ISOLATION_BOUNDARY,
  CLARION_XA5500_TAPE_PROFILES,
  ClarionXa5500PlaybackHeadStage,
  ClarionXa5500RecordHeadStage,
  createClarionXa5500CombinedHeadIdentity,
  evaluateClarionXa5500WallaceGapLoss,
  getClarionXa5500TapeProfile,
} from '../../dsp/heads/ClarionXa5500HeadStage';
import { CLARION_XD5500_HEAD_PROFILE } from '../../dsp/heads/ClarionXd5500HeadStage';
import { Tascam244DspKernel } from '../../dsp/tape/TapeCoreKernel';
import { TransportEngine } from '../../engine/TransportEngine';
import { resolveMachineHardwareConfig } from '../../machines/MachineRegistry';
import { CLARION_5500_CONFIG } from '../../machines/clarion5500/Clarion5500Config';
import { Clarion5500System } from '../../machines/clarion5500/Clarion5500System';
import type { Xa5500StereoDeckState, Xa5500TapeSelector } from '../../machines/clarion5500/Clarion5500Types';
import {
  ClarionXa5500StereoDeck,
  getFormulationAndEqForTapeSelector,
} from '../../machines/clarion5500/ClarionXa5500StereoDeck';
import { createDefaultClarion5500SystemSessionExtension } from '../../session/MachineSessionExtensions';

function measureToneMagnitude(
  processSample: (x: number) => number,
  sampleRate: number,
  freqHz: number,
  amplitude = 0.25,
  settleSamples = 2048,
  measureSamples = 4096
): number {
  const omega = (2 * Math.PI * freqHz) / sampleRate;
  for (let i = 0; i < settleSamples; i++) {
    processSample(amplitude * Math.sin(omega * i));
  }
  let sumSin = 0;
  let sumCos = 0;
  for (let i = 0; i < measureSamples; i++) {
    const n = settleSamples + i;
    const y = processSample(amplitude * Math.sin(omega * n));
    sumSin += y * Math.sin(omega * n);
    sumCos += y * Math.cos(omega * n);
  }
  return (2 * Math.sqrt(sumSin * sumSin + sumCos * sumCos)) / (measureSamples * amplitude);
}

function makeDeckState(overrides?: Partial<Xa5500StereoDeckState>): Xa5500StereoDeckState {
  const base = createDefaultClarion5500SystemSessionExtension().xa5500.stereoDeck;
  return {
    ...base,
    ...overrides,
  };
}

function stepDeckToSteadyState(
  deck: ClarionXa5500StereoDeck,
  action: 'play' | 'record',
  maxSteps = 8000
): void {
  if (action === 'record') {
    deck.transport.pressRecord();
  } else {
    deck.transport.pressPlay();
  }
  for (let i = 0; i < maxSteps; i++) {
    deck.processSample(0, 0, true);
    const snap = deck.transport.getSnapshot();
    if (
      snap.headEngagement >= 0.99 &&
      Math.abs(snap.linearVelocityMetersPerSec) > 0.04
    ) {
      return;
    }
  }
}

describe('Clarion XA-5500 (1983) — Sistema de cabezal magnético y deck estéreo', () => {
  it('1. Mantiene aislamiento estricto respecto a XA-5600A (1984), XD-5500 (1983) y otros modelos', () => {
    expect(CLARION_XA5500_ISOLATION_BOUNDARY.moduleId).toBe('clarion-xa5500-stereo-deck');
    expect(CLARION_XA5500_ISOLATION_BOUNDARY.inheritsXa5600aSpecs).toBe(false);
    expect(CLARION_XA5500_ISOLATION_BOUNDARY.inheritsXd5500HeadProfile).toBe(false);
    expect(CLARION_XA5500_ISOLATION_BOUNDARY.sendustConfirmedForXa5500).toBe(false);

    // Sendust and OEM specs remain strictly PENDING (null) for XA-5500
    expect(CLARION_XA5500_HEAD_PROFILE.coreMaterialAndComposition.value).toBeNull();
    expect(CLARION_XA5500_HEAD_PROFILE.coreMaterialAndComposition.certainty).toBe('PENDING');
    expect(CLARION_XA5500_HEAD_PROFILE.headArchitectureConfirmation.value).toBeNull();
    expect(CLARION_XA5500_HEAD_PROFILE.headArchitectureConfirmation.certainty).toBe('PENDING');

    // XD-5500 profile remains untouched and distinct from XA-5500
    expect(CLARION_XD5500_HEAD_PROFILE.model.value).toBe('XD-5500');
    expect(CLARION_XD5500_HEAD_PROFILE.tapeFormat.value).toContain('4-track');
    expect(CLARION_XA5500_HEAD_PROFILE.channelCount.value).toBe(2);
    expect(CLARION_XA5500_HEAD_PROFILE.eraseResidualDb.certainty).toBe('APPROXIMATION');

    // Confirm other models do NOT expose XA-5500 head stages
    const hw244 = resolveMachineHardwareConfig('tascam-244').hardwareConfig;
    const otherTape = new SparseTapeMedium(42, hw244.transport.nominalSpeedCmPerSec.value / 100, PROJECT_SAMPLE_RATE);
    const otherTransport = new TransportEngine(42, hw244.transport, hw244.cassette.defaultFormatSpec);
    const otherKernel = new Tascam244DspKernel(PROJECT_SAMPLE_RATE, otherTape, otherTransport, hw244);
    expect(otherKernel.getClarionXa5500RecordHeadStage(0)).toBeNull();
    expect(otherKernel.getClarionXa5500PlaybackHeadStage(0)).toBeNull();

    // Verify XD-5500 and XA-5500 are independent on Clarion 5500 kernel
    const hw5500 = resolveMachineHardwareConfig('clarion-5500').hardwareConfig;
    const mainTape = new SparseTapeMedium(42, hw5500.transport.nominalSpeedCmPerSec.value / 100, PROJECT_SAMPLE_RATE);
    const mainTransport = new TransportEngine(42, hw5500.transport, hw5500.cassette.defaultFormatSpec);
    const secTape = new SparseTapeMedium(42, 0.047625, PROJECT_SAMPLE_RATE);
    const clarionKernel = new Tascam244DspKernel(
      PROJECT_SAMPLE_RATE,
      mainTape,
      mainTransport,
      hw5500,
      secTape
    );
    expect(clarionKernel.getClarionXa5500RecordHeadStage(0)).not.toBeNull();
    expect(clarionKernel.getClarionXa5500PlaybackHeadStage(1)).not.toBeNull();
    expect(clarionKernel.getClarionXa5500RecordHeadStage(2)).toBeNull();
    expect(clarionKernel.getClarionXd5500RecordHeadStage(0)).not.toBeNull();
    expect(clarionKernel.getClarionXd5500RecordHeadStage(3)).not.toBeNull();
    expect(clarionKernel.getClarionXa5500RecordHeadStage(0)?.moduleId).toBe('clarion-xa5500-stereo-deck');
  });

  it('2. No inventa parámetros desconocidos (PENDING/null) y etiqueta NOT_APPLICABLE / VERIFIED correctamente', () => {
    // VERIFIED documentary specs
    expect(CLARION_XA5500_HEAD_PROFILE.manufacturer.certainty).toBe('VERIFIED');
    expect(CLARION_XA5500_HEAD_PROFILE.model.value).toBe('XA-5500');
    expect(CLARION_XA5500_HEAD_PROFILE.releaseYear.value).toBe(1983);
    expect(CLARION_XA5500_HEAD_PROFILE.supportedSpeedsIps.value).toEqual([1.875, 3.75]);
    expect(CLARION_XA5500_HEAD_PROFILE.baseSpeedMetersPerSec.value).toBeCloseTo(0.047625, 6);
    expect(CLARION_XA5500_HEAD_PROFILE.doubleSpeedMetersPerSec.value).toBeCloseTo(0.09525, 6);
    expect(CLARION_XA5500_HEAD_PROFILE.selectableTapeTypes.value).toEqual([
      'normal',
      'fecr',
      'cro2',
      'metal',
    ]);

    // Strictly PENDING (null) undocumented specifications
    const pendingFields = [
      'partNumber',
      'originalHeadManufacturer',
      'coreMaterialAndComposition',
      'polePieceMaterial',
      'eraseHeadMaterial',
      'documentedGapLengthMeters',
      'gapLengthAndGeometry',
      'effectiveTapeContactWidthMeters',
      'stereoTrackLayoutAndSpacing',
      'biasOscillatorFrequencyHz',
      'originalBiasCurrentAmps',
      'originalRecordEq',
      'originalPlaybackEq',
      'calibrationReferenceFrequencies',
      'referenceMagneticFluxLevel',
      'azimuthAdjustmentProcedure',
      'magneticSaturationValues',
      'speedSpecificCalibrationParams',
      'isolatedHeadLossCurve',
      'isolatedHeadBump',
      'isolatedPhaseCurve',
      'coilInductanceHenries',
      'dcResistanceOhms',
      'parasiticSelfResonanceHz',
    ] as const;

    for (const key of pendingFields) {
      expect(CLARION_XA5500_HEAD_PROFILE[key].certainty).toBe('PENDING');
      expect(CLARION_XA5500_HEAD_PROFILE[key].value).toBeNull();
    }

    // NOT_APPLICABLE features absent on XA-5500 stereo deck
    expect(CLARION_XA5500_HEAD_PROFILE.fourTrackMultitrackRecording.certainty).toBe('NOT_APPLICABLE');
    expect(CLARION_XA5500_HEAD_PROFILE.simulSyncMonitoring.certainty).toBe('NOT_APPLICABLE');
    expect(CLARION_XA5500_HEAD_PROFILE.graphicEqInsideTapeDeckEq.certainty).toBe('NOT_APPLICABLE');
  });

  it('3. Comparte una única identidad física combinada REC/PLAY por canal estéreo (L=0, R=1)', () => {
    const deck = new ClarionXa5500StereoDeck({ sampleRate: PROJECT_SAMPLE_RATE });
    const idL = deck.getSharedHeadIdentity(0);
    const idR = deck.getSharedHeadIdentity(1);

    expect(idL).not.toBeNull();
    expect(idR).not.toBeNull();
    expect(idL).not.toBe(idR);
    expect(deck.getSharedHeadIdentity(2)).toBeNull();

    const recL = deck.getRecordHeadStage(0)!;
    const playL = deck.getPlaybackHeadStage(0)!;
    const recR = deck.getRecordHeadStage(1)!;
    const playR = deck.getPlaybackHeadStage(1)!;

    expect(recL.sharedIdentity).toBe(idL);
    expect(playL.sharedIdentity).toBe(idL);
    expect(recR.sharedIdentity).toBe(idR);
    expect(playR.sharedIdentity).toBe(idR);
    expect(idL!.architectureStatus).toBe('PENDING_COMBINED_RP_REFERENCE');
    expect(idL!.partNumber).toBeNull();
    expect(idL!.coreMaterial).toBeNull();
  });

  it('4. Soporta velocidad dual física real (1⅞ ips = 0,047625 m/s y 3¾ ips = 0,09525 m/s) en Wallace y core loss', () => {
    const sr = 48000;
    const id = createClarionXa5500CombinedHeadIdentity(0);
    const play = new ClarionXa5500PlaybackHeadStage(sr, { channelIndex: 0, sharedIdentity: id });
    const rec = new ClarionXa5500RecordHeadStage(sr, { channelIndex: 0, sharedIdentity: id });

    const v1x = 0.047625;
    const v2x = 0.09525;

    play.updateDynamicHeadGeometry(1, v1x, 0, false, 0, true);
    rec.updateDynamicHeadGeometry(1, v1x, 0, false, 0, true);
    const null1x = play.getEffectiveGapNullHz();
    const coreRec1x = rec.getEffectiveCoreLossCornerHz();
    const mag12kAt1x = measureToneMagnitude((x) => play.processPlaybackSample(x), sr, 12000);

    play.updateDynamicHeadGeometry(1, v2x, 0, false, 0, true);
    rec.updateDynamicHeadGeometry(1, v2x, 0, false, 0, true);
    const null2x = play.getEffectiveGapNullHz();
    const coreRec2x = rec.getEffectiveCoreLossCornerHz();
    const mag12kAt2x = measureToneMagnitude((x) => play.processPlaybackSample(x), sr, 12000);

    // Exact physical doubling of Wallace null frequency between 1⅞ ips and 3¾ ips
    expect(null2x / null1x).toBeCloseTo(2.0, 5);
    expect(coreRec2x).toBeGreaterThan(coreRec1x);
    expect(mag12kAt2x).toBeGreaterThan(mag12kAt1x);

    // Analytical Wallace function also matches physical v = 2x scaling
    expect(evaluateClarionXa5500WallaceGapLoss(12000, id.prototypeGapMeters, v2x)).toBeGreaterThan(
      evaluateClarionXa5500WallaceGapLoss(12000, id.prototypeGapMeters, v1x)
    );
  });

  it('5. El control de pitch variable modifica continuamente la velocidad física y la pérdida del cabezal', () => {
    const deck = new ClarionXa5500StereoDeck({ sampleRate: PROJECT_SAMPLE_RATE });
    const playL = deck.getPlaybackHeadStage(0)!;

    deck.applyState(makeDeckState({ tapeSpeedIps: 1.875, pitchFraction: 0 }));
    stepDeckToSteadyState(deck, 'play');
    const nullNominal = playL.getEffectiveGapNullHz();

    deck.applyState(makeDeckState({ tapeSpeedIps: 1.875, pitchFraction: 0.1 }));
    for (let i = 0; i < 6000; i++) deck.processSample(0, 0, true);
    const nullPlus10 = playL.getEffectiveGapNullHz();

    deck.applyState(makeDeckState({ tapeSpeedIps: 1.875, pitchFraction: -0.1 }));
    for (let i = 0; i < 8000; i++) deck.processSample(0, 0, true);
    const nullMinus10 = playL.getEffectiveGapNullHz();

    expect(nullPlus10).toBeGreaterThan(nullNominal * 1.08);
    expect(nullMinus10).toBeLessThan(nullNominal * 0.92);

    // Switch to 3¾ ips via deck state
    deck.applyState(makeDeckState({ tapeSpeedIps: 3.75, pitchFraction: 0 }));
    expect(deck.getTapeSpeedIps()).toBe(3.75);
    expect(deck.getNominalSpeedMetersPerSec()).toBeCloseTo(0.09525, 6);
    for (let i = 0; i < 8000; i++) deck.processSample(0, 0, true);
    expect(playL.getEffectiveGapNullHz()).toBeGreaterThan(nullNominal * 1.9);
  });

  it('6. Selecciona independientemente los 4 tipos de cinta (Normal, FeCr, CrO₂, Metal) con perfiles diferenciados', () => {
    const selectors: Xa5500TapeSelector[] = ['normal', 'fecr', 'cro2', 'metal'];
    const formulations = new Set<string>();
    const biasOffsets = new Set<number>();

    for (const sel of selectors) {
      const profile = getClarionXa5500TapeProfile(sel);
      expect(profile.selector).toBe(sel);
      expect(profile.sharedFallbackFormulationId.certainty).toBe('APPROXIMATION');
      expect(profile.nominalEqReferenceMicroseconds.certainty).toBe('APPROXIMATION');
      expect(profile.approximateBiasOffsetNormalized.certainty).toBe('APPROXIMATION');

      // Original Clarion calibration remains strictly PENDING (null)
      expect(profile.originalBiasCurrentAmps.certainty).toBe('PENDING');
      expect(profile.originalBiasCurrentAmps.value).toBeNull();
      expect(profile.originalRecordEqCurve.certainty).toBe('PENDING');
      expect(profile.originalRecordEqCurve.value).toBeNull();
      expect(profile.originalPlaybackEqCurve.certainty).toBe('PENDING');
      expect(profile.originalPlaybackEqCurve.value).toBeNull();
      expect(profile.calibrationAt1875Ips.value).toBeNull();
      expect(profile.calibrationAt375Ips.value).toBeNull();

      formulations.add(profile.sharedFallbackFormulationId.value);
      biasOffsets.add(profile.approximateBiasOffsetNormalized.value);

      const compat = getFormulationAndEqForTapeSelector(sel);
      expect(compat.defaultFormulationId).toBe(profile.sharedFallbackFormulationId.value);
      expect(compat.deckEqMicroseconds).toBe(profile.nominalEqReferenceMicroseconds.value);
    }

    expect(formulations.size).toBe(4);
    expect(biasOffsets.size).toBe(4);
    expect(CLARION_XA5500_TAPE_PROFILES.normal.nominalEqReferenceMicroseconds.value).toBe(120);
    expect(CLARION_XA5500_TAPE_PROFILES.fecr.nominalEqReferenceMicroseconds.value).toBe(70);
    expect(CLARION_XA5500_TAPE_PROFILES.cro2.nominalEqReferenceMicroseconds.value).toBe(70);
    expect(CLARION_XA5500_TAPE_PROFILES.metal.nominalEqReferenceMicroseconds.value).toBe(70);

    // Measurably distinct deck behavior across all 4 formulations
    const sr = PROJECT_SAMPLE_RATE;
    const hfOutputs: Record<Xa5500TapeSelector, number> = {
      normal: 0,
      fecr: 0,
      cro2: 0,
      metal: 0,
    };

    for (const sel of selectors) {
      const deck = new ClarionXa5500StereoDeck({ sampleRate: sr });
      const profile = getClarionXa5500TapeProfile(sel);
      deck.applyState(
        makeDeckState({
          tapeSelector: sel,
          formulationId: profile.sharedFallbackFormulationId.value,
          dolbyBEnabled: false,
          tapeSpeedIps: 1.875,
          pitchFraction: 0,
        })
      );
      expect(deck.getActiveTapeProfile().selector).toBe(sel);
      expect(deck.getDeckEqMicroseconds()).toBe(profile.nominalEqReferenceMicroseconds.value);

      stepDeckToSteadyState(deck, 'record');
      const recOmega = (2 * Math.PI * 10000) / sr;
      for (let i = 0; i < 6000; i++) {
        const s = 0.22 * Math.sin(recOmega * i);
        deck.processSample(s, s, true);
      }
      deck.transport.pressStop();
      deck.transport.seekToMeters(0.002);
      stepDeckToSteadyState(deck, 'play');

      let sq = 0;
      let count = 0;
      for (let i = 0; i < 4000; i++) {
        const out = deck.processSample(0, 0, true);
        if (i >= 1500) {
          sq += out.outL * out.outL;
          count++;
        }
      }
      hfOutputs[sel] = Math.sqrt(sq / Math.max(1, count));
    }

    expect(hfOutputs.normal).toBeGreaterThan(0.01);
    expect(hfOutputs.fecr).toBeGreaterThan(0.01);
    expect(hfOutputs.cro2).toBeGreaterThan(0.01);
    expect(hfOutputs.metal).toBeGreaterThan(0.01);
    const uniqueMeasured = new Set(Object.values(hfOutputs).map((v) => v.toFixed(4)));
    expect(uniqueMeasured.size).toBeGreaterThanOrEqual(3);
  });

  it('7. Mantiene separación estricta entre cabezal, cinta, Dolby B y ecualizador gráfico de 7 bandas', () => {
    const sr = PROJECT_SAMPLE_RATE;
    const playHead = new ClarionXa5500PlaybackHeadStage(sr, { channelIndex: 0 });
    const recHead = new ClarionXa5500RecordHeadStage(sr, { channelIndex: 0 });

    // No DC offset or injected bias tone on silence
    let maxSilence = 0;
    for (let i = 0; i < 512; i++) {
      maxSilence = Math.max(
        maxSilence,
        Math.abs(recHead.processRecordSample(0)),
        Math.abs(playHead.processPlaybackSample(0))
      );
    }
    expect(maxSilence).toBe(0);

    // Linearity proves no Dolby B companding or tape saturation inside the head stage
    const gLow = measureToneMagnitude((x) => playHead.processPlaybackSample(x), sr, 2500, 0.02);
    const gHigh = measureToneMagnitude((x) => playHead.processPlaybackSample(x), sr, 2500, 0.6);
    expect(Math.abs(gLow - gHigh)).toBeLessThan(1e-9);

    // No double magnetic loss / default head bump is strictly neutral (0 dB)
    expect(CLARION_XA5500_HEAD_PROFILE.headBumpGainDb.value).toBe(0);
    expect(CLARION_XA5500_HEAD_PROFILE.nominalAzimuthLossDb.value).toBe(0);
    const gBase = measureToneMagnitude(
      (x) => playHead.processPlaybackSample(x),
      sr,
      54,
      0.25,
      4096,
      Math.round((sr / 54) * 18)
    );
    expect(gBase).toBeCloseTo(1.0, 2);

    // Graphic EQ (7 bands, ±10 dB) stays strictly isolated from tape deck REC/PLAY EQ
    const deck = new ClarionXa5500StereoDeck({ sampleRate: sr });
    const geq = new Clarion7BandGraphicEq(sr);
    geq.setAllBands([10, 10, 0, -10, 0, 10, 10], true);
    expect(CLARION_XA5500_HEAD_PROFILE.graphicEqCenterFreqsHz.value).toEqual([
      63, 160, 400, 1000, 2500, 6300, 16000,
    ]);
    expect(CLARION_XA5500_HEAD_PROFILE.graphicEqRangeDb.value).toBe(10);
    expect(deck.getDeckEqMicroseconds()).toBe(70); // independent of Graphic EQ state

    // Changing deck selector does not touch Graphic EQ
    deck.applyState(makeDeckState({ tapeSelector: 'normal', formulationId: 'tdk-d' }));
    expect(deck.getDeckEqMicroseconds()).toBe(120);
    expect(CLARION_5500_CONFIG.xa5500.graphicEqCenterFreqsHz.value).toEqual([
      63, 160, 400, 1000, 2500, 6300, 16000,
    ]);
  });

  it('8. Bypass limpio al desacoplar el cabezal y paridad exacta escalar/bloque (< 1e-12) en Float32Array', () => {
    const sr = 48000;
    const rec = new ClarionXa5500RecordHeadStage(sr, { channelIndex: 0 });
    const play = new ClarionXa5500PlaybackHeadStage(sr, { channelIndex: 0 });

    // Clean bypass when disengaged
    rec.updateDynamicHeadGeometry(0, 0.047625, 0, false, 0, true);
    play.updateDynamicHeadGeometry(0, 0.047625, 0, false, 0, true);
    expect(rec.isBypassed()).toBe(true);
    expect(play.isBypassed()).toBe(true);
    expect(rec.processRecordSample(0.4321)).toBe(0.4321);
    expect(play.processPlaybackSample(-0.6543)).toBe(-0.6543);

    // Stereo deck automatically bypasses heads when stopped
    const deck = new ClarionXa5500StereoDeck({ sampleRate: sr });
    deck.processSample(0, 0, true);
    expect(deck.getRecordHeadStage(0)!.isBypassed()).toBe(true);
    expect(deck.getPlaybackHeadStage(0)!.isBypassed()).toBe(true);

    // Re-engage for scalar/block parity test (both settled & dynamic smoothing)
    rec.updateDynamicHeadGeometry(1, 0.047625, 0, false, 0, true);
    play.updateDynamicHeadGeometry(1, 0.047625, 0, false, 0, true);

    const recClone = new ClarionXa5500RecordHeadStage(sr, { channelIndex: 0 });
    const playClone = new ClarionXa5500PlaybackHeadStage(sr, { channelIndex: 0 });
    // Trigger dynamic smoothing
    rec.updateDynamicHeadGeometry(1, 0.09525, 0.1, false, 0.5, false);
    recClone.updateDynamicHeadGeometry(1, 0.09525, 0.1, false, 0.5, false);
    play.updateDynamicHeadGeometry(1, 0.09525, 0.2, false, 1.5, false);
    playClone.updateDynamicHeadGeometry(1, 0.09525, 0.2, false, 1.5, false);

    const n = 256;
    const input = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      input[i] = 0.3 * Math.sin(0.11 * i) + 0.15 * Math.cos(0.43 * i);
    }

    const recBlock = new Float32Array(input);
    rec.processRecordBlockInPlace(recBlock, n);
    let maxRecDiff = 0;
    for (let i = 0; i < n; i++) {
      const scalar = Math.fround(recClone.processRecordSample(input[i]));
      maxRecDiff = Math.max(maxRecDiff, Math.abs(recBlock[i] - scalar));
    }
    expect(maxRecDiff).toBeLessThan(1e-12);

    const playBlock = new Float32Array(input);
    play.processPlaybackBlock(playBlock, n);
    let maxPlayDiff = 0;
    for (let i = 0; i < n; i++) {
      const scalar = Math.fround(playClone.processPlaybackSample(input[i]));
      maxPlayDiff = Math.max(maxPlayDiff, Math.abs(playBlock[i] - scalar));
      expect(Number.isFinite(playBlock[i])).toBe(true);
      expect(Math.abs(playBlock[i])).toBeLessThan(1.5);
    }
    expect(maxPlayDiff).toBeLessThan(1e-12);
  });

  it('9. Mantiene estabilidad, sin clipping/NaN/oscilación, e integración limpia en Clarion5500System', () => {
    const system = new Clarion5500System({ sampleRate: PROJECT_SAMPLE_RATE });

    const recL = system.getXa5500RecordHeadStage(0)!;
    const playL = system.getXa5500PlaybackHeadStage(0)!;
    const recR = system.getXa5500RecordHeadStage(1)!;
    const playR = system.getXa5500PlaybackHeadStage(1)!;
    expect(recL).not.toBeNull();
    expect(playL).not.toBeNull();
    expect(recR).not.toBeNull();
    expect(playR).not.toBeNull();
    expect(recL.sharedIdentity).toBe(playL.sharedIdentity);
    expect(recR.sharedIdentity).toBe(playR.sharedIdentity);

    // Record L/R distinctly and verify stereo channel independence during playback
    const deck = system.stereoDeck;
    deck.applyState(makeDeckState({ tapeSpeedIps: 1.875, tapeSelector: 'cro2', dolbyBEnabled: true }));
    stepDeckToSteadyState(deck, 'record');
    const sr = PROJECT_SAMPLE_RATE;
    for (let i = 0; i < 4000; i++) {
      const l = 0.25 * Math.sin((2 * Math.PI * 1000 * i) / sr);
      const out = deck.processSample(l, 0, true);
      expect(Number.isFinite(out.outL)).toBe(true);
      expect(Number.isFinite(out.outR)).toBe(true);
    }
    deck.transport.pressStop();
    deck.transport.seekToMeters(0.002);
    stepDeckToSteadyState(deck, 'play');

    let energyL = 0;
    let energyR = 0;
    for (let i = 0; i < 3000; i++) {
      const out = deck.processSample(0, 0, true);
      expect(Number.isFinite(out.outL)).toBe(true);
      expect(Number.isFinite(out.outR)).toBe(true);
      expect(Math.abs(out.outL)).toBeLessThan(2.0);
      expect(Math.abs(out.outR)).toBeLessThan(2.0);
      energyL += out.outL * out.outL;
      energyR += out.outR * out.outR;
    }
    expect(energyL).toBeGreaterThan(0.5);
    expect(energyR).toBeLessThan(energyL * 1e-4);
  });
});
