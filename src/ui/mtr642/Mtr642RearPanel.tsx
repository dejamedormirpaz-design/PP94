import React, { useState } from 'react';
import { PanelJack } from '../ariaR504/AriaHardwareControls';

export interface RearJackSlot {
  readonly id: string;
  readonly label: string;
  readonly sub?: string;
  readonly status: 'ACTIVE' | 'PENDING' | 'MAINS';
  readonly activeHighlight?: boolean;
  readonly detail: string;
}

/**
 * Rear-panel jack matrix faithfully laid out like the real 1984 MTR 6-4-2 photograph:
 * - Viewed from the back: left 2 columns align with the Master/Aux bay; right 6 columns align behind CH 6..1.
 * - Fixed AC mains power cord exits at bottom-left.
 * - All 6 channel INSERTS remain strictly PENDING (sealed blank slots, never active in DSP or UI).
 */
const REAR_COLUMNS: ReadonlyArray<{
  header: string;
  sub: string;
  slots: readonly [RearJackSlot, RearJackSlot, RearJackSlot, RearJackSlot];
}> = [
  {
    header: 'MSTR',
    sub: 'L / MON',
    slots: [
      { id: 'st-l', label: 'ST OUT L', status: 'ACTIVE', detail: 'Salida principal estéreo L (STEREO OUTPUT).' },
      { id: 'mon-l', label: 'MON L', status: 'ACTIVE', detail: 'Salida de monitorización estéreo L (MIX o 2-TRACK PLAYBACK).' },
      { id: 'aux1-out', label: 'AUX 1', sub: 'OUT', status: 'ACTIVE', detail: 'Salida mono AUX 1 (foldback / cue).' },
      { id: 'mains', label: 'MAINS', sub: 'AC', status: 'MAINS', detail: 'Cable de alimentación AC fijo (lado izquierdo inferior según hardware original).' },
    ],
  },
  {
    header: 'MSTR',
    sub: 'R / PH',
    slots: [
      { id: 'st-r', label: 'ST OUT R', status: 'ACTIVE', detail: 'Salida principal estéreo R (STEREO OUTPUT).' },
      { id: 'mon-r', label: 'MON R', status: 'ACTIVE', detail: 'Salida de monitorización estéreo R (MIX o 2-TRACK PLAYBACK).' },
      { id: 'aux2-snd', label: 'AUX 2', sub: 'SEND', status: 'ACTIVE', detail: 'Envío mono post-fader AUX 2 hacia efecto externo compartido.' },
      { id: 'phones-st', label: 'PHONES', sub: 'ST/A1', status: 'ACTIVE', detail: 'Salidas frontales/traseras PHONES estéreo y PHONES AUX 1 mono.' },
    ],
  },
  {
    header: 'CH 6',
    sub: 'TRK 4',
    slots: [
      { id: 'mic-6', label: 'MIC', sub: '50k', status: 'ACTIVE', detail: 'Entrada micrófono CH 6 (50 kΩ).' },
      { id: 'ret-4', label: 'TAPE RET 4', status: 'ACTIVE', activeHighlight: true, detail: '← ARIA R504 LINE OUT 4 (retorno off-tape individual pista 4).' },
      { id: 'grp-4', label: 'TAPE OUT 4', status: 'ACTIVE', activeHighlight: true, detail: '→ ARIA R504 LINE IN 4 (bus de grupo 4 hacia pista 4).' },
      { id: '2trk-r', label: '2-TRK R', status: 'ACTIVE', detail: 'Entrada estéreo 2 TRACK IN canal R (switch MIX/PLAYBACK).' },
    ],
  },
  {
    header: 'CH 5',
    sub: 'TRK 3',
    slots: [
      { id: 'mic-5', label: 'MIC', sub: '50k', status: 'ACTIVE', detail: 'Entrada micrófono CH 5 (50 kΩ).' },
      { id: 'ret-3', label: 'TAPE RET 3', status: 'ACTIVE', activeHighlight: true, detail: '← ARIA R504 LINE OUT 3 (retorno off-tape individual pista 3).' },
      { id: 'grp-3', label: 'TAPE OUT 3', status: 'ACTIVE', activeHighlight: true, detail: '→ ARIA R504 LINE IN 3 (bus de grupo 3 hacia pista 3).' },
      { id: '2trk-l', label: '2-TRK L', status: 'ACTIVE', detail: 'Entrada estéreo 2 TRACK IN canal L (switch MIX/PLAYBACK).' },
    ],
  },
  {
    header: 'CH 4',
    sub: 'TRK 2',
    slots: [
      { id: 'mic-4', label: 'MIC', sub: '50k', status: 'ACTIVE', detail: 'Entrada micrófono CH 4 (50 kΩ).' },
      { id: 'ret-2', label: 'TAPE RET 2', status: 'ACTIVE', activeHighlight: true, detail: '← ARIA R504 LINE OUT 2 (retorno off-tape individual pista 2).' },
      { id: 'grp-2', label: 'TAPE OUT 2', status: 'ACTIVE', activeHighlight: true, detail: '→ ARIA R504 LINE IN 2 (bus de grupo 2 hacia pista 2).' },
      { id: 'aux2-ret', label: 'AUX 2', sub: 'RET', status: 'ACTIVE', detail: 'Retorno mono AUX 2 asignable a grupos 1-2, 3-4 y/o bus estéreo.' },
    ],
  },
  {
    header: 'CH 3',
    sub: 'TRK 1',
    slots: [
      { id: 'mic-3', label: 'MIC', sub: '50k', status: 'ACTIVE', detail: 'Entrada micrófono CH 3 (50 kΩ).' },
      { id: 'ret-1', label: 'TAPE RET 1', status: 'ACTIVE', activeHighlight: true, detail: '← ARIA R504 LINE OUT 1 (retorno off-tape individual pista 1).' },
      { id: 'grp-1', label: 'TAPE OUT 1', status: 'ACTIVE', activeHighlight: true, detail: '→ ARIA R504 LINE IN 1 (bus de grupo 1 hacia pista 1).' },
      { id: 'pend-3', label: 'PENDING', status: 'PENDING', detail: 'Posición de inserción/conector no confirmada por fuentes primarias (deshabilitada).' },
    ],
  },
  {
    header: 'CH 2',
    sub: 'EXT',
    slots: [
      { id: 'mic-2', label: 'MIC', sub: '50k', status: 'ACTIVE', detail: 'Entrada micrófono externa CH 2 (50 kΩ).' },
      { id: 'line-2', label: 'LINE', sub: '-30dB', status: 'ACTIVE', detail: 'Entrada de línea externa CH 2 con pad nominal de -30 dB.' },
      { id: 'pend-2a', label: 'PENDING', status: 'PENDING', detail: 'Inserción por canal estrictamente PENDING (oculta y fuera del DSP).' },
      { id: 'pend-2b', label: 'PENDING', status: 'PENDING', detail: 'Sin conector activo adicional documentado en CH 2.' },
    ],
  },
  {
    header: 'CH 1',
    sub: 'EXT',
    slots: [
      { id: 'mic-1', label: 'MIC', sub: '50k', status: 'ACTIVE', detail: 'Entrada micrófono externa CH 1 (50 kΩ).' },
      { id: 'line-1', label: 'LINE', sub: '-30dB', status: 'ACTIVE', detail: 'Entrada de línea externa CH 1 con pad nominal de -30 dB.' },
      { id: 'pend-1a', label: 'PENDING', status: 'PENDING', detail: 'Inserción por canal estrictamente PENDING (oculta y fuera del DSP).' },
      { id: 'pend-1b', label: 'PENDING', status: 'PENDING', detail: 'Sin conector activo adicional documentado en CH 1.' },
    ],
  },
];

export interface Mtr642RearPanelProps {
  compact?: boolean;
  onClose?: () => void;
  titleSuffix?: string;
}

export const Mtr642RearPanel: React.FC<Mtr642RearPanelProps> = ({
  compact = false,
  onClose,
  titleSuffix,
}) => {
  const [selected, setSelected] = useState<RearJackSlot>(REAR_COLUMNS[5].slots[2]); // TAPE OUT 1

  return (
    <div
      className={`flex flex-col w-full bg-[#171615] text-[#e8e5de] select-none overflow-hidden ${
        compact ? 'gap-1' : 'h-full p-3 justify-center gap-2.5'
      }`}
      data-testid="mtr-642-rear-panel"
    >
      {/* Header strip */}
      <div
        className={`flex items-center justify-between border border-[#34322f] bg-[#201f1d] ${
          compact ? 'px-2 py-0.5' : 'mx-auto w-full max-w-[1160px] px-3 py-1.5'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className={`font-display font-bold tracking-[0.06em] whitespace-nowrap ${compact ? 'text-[10px]' : 'text-xs'}`}>
            MTR 6-4-2 · PANEL TRASERO{titleSuffix ? ` (${titleSuffix})` : ''}
          </span>
          <span className={`font-mono text-[#a39e95] whitespace-nowrap truncate ${compact ? 'text-[8.5px]' : 'text-[10px]'}`}>
            · 6× MIC 50 kΩ · TAPE OUT/RET 1–4 ↔ R504 · 2-TRK IN · 6 INSERTS: PENDING
          </span>
        </div>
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

      {/* Authentic wooden-cheek rear chassis matching Photo 3 */}
      <div
        className={`flex items-stretch border-2 border-[#22180f] bg-[#232220] ${
          compact ? 'w-full' : 'mx-auto w-full max-w-[1160px]'
        }`}
      >
        {/* Left Oak/Walnut Wooden Cheek */}
        <div
          className={`${compact ? 'w-[14px]' : 'w-[28px]'} shrink-0 bg-[#875831] border-r-2 border-[#4f321a]`}
          aria-hidden="true"
        >
          <div className="w-full h-full flex justify-around opacity-25">
            <span className="w-[1px] h-full bg-[#3f2511]" />
            <span className="w-[1px] h-full bg-[#c48d57]" />
          </div>
        </div>

        {/* Matte Dark Steel Rear Plate */}
        <div className={`flex-1 min-w-0 bg-[#2b2a28] flex flex-col ${compact ? 'p-1.5 gap-1' : 'p-4 gap-3'}`}>
          <div className="grid grid-cols-8 gap-1">
            {REAR_COLUMNS.map((col, ci) => (
              <div
                key={ci}
                className={`flex flex-col items-center border-r last:border-r-0 border-[#42403c] ${
                  compact ? 'px-0.5 gap-1' : 'px-2 gap-3'
                }`}
              >
                {/* Column header matching silkscreen along rear chassis */}
                <div className="flex flex-col items-center leading-none border-b border-[#45433f] w-full pb-0.5">
                  <span className={`font-display font-bold text-[#ebe8e0] ${compact ? 'text-[7.5px]' : 'text-[10px]'}`}>
                    {col.header}
                  </span>
                  <span className={`font-mono text-[#a39e95] ${compact ? 'text-[6px]' : 'text-[8px]'}`}>
                    {col.sub}
                  </span>
                </div>

                {/* 4 vertical rows of recessed 1/4" sockets (or MAINS cord / PENDING sealed cap) */}
                {col.slots.map((slot) => {
                  const isSel = selected.id === slot.id;
                  if (slot.status === 'MAINS') {
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSelected(slot)}
                        className={`flex flex-col items-center gap-0.5 cursor-pointer px-1 ${
                          isSel ? 'outline outline-1 outline-[#d89d50]' : ''
                        }`}
                        title={slot.detail}
                      >
                        <div className={`rounded-full bg-[#11100f] border-2 border-[#595651] flex items-center justify-center relative ${compact ? 'w-[16px] h-[16px]' : 'w-[24px] h-[24px]'}`}>
                          <span className="w-[5px] h-[5px] rounded-full bg-[#030303]" />
                          <span className="absolute -bottom-[6px] w-[3px] h-[8px] bg-[#0a0a0a]" />
                        </div>
                        <span className={`font-mono text-[#dcd8cf] leading-none pt-0.5 ${compact ? 'text-[5.5px]' : 'text-[7.5px]'}`}>
                          MAINS
                        </span>
                      </button>
                    );
                  }

                  if (slot.status === 'PENDING') {
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSelected(slot)}
                        className={`flex flex-col items-center gap-0.5 cursor-pointer px-1 opacity-55 ${
                          isSel ? 'outline outline-1 outline-[#d89d50]' : ''
                        }`}
                        title={slot.detail}
                      >
                        <div
                          className={`rounded-full border border-dashed border-[#6b6760] bg-[#1e1d1b] flex items-center justify-center ${
                            compact ? 'w-[16px] h-[16px]' : 'w-[22px] h-[22px]'
                          }`}
                        >
                          <span className="font-mono text-[6px] text-[#8c877f]">—</span>
                        </div>
                        <span className={`font-mono text-[#8c877f] leading-none ${compact ? 'text-[5.5px]' : 'text-[7px]'}`}>
                          PENDING
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={slot.id}
                      className={`flex flex-col items-center gap-0.5 px-1 ${
                        isSel ? 'outline outline-1 outline-[#d89d50]' : ''
                      }`}
                    >
                      <div className={compact ? 'scale-[0.88] origin-center' : 'scale-[1.15] origin-center'}>
                        <PanelJack
                          active={Boolean(slot.activeHighlight) || isSel}
                          title={slot.detail}
                          onClick={() => setSelected(slot)}
                        />
                      </div>
                      <span
                        className={`font-mono leading-none whitespace-nowrap ${
                          slot.activeHighlight ? 'text-[#e8ba74]' : 'text-[#dedad1]'
                        } ${compact ? 'text-[5.5px]' : 'text-[7.5px]'}`}
                      >
                        {slot.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Selected Jack Info Strip */}
          <div
            className={`flex items-center justify-between border-t border-[#42403c] font-mono ${
              compact ? 'pt-1 text-[8px]' : 'pt-2 text-[10px]'
            }`}
          >
            <span className="text-[#ebe7df] truncate">
              <strong className={selected.status === 'PENDING' ? 'text-[#d89d50]' : 'text-[#9bd3aa]'}>
                [{selected.label}]
              </strong>{' '}
              {selected.detail}
            </span>
            <span className="text-[#a39e95] whitespace-nowrap shrink-0 pl-2">
              {compact ? 'Clic en jack para ver ruta' : 'Vista trasera fiel a hardware 1984 · 6 INSERTS: PENDING (sin ruteo DSP)'}
            </span>
          </div>
        </div>

        {/* Right Oak/Walnut Wooden Cheek */}
        <div
          className={`${compact ? 'w-[14px]' : 'w-[28px]'} shrink-0 bg-[#875831] border-l-2 border-[#4f321a]`}
          aria-hidden="true"
        >
          <div className="w-full h-full flex justify-around opacity-25">
            <span className="w-[1px] h-full bg-[#3f2511]" />
            <span className="w-[1px] h-full bg-[#c48d57]" />
          </div>
        </div>
      </div>

      {/* Standalone extra legend */}
      {!compact && (
        <div className="mx-auto w-full max-w-[1160px] flex items-center justify-between border border-[#34322f] bg-[#201f1d] px-3 py-1.5 font-mono text-[9.5px] text-[#b4afa6]">
          <span>
            • Salidas de grupo <strong className="text-[#e8ba74]">TAPE OUT 1–4</strong> → ARIA R504 LINE IN 1–4
          </span>
          <span>
            • Retornos <strong className="text-[#e8ba74]">TAPE RET 1–4</strong> ← ARIA R504 LINE OUT 1–4 (CH 3–6)
          </span>
          <span className="text-[#d89d50]">
            • 6 INSERTS: PENDING (sellados, inactivos)
          </span>
        </div>
      )}
    </div>
  );
};
