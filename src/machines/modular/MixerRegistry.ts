import type { MachineId, ParameterCertainty } from '../Machine';
import { MTR_642_DISPLAY_NAME, MTR_642_MIXER_ID } from '../mtr642/Mtr642MixerUnit';
import { YAMAHA_MM30_CONFIG } from '../yamahaMt44/YamahaMm30Config';

export type RegisteredMixerId = 'yamaha-mm30' | 'mtr-642';

/**
 * Descriptor abierto y extensible para mixers independientes dentro de C.A.S.E.
 * Permite incorporar futuras consolas (RM602, Allen & Heath 621, AD045, TASCAM M-16)
 * con cantidades arbitrarias de canales, grupos, auxiliares, inserts y retornos
 * sin fusionar identidades ni crear una consola genérica.
 */
export interface RegisteredMixerDescriptor {
  readonly mixerId: RegisteredMixerId;
  readonly displayName: string;
  readonly shortName: string;
  readonly manufacturer: string;
  readonly releaseYear: number;
  readonly inputChannelCount: number;
  readonly groupBusCount: number;
  readonly stereoMainBusCount: number;
  readonly tapeReturnCount: number;
  readonly tapeLineOutCount: number;
  readonly auxSendCount: number;
  readonly auxReturnCount: number;
  readonly documentedInsertCount: number;
  readonly insertCertainty: ParameterCertainty;
  readonly preampSummary: string;
  readonly eqSummary: string;
  readonly builtInEffectsSummary: string;
  readonly compatibleRecorderIds: readonly MachineId[];
  readonly architectureSummary: string;
}

export const REGISTERED_MIXERS: Readonly<Record<RegisteredMixerId, RegisteredMixerDescriptor>> = Object.freeze({
  'yamaha-mm30': {
    mixerId: 'yamaha-mm30',
    displayName: YAMAHA_MM30_CONFIG.displayName,
    shortName: 'MM30',
    manufacturer: 'Yamaha',
    releaseYear: 1983,
    inputChannelCount: 4,
    groupBusCount: 0,
    stereoMainBusCount: 2,
    tapeReturnCount: 4,
    tapeLineOutCount: 4,
    auxSendCount: 1,
    auxReturnCount: 1,
    documentedInsertCount: 0,
    insertCertainty: 'NOT_APPLICABLE',
    preampSummary: 'Yamaha MM30 MIC/LINE (integración original MT44/PB44)',
    eqSummary: 'TONE 10 kHz por canal + EQ gráfico estéreo 7 bandas (60–15 kHz)',
    builtInEffectsSummary: 'ECHO BBD analógico Panasonic MN3008 / MN3101 / NE571N',
    compatibleRecorderIds: ['yamaha-mt44', 'yamaha-pb44'],
    architectureSummary: '4 canales → 4 TAPE OUT / 2 buses estéreo · integración original Yamaha Producer Series',
  },
  'mtr-642': {
    mixerId: 'mtr-642',
    displayName: MTR_642_DISPLAY_NAME,
    shortName: 'MTR 6-4-2',
    manufacturer: 'MTR',
    releaseYear: 1984,
    inputChannelCount: 6,
    groupBusCount: 4,
    stereoMainBusCount: 2,
    tapeReturnCount: 4,
    tapeLineOutCount: 4,
    auxSendCount: 2,
    auxReturnCount: 1,
    documentedInsertCount: 0,
    insertCertainty: 'PENDING',
    preampSummary: 'MTR 6-4-2 50 kΩ Hi-Z / LINE -30 dB (topología PENDING)',
    eqSummary: 'EQ fijo 3 bandas: 80 Hz / 2 kHz / 12 kHz (±18 dB)',
    builtInEffectsSummary: 'Ninguno (AUX 2 SEND/RETURN mono externo)',
    compatibleRecorderIds: ['aria-r504', 'yamaha-mt44'],
    architectureSummary: '6 entradas (CH 1–2 ext + CH 3–6 cinta) → 4 grupos + 2 buses estéreo · Inserts PENDING',
  },
});

export function listRegisteredMixers(): readonly RegisteredMixerDescriptor[] {
  return Object.values(REGISTERED_MIXERS).sort(
    (a, b) => a.releaseYear - b.releaseYear || a.displayName.localeCompare(b.displayName)
  );
}

export function getRegisteredMixer(mixerId: RegisteredMixerId): RegisteredMixerDescriptor {
  return REGISTERED_MIXERS[mixerId];
}

export function isMixerAuthorizedForRecorder(
  mixerId: RegisteredMixerId,
  recorderId: MachineId
): boolean {
  const mixer = REGISTERED_MIXERS[mixerId];
  return mixer ? mixer.compatibleRecorderIds.includes(recorderId) : false;
}
