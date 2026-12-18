import type { MachineId, ParameterCertainty } from '../Machine';
import type { AriaR504System } from '../ariaR504/AriaR504System';
import type { Mtr642MixerUnit } from '../mtr642/Mtr642MixerUnit';
import type { RegisteredMixerId } from './MixerRegistry';

export interface ConnectionLinkDescriptor {
  readonly id: string;
  readonly direction: 'mixer-to-recorder' | 'recorder-to-mixer' | 'control-or-aux';
  readonly sourceEndpoint: string;
  readonly targetEndpoint: string;
  readonly channelFormat: 'mono' | 'stereo';
  readonly purpose: 'record-feed' | 'off-tape-return' | 'stereo-mixdown' | 'aux-or-sync';
  readonly status: 'ACTIVE' | 'PENDING';
  readonly certainty: ParameterCertainty;
  readonly note: string;
}

export interface MixerConnectionProfile {
  readonly profileId: string;
  readonly displayName: string;
  readonly recorderId: MachineId;
  readonly mixerId: RegisteredMixerId;
  readonly authorized: boolean;
  readonly usesIndividualLineOuts: boolean;
  readonly documentationSource: string;
  readonly links: readonly ConnectionLinkDescriptor[];
  readonly pendingNotes: readonly string[];
}

/**
 * Perfil explícito de conexión: **ARIA STUDIOTRACK IIII R504 + MTR 6-4-2 (1984)**.
 *
 * Hacia grabación:
 *   MTR TAPE LINE OUT 1..4 → ARIA R504 LINE IN 1..4
 * Retornos off-tape:
 *   ARIA R504 LINE OUT 1..4 → MTR TAPE RETURN canales 3..6
 * (No utiliza MIXDOWN OUT del R504 como sustituto de los 4 retornos individuales.)
 */
export const ARIA_R504_MTR_642_CONNECTION_PROFILE: MixerConnectionProfile = Object.freeze<MixerConnectionProfile>({
  profileId: 'ARIA_R504_MTR_642_CONNECTION_PROFILE',
  displayName: 'ARIA R504 + MTR 6-4-2',
  recorderId: 'aria-r504',
  mixerId: 'mtr-642',
  authorized: true,
  usesIndividualLineOuts: true,
  documentationSource:
    'Electronics & Music Maker (julio 1984, publicidad MTR 6-4-2 para Aria R504); Home & Studio Recording (junio 1984); Manual R504.',
  links: [
    { id: 'rec-1', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 1', targetEndpoint: 'ARIA R504 LINE IN 1', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 1 hacia pista 1' },
    { id: 'rec-2', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 2', targetEndpoint: 'ARIA R504 LINE IN 2', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 2 hacia pista 2' },
    { id: 'rec-3', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 3', targetEndpoint: 'ARIA R504 LINE IN 3', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 3 hacia pista 3' },
    { id: 'rec-4', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 4', targetEndpoint: 'ARIA R504 LINE IN 4', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 4 hacia pista 4' },
    { id: 'ret-1', direction: 'recorder-to-mixer', sourceEndpoint: 'ARIA R504 LINE OUT 1', targetEndpoint: 'MTR TAPE RETURN CH 3', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 1 (NO MIXDOWN OUT)' },
    { id: 'ret-2', direction: 'recorder-to-mixer', sourceEndpoint: 'ARIA R504 LINE OUT 2', targetEndpoint: 'MTR TAPE RETURN CH 4', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 2 (NO MIXDOWN OUT)' },
    { id: 'ret-3', direction: 'recorder-to-mixer', sourceEndpoint: 'ARIA R504 LINE OUT 3', targetEndpoint: 'MTR TAPE RETURN CH 5', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 3 (NO MIXDOWN OUT)' },
    { id: 'ret-4', direction: 'recorder-to-mixer', sourceEndpoint: 'ARIA R504 LINE OUT 4', targetEndpoint: 'MTR TAPE RETURN CH 6', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 4 (NO MIXDOWN OUT)' },
  ],
  pendingNotes: [
    'Los 6 puntos INSERT de la MTR 6-4-2 permanecen PENDING y no se incluyen en el ruteo.',
  ],
});

/**
 * Perfil explícito independiente: **Yamaha MT44 + MTR 6-4-2 (1984)**.
 * Verificado sobre los conectores documentados del MT44 en `YamahaMt44Config.ts`:
 *   - 4 LINE IN (-10 dB nominal)
 *   - 4 LINE OUT (-10 dB nominal)
 * No altera MM30 ni PB44. Las adaptaciones de nivel exactas quedan documentadas como PENDING.
 */
export const YAMAHA_MT44_MTR_642_CONNECTION_PROFILE: MixerConnectionProfile = Object.freeze<MixerConnectionProfile>({
  profileId: 'YAMAHA_MT44_MTR_642_CONNECTION_PROFILE',
  displayName: 'Yamaha MT44 + MTR 6-4-2',
  recorderId: 'yamaha-mt44',
  mixerId: 'mtr-642',
  authorized: true,
  usesIndividualLineOuts: true,
  documentationSource:
    'Electronics & Music Maker (julio 1984, publicidad MTR 6-4-2 para Yamaha MT-44); YamahaMt44Config (4 LINE IN / 4 LINE OUT -10 dB).',
  links: [
    { id: 'mt-rec-1', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 1', targetEndpoint: 'MT44 LINE IN 1', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 1 hacia entrada pista 1 MT44' },
    { id: 'mt-rec-2', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 2', targetEndpoint: 'MT44 LINE IN 2', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 2 hacia entrada pista 2 MT44' },
    { id: 'mt-rec-3', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 3', targetEndpoint: 'MT44 LINE IN 3', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 3 hacia entrada pista 3 MT44' },
    { id: 'mt-rec-4', direction: 'mixer-to-recorder', sourceEndpoint: 'MTR TAPE LINE OUT 4', targetEndpoint: 'MT44 LINE IN 4', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Bus grupo 4 hacia entrada pista 4 MT44' },
    { id: 'mt-ret-1', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 1', targetEndpoint: 'MTR TAPE RETURN CH 3', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 1 MT44' },
    { id: 'mt-ret-2', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 2', targetEndpoint: 'MTR TAPE RETURN CH 4', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 2 MT44' },
    { id: 'mt-ret-3', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 3', targetEndpoint: 'MTR TAPE RETURN CH 5', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 3 MT44' },
    { id: 'mt-ret-4', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 4', targetEndpoint: 'MTR TAPE RETURN CH 6', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Retorno individual pista 4 MT44' },
    { id: 'mt-lvl-trim', direction: 'control-or-aux', sourceEndpoint: 'MTR TAPE LINE OUT', targetEndpoint: 'MT44 -10 dB TRIM', channelFormat: 'stereo', purpose: 'aux-or-sync', status: 'PENDING', certainty: 'PENDING', note: 'Calibración exacta de nivel nominal MTR ↔ MT44 pendiente de medición en banco' },
  ],
  pendingNotes: [
    'La integración histórica MT44 + MM30 + PB44 permanece intacta e independiente.',
    'La verificación eléctrica exacta de adaptación de impedancia/nivel MTR ↔ MT44 permanece PENDING.',
    'Los 6 puntos INSERT de la MTR 6-4-2 permanecen PENDING y deshabilitados.',
  ],
});

/**
 * Perfil histórico preservado: **Yamaha MT44 + Yamaha MM30 (1983)**.
 */
export const YAMAHA_MT44_MM30_CONNECTION_PROFILE: MixerConnectionProfile = Object.freeze<MixerConnectionProfile>({
  profileId: 'YAMAHA_MT44_MM30_CONNECTION_PROFILE',
  displayName: 'Yamaha MT44 + Yamaha MM30',
  recorderId: 'yamaha-mt44',
  mixerId: 'yamaha-mm30',
  authorized: true,
  usesIndividualLineOuts: true,
  documentationSource: 'Yamaha Producer Series (1983): integración original MT44 + MM30.',
  links: [
    { id: 'mm-rec-1', direction: 'mixer-to-recorder', sourceEndpoint: 'MM30 TAPE OUT 1', targetEndpoint: 'MT44 LINE IN 1', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
    { id: 'mm-rec-2', direction: 'mixer-to-recorder', sourceEndpoint: 'MM30 TAPE OUT 2', targetEndpoint: 'MT44 LINE IN 2', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
    { id: 'mm-rec-3', direction: 'mixer-to-recorder', sourceEndpoint: 'MM30 TAPE OUT 3', targetEndpoint: 'MT44 LINE IN 3', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
    { id: 'mm-rec-4', direction: 'mixer-to-recorder', sourceEndpoint: 'MM30 TAPE OUT 4', targetEndpoint: 'MT44 LINE IN 4', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
    { id: 'mm-ret-1', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 1', targetEndpoint: 'MM30 TAPE IN 1', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
    { id: 'mm-ret-2', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 2', targetEndpoint: 'MM30 TAPE IN 2', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
    { id: 'mm-ret-3', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 3', targetEndpoint: 'MM30 TAPE IN 3', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
    { id: 'mm-ret-4', direction: 'recorder-to-mixer', sourceEndpoint: 'MT44 LINE OUT 4', targetEndpoint: 'MM30 TAPE IN 4', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Original Yamaha Producer Series' },
  ],
  pendingNotes: [],
});

/**
 * Perfil histórico preservado: **Yamaha PB44 + Yamaha MM30 (1983)**.
 */
export const YAMAHA_PB44_MM30_CONNECTION_PROFILE: MixerConnectionProfile = Object.freeze<MixerConnectionProfile>({
  profileId: 'YAMAHA_PB44_MM30_CONNECTION_PROFILE',
  displayName: 'Yamaha PB44 + Yamaha MM30',
  recorderId: 'yamaha-pb44',
  mixerId: 'yamaha-mm30',
  authorized: true,
  usesIndividualLineOuts: true,
  documentationSource: 'Yamaha Producer Series (1983): patchbay PB44 + mixer MM30.',
  links: [
    { id: 'pb-link-1', direction: 'mixer-to-recorder', sourceEndpoint: 'MM30 TAPE OUT 1–4', targetEndpoint: 'PB44 NORMALED BUS 1–4', channelFormat: 'mono', purpose: 'record-feed', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Integración original Yamaha PB44' },
    { id: 'pb-link-2', direction: 'recorder-to-mixer', sourceEndpoint: 'PB44 TRACK OUT 1–4', targetEndpoint: 'MM30 TAPE IN 1–4', channelFormat: 'mono', purpose: 'off-tape-return', status: 'ACTIVE', certainty: 'VERIFIED', note: 'Integración original Yamaha PB44' },
  ],
  pendingNotes: [],
});

export const MIXER_CONNECTION_PROFILES: readonly MixerConnectionProfile[] = Object.freeze([
  ARIA_R504_MTR_642_CONNECTION_PROFILE,
  YAMAHA_MT44_MTR_642_CONNECTION_PROFILE,
  YAMAHA_MT44_MM30_CONNECTION_PROFILE,
  YAMAHA_PB44_MM30_CONNECTION_PROFILE,
]);

export function resolveConnectionProfile(
  recorderId: MachineId,
  mixerId: RegisteredMixerId
): MixerConnectionProfile | null {
  return (
    MIXER_CONNECTION_PROFILES.find(
      (p) => p.recorderId === recorderId && p.mixerId === mixerId && p.authorized
    ) ?? null
  );
}

export function listAuthorizedProfilesForRecorder(
  recorderId: MachineId
): readonly MixerConnectionProfile[] {
  return MIXER_CONNECTION_PROFILES.filter((p) => p.recorderId === recorderId && p.authorized);
}

export interface PairedR504MtrSampleState {
  lastTapeLineOut: [number, number, number, number];
  lastR504LineOut: [number, number, number, number];
}

export function createPairedR504MtrSampleState(): PairedR504MtrSampleState {
  return {
    lastTapeLineOut: [0, 0, 0, 0],
    lastR504LineOut: [0, 0, 0, 0],
  };
}

/**
 * Ejecuta una muestra del sistema real **ARIA R504 + MTR 6-4-2** usando exactamente
 * el perfil `ARIA_R504_MTR_642_CONNECTION_PROFILE`:
 *  - MTR TAPE LINE OUT 1..4 → ARIA R504 LINE IN 1..4
 *  - ARIA R504 LINE OUT 1..4 → MTR TAPE RETURN CH 3..6
 * Usa retardo de 1 muestra únicamente en la malla cerrada de retorno para impedir
 * realimentación algebraica instantánea y doble suma.
 */
export function processAriaR504WithMtr642Sample(
  r504: AriaR504System,
  mtr: Mtr642MixerUnit,
  externalInputs: readonly [number, number, number, number, number, number],
  aux2ReturnIn: number,
  twoTrackInL: number,
  twoTrackInR: number,
  bridgeState: PairedR504MtrSampleState,
  includeNoise = true
): {
  mixerOut: ReturnType<Mtr642MixerUnit['processSample']>;
  recorderOut: ReturnType<AriaR504System['processSample']>;
} {
  // 1) Process MTR 6-4-2 receiving previous-sample R504 individual LINE OUT 1..4 on CH 3..6
  const mixerOut = mtr.processSample(
    {
      channelInputs: externalInputs,
      tapeReturns: bridgeState.lastR504LineOut,
      aux2ReturnIn,
      twoTrackInL,
      twoTrackInR,
    },
    includeNoise
  );

  // 2) Feed MTR TAPE LINE OUT 1..4 directly into R504 LINE IN 1..4
  const recorderOut = r504.processSample(
    {
      chIn: mixerOut.tapeLineOut,
    },
    true
  );

  // 3) Latch individual R504 LINE OUT 1..4 (NOT MIXDOWN OUT) for next cycle's off-tape returns
  bridgeState.lastTapeLineOut[0] = mixerOut.tapeLineOut[0];
  bridgeState.lastTapeLineOut[1] = mixerOut.tapeLineOut[1];
  bridgeState.lastTapeLineOut[2] = mixerOut.tapeLineOut[2];
  bridgeState.lastTapeLineOut[3] = mixerOut.tapeLineOut[3];
  bridgeState.lastR504LineOut[0] = recorderOut.lineOut[0];
  bridgeState.lastR504LineOut[1] = recorderOut.lineOut[1];
  bridgeState.lastR504LineOut[2] = recorderOut.lineOut[2];
  bridgeState.lastR504LineOut[3] = recorderOut.lineOut[3];

  return { mixerOut, recorderOut };
}
