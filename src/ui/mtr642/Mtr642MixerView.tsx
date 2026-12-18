import React, { useState } from 'react';
import { MTR_642_DISPLAY_NAME } from '../../machines/mtr642/Mtr642MixerUnit';
import type { Mtr642ChannelState, Mtr642SessionState } from '../../machines/mtr642/Mtr642Types';
import { AriaRotaryKnob, MtrLadderFader, PanelJack } from '../ariaR504/AriaHardwareControls';
import { Mtr642RearPanel } from './Mtr642RearPanel';

export interface Mtr642MixerViewProps {
  state: Mtr642SessionState;
  ppiLeds?: readonly [boolean, boolean, boolean, boolean, boolean, boolean];
  onChangeState: (next: Mtr642SessionState) => void;
  onClose?: () => void;
  embedded?: boolean;
}

const REAR_JACK_ROWS: ReadonlyArray<ReadonlyArray<string>> = [
  ['MIC 1', 'MIC 2', 'MIC 3', 'MIC 4', 'MIC 5', 'MIC 6'],
  ['LINE 1', 'LINE 2', 'RET 1', 'RET 2', 'RET 3', 'RET 4'],
  ['GRP 1', 'GRP 2', 'GRP 3', 'GRP 4', 'ST L', 'ST R'],
  ['AUX 1', 'AUX 2S', 'AUX 2R', 'MON L', 'MON R', '2-TRK'],
];

export const Mtr642MixerView: React.FC<Mtr642MixerViewProps> = ({
  state,
  ppiLeds = [false, false, false, false, false, false],
  onChangeState,
  onClose,
  embedded = false,
}) => {
  const [showRear, setShowRear] = useState(false);

  const updateCh = (idx: number, patch: Partial<Mtr642ChannelState>) => {
    const next = structuredClone(state);
    next.channels[idx] = { ...next.channels[idx], ...patch };
    onChangeState(next);
  };

  if (showRear && !embedded) {
    return (
      <div className="h-full w-full bg-[#171615]" data-testid="mtr-642-mixer-view">
        <Mtr642RearPanel onClose={() => setShowRear(false)} titleSuffix="1984" />
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col w-full bg-[#171615] text-[#e8e5de] select-none overflow-hidden ${
        embedded ? 'p-1 gap-1' : 'h-full p-2.5 gap-2'
      }`}
      data-testid="mtr-642-mixer-view"
    >
      {/* Top bar (non-faceplate) */}
      {!embedded && (
        <div className="mx-auto w-full max-w-[1232px] flex items-center justify-between border border-[#34322f] bg-[#201f1d] px-3 py-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-xs font-bold tracking-[0.06em] whitespace-nowrap">
              {MTR_642_DISPLAY_NAME}
            </span>
            <span className="font-mono text-[10px] text-[#a39e95] whitespace-nowrap truncate">
              · 6 INPUT → 4 TRACK GROUPS + STEREO MIX · EQ 80/2k/12k (±18 dB) · 6 INSERTS: PENDING
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowRear(true)}
              className="border border-[#875831] bg-[#3f2c1a] px-2.5 py-0.5 font-mono text-[10px] text-[#f3e3d0] cursor-pointer whitespace-nowrap"
            >
              PANEL TRASERO
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="border border-[#5c5851] bg-[#2e2c29] px-2.5 py-0.5 font-mono text-[10px] text-[#f0ede6] cursor-pointer whitespace-nowrap"
              >
                VOLVER
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Landscape Workspace: Rear Panel Reference | Wooden-Cheek MTR 6-4-2 Console | Auxiliary Output Strip */}
      <div
        className={`mx-auto w-full flex-1 min-h-0 flex items-stretch justify-center gap-3 ${
          embedded ? 'max-w-full' : 'max-w-[1232px]'
        }`}
      >
        {/* Left: Compact Rear Panel Bay Silhouette matching Photo 3 (NO active insert jacks!) */}
        {!embedded && (
          <div className="w-[218px] shrink-0 flex flex-col justify-between border border-[#34322f] bg-[#201f1d] p-2 gap-1.5">
            <div className="border-b border-[#34322f] pb-1">
              <div className="font-display text-[11px] font-bold tracking-[0.06em] text-[#e8e4db]">
                PANEL TRASERO
              </div>
              <div className="font-mono text-[8.5px] text-[#9c978f]">
                Referencia de conexiones reales
              </div>
            </div>

            <div className="border border-[#47331f] bg-[#2a2927] p-2 flex flex-col gap-2">
              {REAR_JACK_ROWS.map((row, ri) => (
                <div key={ri} className="grid grid-cols-6 gap-1">
                  {row.map((lbl) => (
                    <div key={lbl} className="flex flex-col items-center gap-[2px]">
                      <PanelJack />
                      <span className="font-mono text-[5.5px] text-[#bdb8ae] leading-none whitespace-nowrap">
                        {lbl}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="border border-[#3d3934] bg-[#191816] p-2 font-mono text-[8.5px] text-[#b4afa6] flex flex-col gap-1">
              <div className="text-[#d89d50] font-bold">6 INSERTS: PENDING</div>
              <div>No instanciados ni incluidos en el flujo DSP o en la interfaz hasta verificación primaria.</div>
            </div>

            <div className="border-t border-[#34322f] pt-1 font-mono text-[8.5px] text-[#9c978f] flex flex-col gap-0.5">
              <span>• Entrada 50 kΩ · Línea -30 dB (CH 1–2)</span>
              <span>• Sin vúmetros (solo LED PPI post-EQ)</span>
              <span>• Sin PFL · Sin talkback</span>
            </div>
          </div>
        )}

        {/* Center: Authentic Wooden-Cheek MTR 6-4-2 Console matching Photo 2 */}
        <div className="flex items-stretch border border-[#231910] bg-[#1c1b19] shrink-0">
          {/* Left Oak/Walnut Wooden Cheek */}
          <div
            className="w-[22px] shrink-0 bg-[#875831] border-r-2 border-[#4f321a]"
            aria-hidden="true"
          >
            <div className="w-full h-full flex justify-around opacity-25">
              <span className="w-[1px] h-full bg-[#3f2511]" />
              <span className="w-[1px] h-full bg-[#c48d57]" />
              <span className="w-[1px] h-full bg-[#3f2511]" />
            </div>
          </div>

          {/* Dark Matte Steel Faceplate */}
          <div className="bg-[#272726] flex flex-col px-1.5 pb-1.5 pt-1">
            {/* Top jack barrels row echoing Photo 2 */}
            <div className="grid grid-cols-7 gap-1 border-b border-[#3a3a38] pb-1 mb-1">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="flex justify-center">
                  <span className="w-3.5 h-1.5 bg-[#121211] border border-[#444441]" />
                </div>
              ))}
              <div className="flex justify-center gap-1">
                <span className="w-3 h-1.5 bg-[#121211] border border-[#444441]" />
                <span className="w-3 h-1.5 bg-[#121211] border border-[#444441]" />
              </div>
            </div>

            {/* 6 Channel Strips + Master Column separated by crisp white hairlines */}
            <div className="flex flex-1 min-h-0">
              {state.channels.map((ch, i) => {
                const isTapeCh = ch.channelNumber >= 3;
                const knobSz = embedded ? 26 : 28;
                const faderH = embedded ? 124 : 112;
                return (
                  <div
                    key={ch.channelNumber}
                    data-testid={`mtr-ch-${ch.channelNumber}`}
                    className={`flex flex-col items-center justify-between border-r border-[#d9d6ce]/65 ${
                      embedded ? 'w-[62px] px-1 gap-0.5 py-0.5' : 'w-[86px] px-2 gap-1 py-0.5'
                    }`}
                  >
                    {/* 1. Source push button: Mic/Line (CH 1-2) or Mic/Tape 1..4 (CH 3-6) */}
                    <div className="flex flex-col items-center gap-[2px]">
                      <div className="flex items-center gap-1">
                        <span className="font-sans text-[6.5px] leading-tight text-[#e3e0d8]">
                          {isTapeCh ? `Tape ${ch.channelNumber - 2}` : 'Line'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCh(i, {
                              inputSource: isTapeCh
                                ? ch.inputSource === 'tape-return'
                                  ? 'mic'
                                  : 'tape-return'
                                : ch.inputSource === 'line'
                                ? 'mic'
                                : 'line',
                            })
                          }
                          className={`w-3.5 h-3.5 rounded-full border border-[#141414] cursor-pointer ${
                            ch.inputSource !== 'mic' ? 'bg-[#d0cec8]' : 'bg-[#73726e]'
                          }`}
                          title={
                            isTapeCh
                              ? `CH ${ch.channelNumber}: ${ch.inputSource === 'tape-return' ? `TAPE ${ch.channelNumber - 2}` : 'MIC'}`
                              : `CH ${ch.channelNumber}: ${ch.inputSource === 'line' ? 'LINE -30dB' : 'MIC 50k'}`
                          }
                        />
                      </div>
                    </div>

                    {/* 2. RED GAIN knob */}
                    <AriaRotaryKnob
                      label="GAIN"
                      value={ch.gainDb}
                      min={0}
                      max={42}
                      defaultValue={isTapeCh ? 0 : 30}
                      step={1}
                      size={knobSz}
                      capColor="red"
                      title={`CH ${ch.channelNumber} GAIN: ${Math.round(ch.gainDb)} dB`}
                      onChange={(gainDb) => updateCh(i, { gainDb })}
                    />

                    {/* 3. Three BLACK EQ knobs: HI 12k, MID 2k, LO 80 */}
                    <AriaRotaryKnob
                      label="HI"
                      value={ch.eqHighDb}
                      min={-18}
                      max={18}
                      defaultValue={0}
                      step={0.5}
                      size={knobSz}
                      capColor="black"
                      centerTick
                      title={`HI 12 kHz: ${ch.eqHighDb.toFixed(1)} dB`}
                      onChange={(eqHighDb) => updateCh(i, { eqHighDb })}
                    />
                    <AriaRotaryKnob
                      label="MID"
                      value={ch.eqMidDb}
                      min={-18}
                      max={18}
                      defaultValue={0}
                      step={0.5}
                      size={knobSz}
                      capColor="black"
                      centerTick
                      title={`MID 2 kHz: ${ch.eqMidDb.toFixed(1)} dB`}
                      onChange={(eqMidDb) => updateCh(i, { eqMidDb })}
                    />
                    <AriaRotaryKnob
                      label="LO"
                      value={ch.eqLowDb}
                      min={-18}
                      max={18}
                      defaultValue={0}
                      step={0.5}
                      size={knobSz}
                      capColor="black"
                      centerTick
                      title={`LO 80 Hz: ${ch.eqLowDb.toFixed(1)} dB`}
                      onChange={(eqLowDb) => updateCh(i, { eqLowDb })}
                    />

                    {/* 4. GREEN AUX 1 knob */}
                    <AriaRotaryKnob
                      label="AUX 1"
                      value={isTapeCh ? ch.tapeCueLevel : ch.aux1Send}
                      min={0}
                      max={1}
                      defaultValue={isTapeCh ? 0.65 : 0}
                      size={knobSz}
                      capColor="green"
                      title={
                        isTapeCh
                          ? `TAPE CUE / AUX 1: ${Math.round(ch.tapeCueLevel * 100)}%`
                          : `AUX 1 (${ch.aux1PrePost.toUpperCase()}): ${Math.round(ch.aux1Send * 100)}%`
                      }
                      onChange={(v) =>
                        updateCh(i, isTapeCh ? { tapeCueLevel: v } : { aux1Send: v })
                      }
                    />

                    {/* 5. Push button: Post/Pre (CH 1-2) or FX/T.Cue (CH 3-6) */}
                    <div className="flex items-center gap-1">
                      <span className="font-sans text-[6.5px] text-[#e3e0d8] whitespace-nowrap">
                        {isTapeCh ? 'T.Cue' : ch.aux1PrePost === 'pre' ? 'Pre' : 'Post'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          isTapeCh
                            ? updateCh(i, { tapeCueEnabled: !ch.tapeCueEnabled })
                            : updateCh(i, {
                                aux1PrePost: ch.aux1PrePost === 'pre' ? 'post' : 'pre',
                              })
                        }
                        className={`w-3.5 h-3.5 rounded-full border border-[#141414] cursor-pointer ${
                          isTapeCh
                            ? ch.tapeCueEnabled
                              ? 'bg-[#d0cec8]'
                              : 'bg-[#666560]'
                            : ch.aux1PrePost === 'pre'
                            ? 'bg-[#d0cec8]'
                            : 'bg-[#666560]'
                        }`}
                        title={isTapeCh ? 'TAPE CUE (on/off)' : 'AUX 1 PRE / POST'}
                      />
                    </div>

                    {/* 6. BLUE AUX 2 post-fader knob */}
                    <AriaRotaryKnob
                      label="AUX 2"
                      value={ch.aux2Send}
                      min={0}
                      max={1}
                      defaultValue={0}
                      size={knobSz}
                      capColor="blue"
                      title={`AUX 2 (POST): ${Math.round(ch.aux2Send * 100)}%`}
                      onChange={(aux2Send) => updateCh(i, { aux2Send })}
                    />

                    {/* 7. BLACK MONITOR PAN knob on CH 3-6 ONLY (matches blank faceplate on CH 1-2 in photo!) */}
                    <div className="flex items-center justify-center" style={{ minHeight: knobSz + 10 }}>
                      {isTapeCh ? (
                        <AriaRotaryKnob
                          label="MON PAN"
                          value={ch.monitorPan}
                          min={-1}
                          max={1}
                          defaultValue={0}
                          step={0.05}
                          size={knobSz}
                          capColor="black"
                          centerTick
                          title={`MONITOR PAN: ${ch.monitorPan.toFixed(2)}`}
                          onChange={(monitorPan) => updateCh(i, { monitorPan })}
                        />
                      ) : (
                        <span className="sr-only">Sin monitor pan en canal externo</span>
                      )}
                    </div>

                    {/* 8. WHITE PAN knob */}
                    <AriaRotaryKnob
                      label="PAN"
                      value={ch.pan}
                      min={-1}
                      max={1}
                      defaultValue={0}
                      step={0.05}
                      size={knobSz}
                      capColor="white"
                      centerTick
                      title={`PAN: ${ch.pan.toFixed(2)}`}
                      onChange={(pan) => updateCh(i, { pan })}
                    />

                    {/* 9. PPI Red Peak LED + CH # + Routing Push Buttons 1-2 / 3-4 / ST */}
                    <div className="w-full flex items-center justify-between gap-0.5 px-0.5 pt-0.5">
                      <div className="flex flex-col items-center gap-[2px]">
                        <span className="font-mono text-[8px] font-bold text-[#eae7df] leading-none">
                          {ch.channelNumber}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full border border-[#141414] ${
                            ppiLeds[i] ? 'bg-[#e33d2d]' : 'bg-[#451d19]'
                          }`}
                          title="PPI Peak LED (post-EQ)"
                        />
                      </div>

                      <div className="flex flex-col gap-[2px]">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => updateCh(i, { assignGroup12: !ch.assignGroup12 })}
                            className={`w-3 h-3 rounded-full border border-[#141414] cursor-pointer ${
                              ch.assignGroup12 ? 'bg-[#d4b06a]' : 'bg-[#6f6e6a]'
                            }`}
                            title="Asignar a grupos 1-2"
                          />
                          <span className="font-mono text-[6px] text-[#dcd9d1]">1-2</span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => updateCh(i, { assignGroup34: !ch.assignGroup34 })}
                            className={`w-3 h-3 rounded-full border border-[#141414] cursor-pointer ${
                              ch.assignGroup34 ? 'bg-[#d4b06a]' : 'bg-[#6f6e6a]'
                            }`}
                            title="Asignar a grupos 3-4"
                          />
                          <span className="font-mono text-[6px] text-[#dcd9d1]">3-4</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => updateCh(i, { assignStereoMix: !ch.assignStereoMix })}
                        className={`px-1 py-0.5 border font-mono text-[6px] cursor-pointer leading-none ${
                          ch.assignStereoMix
                            ? 'border-[#5c9e71] bg-[#2a5438] text-white'
                            : 'border-[#4a4946] bg-[#1e1e1d] text-[#9b9890]'
                        }`}
                        title="Asignar a bus estéreo"
                      >
                        ST
                      </button>
                    </div>

                    {/* 10. Tall vertical 105mm-style white ladder fader */}
                    <MtrLadderFader
                      label={`FADER CH ${ch.channelNumber}`}
                      value={ch.fader}
                      heightPx={faderH}
                      onChange={(fader) => updateCh(i, { fader })}
                    />
                  </div>
                );
              })}

              {/* Master Section Column (Right inside wooden cheeks, matching Photo 2) */}
              <div
                className={`flex flex-col items-center justify-between ${
                  embedded ? 'w-[92px] px-1.5 gap-0.5 py-0.5' : 'w-[126px] px-2.5 gap-1 py-0.5'
                }`}
              >
                {/* MTR vintage outlined logo + power LED */}
                <div className="flex flex-col items-center gap-1 pt-1">
                  <div className="border-2 border-[#e8e5de] px-2.5 py-0.5 font-display text-sm font-bold tracking-[0.14em] text-[#f0ede6] leading-none">
                    MTR
                  </div>
                  <div className="font-mono text-[6px] tracking-[0.18em] text-[#c8c5bd]">
                    SIX · FOUR · TWO
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeState({ ...state, powerOn: !state.powerOn })}
                    className={`w-2.5 h-2.5 rounded-full border border-[#141414] cursor-pointer ${
                      state.powerOn ? 'bg-[#d9392b]' : 'bg-[#451d19]'
                    }`}
                    title={state.powerOn ? 'Power ON' : 'Power OFF'}
                  />
                </div>

                {/* Red PHONES knob */}
                <AriaRotaryKnob
                  label="PHONES"
                  value={state.phonesLevel}
                  min={0}
                  max={1}
                  defaultValue={0.75}
                  size={embedded ? 26 : 34}
                  capColor="red"
                  title={`PHONES: ${Math.round(state.phonesLevel * 100)}%`}
                  onChange={(phonesLevel) => onChangeState({ ...state, phonesLevel })}
                />

                {/* Blue AUX 2 RETURN knob */}
                <AriaRotaryKnob
                  label="AUX 2 RET"
                  value={state.aux2Return.level}
                  min={0}
                  max={1}
                  defaultValue={0.75}
                  size={embedded ? 26 : 34}
                  capColor="blue"
                  title={`AUX 2 RETURN: ${Math.round(state.aux2Return.level * 100)}%`}
                  onChange={(level) =>
                    onChangeState({ ...state, aux2Return: { ...state.aux2Return, level } })
                  }
                />

                {/* White AUX 2 PAN knob */}
                <AriaRotaryKnob
                  label="AUX 2 PAN"
                  value={state.aux2Return.pan}
                  min={-1}
                  max={1}
                  defaultValue={0}
                  step={0.05}
                  size={embedded ? 26 : 32}
                  capColor="white"
                  centerTick
                  title={`AUX 2 RETURN PAN: ${state.aux2Return.pan.toFixed(2)}`}
                  onChange={(pan) =>
                    onChangeState({ ...state, aux2Return: { ...state.aux2Return, pan } })
                  }
                />

                {/* AUX 2 RETURN routing buttons (1-2 / 3-4 / ST) */}
                <div className="flex flex-col items-center gap-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeState({
                          ...state,
                          aux2Return: {
                            ...state.aux2Return,
                            assignGroup12: !state.aux2Return.assignGroup12,
                          },
                        })
                      }
                      className={`w-3.5 h-3.5 rounded-full border border-[#141414] cursor-pointer ${
                        state.aux2Return.assignGroup12 ? 'bg-[#d4b06a]' : 'bg-[#6f6e6a]'
                      }`}
                      title="AUX 2 RET → Grupos 1-2"
                    />
                    <span className="font-mono text-[6.5px] text-[#dcd9d1]">1-2</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeState({
                          ...state,
                          aux2Return: {
                            ...state.aux2Return,
                            assignGroup34: !state.aux2Return.assignGroup34,
                          },
                        })
                      }
                      className={`w-3.5 h-3.5 rounded-full border border-[#141414] cursor-pointer ${
                        state.aux2Return.assignGroup34 ? 'bg-[#d4b06a]' : 'bg-[#6f6e6a]'
                      }`}
                      title="AUX 2 RET → Grupos 3-4"
                    />
                    <span className="font-mono text-[6.5px] text-[#dcd9d1]">3-4</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeState({
                        ...state,
                        aux2Return: {
                          ...state.aux2Return,
                          assignStereoMix: !state.aux2Return.assignStereoMix,
                        },
                      })
                    }
                    className={`px-2 py-0.5 border font-mono text-[6.5px] cursor-pointer ${
                      state.aux2Return.assignStereoMix
                        ? 'border-[#5c9e71] bg-[#2a5438] text-white'
                        : 'border-[#4a4946] bg-[#1e1e1d] text-[#9b9890]'
                    }`}
                  >
                    RET→ST
                  </button>
                </div>

                {/* Mix / Playback (2-TRK) switch */}
                <div className="flex items-center gap-1.5">
                  <span className="font-sans text-[6.5px] text-[#e3e0d8]">
                    {state.monitorPlayback2Track ? 'PLAYBK' : 'MIX'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeState({
                        ...state,
                        monitorPlayback2Track: !state.monitorPlayback2Track,
                      })
                    }
                    className={`w-4 h-4 rounded-full border border-[#141414] cursor-pointer ${
                      state.monitorPlayback2Track ? 'bg-[#6ea5d8]' : 'bg-[#d0cec8]'
                    }`}
                    title="Switch MIX / PLAYBACK (2 TRACK IN)"
                  />
                </div>

                {/* Dual Stereo Master Fader (L / R) */}
                <div className="flex flex-col items-center gap-0.5">
                  <div className="flex gap-4 font-mono text-[6.5px] text-[#d9d6ce]">
                    <span>L</span>
                    <span>R</span>
                  </div>
                  <MtrLadderFader
                    label="STEREO MASTER L/R"
                    value={state.stereoMasterFader}
                    dualCap
                    heightPx={embedded ? 124 : 112}
                    onChange={(stereoMasterFader) =>
                      onChangeState({ ...state, stereoMasterFader })
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Oak/Walnut Wooden Cheek */}
          <div
            className="w-[22px] shrink-0 bg-[#875831] border-l-2 border-[#4f321a]"
            aria-hidden="true"
          >
            <div className="w-full h-full flex justify-around opacity-25">
              <span className="w-[1px] h-full bg-[#3f2511]" />
              <span className="w-[1px] h-full bg-[#c48d57]" />
              <span className="w-[1px] h-full bg-[#3f2511]" />
            </div>
          </div>
        </div>

        {/* Right: Clean Auxiliary & Group Masters Strip (all working DSP params accessible without crowding Photo 2) */}
        {!embedded && (
          <div className="w-[218px] shrink-0 flex flex-col justify-between border border-[#34322f] bg-[#201f1d] p-2 gap-2">
            <div className="flex flex-col gap-2">
              <div className="border-b border-[#34322f] pb-1 font-display text-[11px] font-bold tracking-[0.06em] text-[#e8e4db]">
                GRUPOS (TAPE LINE OUT)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([0, 1, 2, 3] as const).map((g) => (
                  <div key={g} className="flex flex-col items-center border border-[#302e2a] bg-[#191816] py-1.5">
                    <AriaRotaryKnob
                      label={`GRP ${g + 1}`}
                      value={state.groupFaders[g]}
                      min={0}
                      max={1}
                      defaultValue={0.75}
                      size={38}
                      capColor="silver"
                      title={`TAPE LINE OUT ${g + 1}: ${Math.round(state.groupFaders[g] * 100)}%`}
                      onChange={(val) => {
                        const next = structuredClone(state);
                        next.groupFaders[g] = val;
                        onChangeState(next);
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#34322f] pt-2">
              <div className="font-display text-[11px] font-bold tracking-[0.06em] text-[#e8e4db]">
                AUX &amp; MONITOR
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col items-center border border-[#302e2a] bg-[#191816] py-1.5">
                  <AriaRotaryKnob
                    label="AUX 1 OUT"
                    value={state.aux1MasterLevel}
                    min={0}
                    max={1}
                    defaultValue={0.75}
                    size={36}
                    capColor="green"
                    onChange={(aux1MasterLevel) => onChangeState({ ...state, aux1MasterLevel })}
                  />
                </div>
                <div className="flex flex-col items-center border border-[#302e2a] bg-[#191816] py-1.5">
                  <AriaRotaryKnob
                    label="AUX 2 SND"
                    value={state.aux2SendMasterLevel}
                    min={0}
                    max={1}
                    defaultValue={0.75}
                    size={36}
                    capColor="blue"
                    onChange={(aux2SendMasterLevel) =>
                      onChangeState({ ...state, aux2SendMasterLevel })
                    }
                  />
                </div>
                <div className="flex flex-col items-center border border-[#302e2a] bg-[#191816] py-1.5">
                  <AriaRotaryKnob
                    label="MONITOR"
                    value={state.monitorLevel}
                    min={0}
                    max={1}
                    defaultValue={0.75}
                    size={36}
                    capColor="white"
                    onChange={(monitorLevel) => onChangeState({ ...state, monitorLevel })}
                  />
                </div>
                <div className="flex flex-col items-center border border-[#302e2a] bg-[#191816] py-1.5">
                  <AriaRotaryKnob
                    label="HP AUX 1"
                    value={state.phonesAux1Level}
                    min={0}
                    max={1}
                    defaultValue={0.75}
                    size={36}
                    capColor="red"
                    onChange={(phonesAux1Level) => onChangeState({ ...state, phonesAux1Level })}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-[#34322f] pt-1.5 font-mono text-[8.5px] text-[#9c978f]">
              TAPE CUE en CH 3–6 · AUX 2 mono post-fader asignable a grupos 1–4 / estéreo.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
