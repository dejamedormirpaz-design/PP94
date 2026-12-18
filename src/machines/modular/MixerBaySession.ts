import type { MachineId } from '../Machine';
import { createDefaultAriaR504SessionExtension } from '../ariaR504/AriaR504Config';
import type { AriaR504SystemSessionExtension } from '../ariaR504/AriaR504Types';
import { createDefaultMtr642SessionState } from '../mtr642/Mtr642MixerUnit';
import type { Mtr642SessionState } from '../mtr642/Mtr642Types';
import { createDefaultMm30SessionState } from '../yamahaMt44/Mm30MixerUnit';
import { resolveConnectionProfile } from './MixerConnectionProfiles';
import type { RegisteredMixerId } from './MixerRegistry';

/**
 * Estado persistente independiente de **C.A.S.E. MIXER BAY**.
 * Conserva por separado el estado de cada grabador y de cada mixer para que
 * desconectar o intercambiar mixers nunca destruya parámetros, automatizaciones
 * ni configuraciones previas.
 */
export interface MixerBaySessionState {
  readonly schemaVersion: 1;
  activeRecorderId: MachineId;
  activeMixerId: RegisteredMixerId | null;
  activeConnectionProfileId: string | null;
  ariaR504State: AriaR504SystemSessionExtension;
  mtr642State: Mtr642SessionState;
  yamahaMm30State: Record<string, unknown>;
}

export function createDefaultMixerBayState(
  recorderId: MachineId = 'aria-r504'
): MixerBaySessionState {
  const defaultProfile = resolveConnectionProfile(recorderId, 'mtr-642');
  return {
    schemaVersion: 1,
    activeRecorderId: recorderId,
    activeMixerId: defaultProfile ? 'mtr-642' : null,
    activeConnectionProfileId: defaultProfile?.profileId ?? null,
    ariaR504State: createDefaultAriaR504SessionExtension(),
    mtr642State: createDefaultMtr642SessionState(),
    yamahaMm30State: createDefaultMm30SessionState() as unknown as Record<string, unknown>,
  };
}

export interface MixerSwitchResult {
  readonly accepted: boolean;
  readonly reason: string;
  readonly state: MixerBaySessionState;
}

/**
 * Conecta o desconecta una mixer independiente sin modificar jamás el estado del grabador
 * ni sobrescribir el estado almacenado de las mixers desconectadas.
 */
export function selectMixerForRecorder(
  current: MixerBaySessionState,
  mixerId: RegisteredMixerId | null
): MixerSwitchResult {
  if (mixerId === null) {
    return {
      accepted: true,
      reason: 'Mixer desconectada; el grabador opera de forma independiente conservando su estado.',
      state: {
        ...structuredClone(current),
        activeMixerId: null,
        activeConnectionProfileId: null,
      },
    };
  }

  const profile = resolveConnectionProfile(current.activeRecorderId, mixerId);
  if (!profile) {
    return {
      accepted: false,
      reason: `Combinación no autorizada: "${current.activeRecorderId}" + "${mixerId}" no tiene perfil de conexión verificado.`,
      state: current,
    };
  }

  return {
    accepted: true,
    reason: `Conectado mediante ${profile.profileId}.`,
    state: {
      ...structuredClone(current),
      activeMixerId: mixerId,
      activeConnectionProfileId: profile.profileId,
    },
  };
}

export function serializeMixerBayState(state: MixerBaySessionState): string {
  return JSON.stringify(state);
}

export function parseMixerBayState(json: string): MixerBaySessionState {
  const parsed = JSON.parse(json) as Partial<MixerBaySessionState>;
  const fallback = createDefaultMixerBayState(parsed.activeRecorderId ?? 'aria-r504');
  return {
    schemaVersion: 1,
    activeRecorderId: parsed.activeRecorderId ?? fallback.activeRecorderId,
    activeMixerId: parsed.activeMixerId ?? null,
    activeConnectionProfileId: parsed.activeConnectionProfileId ?? null,
    ariaR504State: parsed.ariaR504State ?? fallback.ariaR504State,
    mtr642State: parsed.mtr642State ?? fallback.mtr642State,
    yamahaMm30State: parsed.yamahaMm30State ?? fallback.yamahaMm30State,
  };
}
