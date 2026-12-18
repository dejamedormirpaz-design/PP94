import React, { useState } from 'react';
import type { MachineId } from '../../machines/Machine';
import {
  listAuthorizedProfilesForRecorder,
  resolveConnectionProfile,
} from '../../machines/modular/MixerConnectionProfiles';
import {
  type MixerBaySessionState,
  selectMixerForRecorder,
} from '../../machines/modular/MixerBaySession';
import {
  isMixerAuthorizedForRecorder,
  listRegisteredMixers,
  type RegisteredMixerId,
} from '../../machines/modular/MixerRegistry';
import { buildAriaR504CassetteCompatibilityMatrix } from '../../machines/ariaR504/AriaR504Config';
import { AriaRotaryKnob } from '../ariaR504/AriaHardwareControls';
import { AriaR504RackView } from '../ariaR504/AriaR504RackView';
import { Mtr642MixerView } from '../mtr642/Mtr642MixerView';
import { Mtr642RearPanel } from '../mtr642/Mtr642RearPanel';

type BayViewMode = 'bay' | 'r504' | 'mtr642' | 'mtr-rear' | 'dual';

export interface MixerBayModalProps {
  state: MixerBaySessionState;
  initialView?: BayViewMode;
  onChangeState: (next: MixerBaySessionState) => void;
  onClose: () => void;
}

const SUPPORTED_MODULAR_RECORDERS: ReadonlyArray<{ id: MachineId; label: string }> = [
  { id: 'aria-r504', label: 'ARIA STUDIOTRACK IIII R504 (1984)' },
  { id: 'yamaha-mt44', label: 'Yamaha MT44 (1983)' },
  { id: 'yamaha-pb44', label: 'Yamaha PB44 Patchbay (1983)' },
];

export const MixerBayModal: React.FC<MixerBayModalProps> = ({
  state,
  initialView = 'bay',
  onChangeState,
  onClose,
}) => {
  const [subView, setSubView] = useState<BayViewMode>(initialView);
  const [notice, setNotice] = useState<string | null>(null);

  const mixers = listRegisteredMixers();
  const activeProfile = state.activeMixerId
    ? resolveConnectionProfile(state.activeRecorderId, state.activeMixerId)
    : null;
  const authorizedForRecorder = listAuthorizedProfilesForRecorder(state.activeRecorderId);

  const handleRecorderChange = (recorderId: MachineId) => {
    const allowedMixers = listAuthorizedProfilesForRecorder(recorderId);
    const keepMixer =
      state.activeMixerId && isMixerAuthorizedForRecorder(state.activeMixerId, recorderId)
        ? state.activeMixerId
        : null;
    const nextProfile = keepMixer ? resolveConnectionProfile(recorderId, keepMixer) : null;
    onChangeState({
      ...state,
      activeRecorderId: recorderId,
      activeMixerId: keepMixer,
      activeConnectionProfileId: nextProfile?.profileId ?? null,
    });
    setNotice(
      allowedMixers.length > 0
        ? `Grabador activo: ${recorderId}. Perfiles autorizados: ${allowedMixers.map((p) => p.displayName).join(', ')}.`
        : 'Sin perfiles autorizados.'
    );
  };

  const handleSelectMixer = (mixerId: RegisteredMixerId | null) => {
    const res = selectMixerForRecorder(state, mixerId);
    setNotice(res.reason);
    if (res.accepted) {
      onChangeState(res.state);
    }
  };

  if (subView === 'r504') {
    return (
      <div className="fixed inset-0 z-50 bg-[#171615] overflow-hidden">
        <AriaR504RackView
          state={state.ariaR504State}
          onChangeState={(ariaR504State) => onChangeState({ ...state, ariaR504State })}
          onClose={() => setSubView('bay')}
        />
      </div>
    );
  }

  if (subView === 'mtr642') {
    return (
      <div className="fixed inset-0 z-50 bg-[#171615] overflow-hidden">
        <Mtr642MixerView
          state={state.mtr642State}
          onChangeState={(mtr642State) => onChangeState({ ...state, mtr642State })}
          onClose={() => setSubView('bay')}
        />
      </div>
    );
  }

  if (subView === 'mtr-rear') {
    return (
      <div className="fixed inset-0 z-50 bg-[#171615] overflow-hidden">
        <Mtr642RearPanel onClose={() => setSubView('dual')} titleSuffix="1984" />
      </div>
    );
  }

  if (subView === 'dual') {
    const cassetteRows = buildAriaR504CassetteCompatibilityMatrix().filter((r) => r.isSelectable);
    const activeLabel =
      state.activeMixerId === 'mtr-642'
        ? 'MTR 6-4-2 (1984)'
        : state.activeMixerId === 'yamaha-mm30'
        ? 'Yamaha MM30'
        : 'Modo independiente';

    return (
      <div
        className="fixed inset-0 z-50 bg-[#171615] text-[#e8e5de] flex flex-col p-2 gap-1.5 overflow-hidden"
        data-testid="aria-r504-mtr642-dual-view"
      >
        {/* Single compact top bar inside 1280x720 */}
        <div className="flex items-center justify-between border border-[#34322f] bg-[#201f1d] px-3 py-1 shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-xs font-bold tracking-[0.06em] whitespace-nowrap">
              ARIA STUDIOTRACK IIII R504 + {activeLabel}
            </span>
            <span className="font-mono text-[9.5px] text-[#a39e95] whitespace-nowrap truncate">
              · 3¾ ips · CrO₂ 70 µs · Aria NR (Fixed) · MTR TAPE LINE OUT 1–4 ↔ R504 LINE IN/OUT 1–4 · 6 INSERTS: PENDING
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSubView('r504')}
              className="border border-[#4d4a44] bg-[#272522] px-2 py-0.5 font-mono text-[9.5px] cursor-pointer whitespace-nowrap"
            >
              SOLO R504
            </button>
            <button
              type="button"
              onClick={() => setSubView('mtr642')}
              className="border border-[#4d4a44] bg-[#272522] px-2 py-0.5 font-mono text-[9.5px] cursor-pointer whitespace-nowrap"
            >
              SOLO MTR 6-4-2
            </button>
            <button
              type="button"
              onClick={() => setSubView('mtr-rear')}
              className="border border-[#875831] bg-[#2e2217] px-2 py-0.5 font-mono text-[9.5px] text-[#f0dec6] cursor-pointer whitespace-nowrap"
            >
              TRASERA MTR
            </button>
            <button
              type="button"
              onClick={() => setSubView('bay')}
              className="border border-[#875831] bg-[#3f2c1a] px-2.5 py-0.5 font-mono text-[9.5px] text-[#f3e3d0] cursor-pointer whitespace-nowrap"
            >
              MIXER BAY
            </button>
            <button
              type="button"
              onClick={onClose}
              className="border border-[#5c5851] bg-[#2e2c29] px-2.5 py-0.5 font-mono text-[9.5px] cursor-pointer whitespace-nowrap"
            >
              CERRAR
            </button>
          </div>
        </div>

        {/* Main 1280x720 Studio Pair: Left R504 Rack + Operational Controls | Right Full-Height MTR 6-4-2 */}
        <div className="flex-1 min-h-0 flex items-stretch justify-center gap-2 overflow-hidden">
          {/* Left column: 3U R504 Rack + Tape/FX/Footswitch/MTR Group & Aux strip */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 overflow-hidden">
            <AriaR504RackView
              embedded
              state={state.ariaR504State}
              onChangeState={(ariaR504State) => onChangeState({ ...state, ariaR504State })}
            />

            {/* Operational patch, cassette, U-Joint loops, footswitch & MTR auxiliary master controls */}
            <div className="shrink-0 grid grid-cols-12 gap-2 border border-[#34322f] bg-[#1e1d1b] p-2">
              {/* R504 Tape + FX Loops + Footswitch */}
              <div className="col-span-6 flex flex-col justify-between gap-1.5 border-r border-[#302e2a] pr-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[11px] font-bold tracking-[0.04em] text-[#ebe7df]">
                    R504 · CINTA, LOOPS Y PEDAL
                  </span>
                  <select
                    aria-label="Perfil Compact Cassette"
                    className="border border-[#4c4944] bg-[#141312] px-1.5 py-0.5 font-mono text-[9.5px] text-[#e8e5de] max-w-[190px]"
                    value={state.ariaR504State.activeCassetteProfileId}
                    onChange={(e) =>
                      onChangeState({
                        ...state,
                        ariaR504State: {
                          ...state.ariaR504State,
                          activeCassetteProfileId: e.target.value,
                        },
                      })
                    }
                  >
                    {cassetteRows.map((row) => (
                      <option key={row.profileId} value={row.profileId}>
                        {row.displayName} [{row.status === 'COMPATIBLE' ? 'REF' : 'CrO2'}]
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {state.ariaR504State.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2 | 3;
                    return (
                      <button
                        key={ch.channelNumber}
                        type="button"
                        onClick={() => {
                          const nextR504 = structuredClone(state.ariaR504State);
                          nextR504.channels[idx].loop.uJointBridged = !ch.loop.uJointBridged;
                          onChangeState({ ...state, ariaR504State: nextR504 });
                        }}
                        className={`py-1 px-1 border font-mono text-[8.5px] cursor-pointer text-center ${
                          ch.loop.uJointBridged
                            ? 'border-[#4b6f56] bg-[#1f3025] text-[#c5e2cd]'
                            : 'border-[#c9953e] bg-[#4c3818] text-[#f5dfb3]'
                        }`}
                      >
                        <div>FX {ch.channelNumber}</div>
                        <div className="text-[7.5px] opacity-85">
                          {ch.loop.uJointBridged ? 'BRIDGED' : 'INSERT'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeState({
                        ...state,
                        ariaR504State: {
                          ...state.ariaR504State,
                          footswitchClosed: !state.ariaR504State.footswitchClosed,
                        },
                      })
                    }
                    className={`px-2.5 py-1 border font-mono text-[9px] cursor-pointer whitespace-nowrap ${
                      state.ariaR504State.footswitchClosed
                        ? 'border-[#c9382c] bg-[#6e211a] text-white'
                        : 'border-[#4d4a44] bg-[#272522] text-[#d4d0c8]'
                    }`}
                  >
                    FOOTSWITCH (NO): {state.ariaR504State.footswitchClosed ? 'CLOSED' : 'OPEN'}
                  </button>
                  <span className="font-mono text-[8.5px] text-[#9e9991] text-right leading-tight">
                    Type I, III, IV y PENDING bloqueados
                  </span>
                </div>

                <div className="border-t border-[#302e2a] pt-1 font-mono text-[8.5px] text-[#b4afa6] flex flex-col gap-0.5">
                  <span>• MTR TAPE LINE OUT 1–4 → R504 LINE IN 1–4</span>
                  <span>• R504 LINE OUT 1–4 → MTR TAPE RETURN CH 3–6</span>
                </div>
              </div>

              {/* MTR 6-4-2 Groups & Auxiliary Master Knobs */}
              <div className="col-span-6 flex flex-col justify-between gap-1.5 pl-1">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[11px] font-bold tracking-[0.04em] text-[#ebe7df]">
                    MTR 6-4-2 · GRUPOS Y AUXILIARES
                  </span>
                  <span className="font-mono text-[8.5px] text-[#d89d50]">
                    6 INSERTS: PENDING
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {([0, 1, 2, 3] as const).map((g) => (
                    <div
                      key={g}
                      className="flex flex-col items-center border border-[#2f2d29] bg-[#171614] py-1"
                    >
                      <AriaRotaryKnob
                        label={`GRP ${g + 1}`}
                        value={state.mtr642State.groupFaders[g]}
                        min={0}
                        max={1}
                        defaultValue={0.75}
                        size={34}
                        capColor="silver"
                        onChange={(val) => {
                          const nextMtr = structuredClone(state.mtr642State);
                          nextMtr.groupFaders[g] = val;
                          onChangeState({ ...state, mtr642State: nextMtr });
                        }}
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <div className="flex flex-col items-center border border-[#2f2d29] bg-[#171614] py-1">
                    <AriaRotaryKnob
                      label="AUX 1"
                      value={state.mtr642State.aux1MasterLevel}
                      min={0}
                      max={1}
                      defaultValue={0.75}
                      size={32}
                      capColor="green"
                      onChange={(aux1MasterLevel) =>
                        onChangeState({
                          ...state,
                          mtr642State: { ...state.mtr642State, aux1MasterLevel },
                        })
                      }
                    />
                  </div>
                  <div className="flex flex-col items-center border border-[#2f2d29] bg-[#171614] py-1">
                    <AriaRotaryKnob
                      label="AUX 2 SND"
                      value={state.mtr642State.aux2SendMasterLevel}
                      min={0}
                      max={1}
                      defaultValue={0.75}
                      size={32}
                      capColor="blue"
                      onChange={(aux2SendMasterLevel) =>
                        onChangeState({
                          ...state,
                          mtr642State: { ...state.mtr642State, aux2SendMasterLevel },
                        })
                      }
                    />
                  </div>
                  <div className="flex flex-col items-center border border-[#2f2d29] bg-[#171614] py-1">
                    <AriaRotaryKnob
                      label="MONITOR"
                      value={state.mtr642State.monitorLevel}
                      min={0}
                      max={1}
                      defaultValue={0.75}
                      size={32}
                      capColor="white"
                      onChange={(monitorLevel) =>
                        onChangeState({
                          ...state,
                          mtr642State: { ...state.mtr642State, monitorLevel },
                        })
                      }
                    />
                  </div>
                  <div className="flex flex-col items-center border border-[#2f2d29] bg-[#171614] py-1">
                    <AriaRotaryKnob
                      label="HP AUX 1"
                      value={state.mtr642State.phonesAux1Level}
                      min={0}
                      max={1}
                      defaultValue={0.75}
                      size={32}
                      capColor="red"
                      onChange={(phonesAux1Level) =>
                        onChangeState({
                          ...state,
                          mtr642State: { ...state.mtr642State, phonesAux1Level },
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Authentic MTR 6-4-2 Rear Panel directly visible below R504 inside 1280x720 */}
            <Mtr642RearPanel compact />
          </div>

          {/* Right column: Full-height wooden-cheek MTR 6-4-2 Console */}
          <div className="shrink-0 flex items-center justify-center">
            <Mtr642MixerView
              embedded
              state={state.mtr642State}
              onChangeState={(mtr642State) => onChangeState({ ...state, mtr642State })}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121110] p-3 overflow-hidden"
      data-testid="case-mixer-bay-modal"
    >
      <div className="flex h-full max-h-[690px] w-full max-w-[1232px] flex-col border border-[#3e3b36] bg-[#1b1a18] text-[#e8e5de] p-3 gap-2 overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between border border-[#34322f] bg-[#22211f] px-3 py-1.5 shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-bold tracking-[0.06em]">
              C.A.S.E. MIXER BAY
            </span>
            <span className="font-mono text-[10px] text-[#9e9991]">
              Grabadores y mixers independientes · Perfiles explícitos verificados
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="border border-[#504d47] bg-[#2b2926] px-2.5 py-0.5 font-mono text-[10px] cursor-pointer whitespace-nowrap"
              onClick={() => setSubView('r504')}
            >
              ABRIR R504
            </button>
            <button
              type="button"
              className="border border-[#504d47] bg-[#2b2926] px-2.5 py-0.5 font-mono text-[10px] cursor-pointer whitespace-nowrap"
              onClick={() => setSubView('mtr642')}
            >
              ABRIR MTR 6-4-2
            </button>
            <button
              type="button"
              className="border border-[#875831] bg-[#3f2c1a] px-2.5 py-0.5 font-mono text-[10px] text-[#f3e3d0] cursor-pointer whitespace-nowrap"
              onClick={() => setSubView('dual')}
            >
              VISTA DUAL
            </button>
            <button
              type="button"
              className="border border-[#66615a] bg-[#33312d] px-2.5 py-0.5 font-mono text-[10px] cursor-pointer whitespace-nowrap"
              onClick={onClose}
            >
              CERRAR
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 min-h-0 grid-cols-12 gap-2.5">
          {/* Left: Recorder & Mixer selectors + Authentic hardware mini-preview */}
          <div className="col-span-5 flex flex-col gap-2 min-h-0">
            <div className="border border-[#34322f] bg-[#22211f] p-2.5 flex flex-col gap-1.5">
              <span className="font-display text-xs font-bold tracking-[0.04em]">
                1. Grabador compatible
              </span>
              {SUPPORTED_MODULAR_RECORDERS.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  className={`text-left px-2.5 py-1.5 font-mono text-[10.5px] border cursor-pointer ${
                    state.activeRecorderId === rec.id
                      ? 'border-[#d89d50] bg-[#46361f] text-white'
                      : 'border-[#34322f] bg-[#1a1917] text-[#bab5ac]'
                  }`}
                  onClick={() => handleRecorderChange(rec.id)}
                >
                  {rec.label}
                </button>
              ))}
            </div>

            <div className="border border-[#34322f] bg-[#22211f] p-2.5 flex flex-col gap-1.5">
              <span className="font-display text-xs font-bold tracking-[0.04em]">
                2. Mixer independiente
              </span>
              <button
                type="button"
                className={`text-left px-2.5 py-1.5 font-mono text-[10.5px] border cursor-pointer ${
                  state.activeMixerId === null
                    ? 'border-[#6ea5d8] bg-[#22394f] text-white'
                    : 'border-[#34322f] bg-[#1a1917] text-[#bab5ac]'
                }`}
                onClick={() => handleSelectMixer(null)}
              >
                Ninguna (grabador independiente)
              </button>
              {mixers.map((mx) => {
                const authorized = isMixerAuthorizedForRecorder(mx.mixerId, state.activeRecorderId);
                const selected = state.activeMixerId === mx.mixerId;
                return (
                  <button
                    key={mx.mixerId}
                    type="button"
                    disabled={!authorized}
                    className={`text-left px-2.5 py-1.5 font-mono text-[10.5px] border ${
                      selected
                        ? 'border-[#5a9e6f] bg-[#23432e] text-white cursor-pointer'
                        : authorized
                        ? 'border-[#34322f] bg-[#1a1917] text-[#e8e5de] cursor-pointer'
                        : 'border-[#2c2a27] bg-[#171614] text-[#6d6962] cursor-not-allowed'
                    }`}
                    onClick={() => handleSelectMixer(mx.mixerId)}
                  >
                    <div className="flex justify-between">
                      <span className="font-bold">{mx.displayName}</span>
                      <span className="text-[9px]">
                        {authorized ? 'AUTORIZADA' : 'INCOMPATIBLE'}
                      </span>
                    </div>
                    <div className="text-[9px] text-[#a39e95]">{mx.architectureSummary}</div>
                  </button>
                );
              })}
            </div>

            {notice && (
              <div className="border border-[#4c4842] bg-[#161513] px-2.5 py-1.5 font-mono text-[10px] text-[#d89d50]">
                {notice}
              </div>
            )}

            {/* Quick unit visual summary */}
            <div className="mt-auto border border-[#34322f] bg-[#22211f] px-2.5 py-2 font-mono text-[9.5px] text-[#a8a39a] flex justify-between items-center">
              <span>R504: 3U rack · CrO₂ 70 µs · Aria NR</span>
              <span>MTR: 6-4-2 · madera · inserts PENDING</span>
            </div>
          </div>

          {/* Right: Active connection profile map */}
          <div className="col-span-7 border border-[#34322f] bg-[#22211f] p-2.5 flex flex-col gap-2 min-h-0">
            <div className="flex items-center justify-between border-b border-[#34322f] pb-1.5">
              <span className="font-display text-xs font-bold tracking-[0.04em]">
                3. Perfil de conexión activo
              </span>
              <span className="font-mono text-[10px] text-[#a39e95]">
                {activeProfile ? activeProfile.profileId : 'DESCONECTADO'}
              </span>
            </div>

            {!activeProfile ? (
              <div className="flex-1 flex items-center justify-center font-mono text-xs text-[#948f87]">
                El grabador opera en modo independiente. Perfiles disponibles:{' '}
                {authorizedForRecorder.map((p) => p.displayName).join(', ')}.
              </div>
            ) : (
              <>
                <div className="font-mono text-[10px] text-[#b4afa6]">
                  Fuente: {activeProfile.documentationSource}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {activeProfile.links.map((lk) => (
                    <div
                      key={lk.id}
                      className="flex items-center justify-between border border-[#34322f] bg-[#181715] px-2.5 py-1.5 font-mono text-[10px]"
                    >
                      <span className="text-[#e8e5de]">{lk.sourceEndpoint}</span>
                      <span className="text-[#948f87]">→</span>
                      <span className="text-[#e8e5de]">{lk.targetEndpoint}</span>
                      <span
                        className={`text-[9px] font-bold ${
                          lk.status === 'ACTIVE' ? 'text-[#9bd3aa]' : 'text-[#e0ad63]'
                        }`}
                      >
                        {lk.status} ({lk.certainty})
                      </span>
                    </div>
                  ))}
                </div>
                {activeProfile.pendingNotes.length > 0 && (
                  <div className="mt-auto border-t border-[#34322f] pt-1.5 font-mono text-[9.5px] text-[#d89d50] flex flex-col gap-0.5">
                    {activeProfile.pendingNotes.map((n, i) => (
                      <div key={i}>• {n}</div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
