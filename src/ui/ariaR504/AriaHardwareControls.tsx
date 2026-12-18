import React, { useCallback, useRef } from 'react';

export type AriaKnobColor = 'silver' | 'red' | 'black' | 'green' | 'blue' | 'white';

const KNOB_PALETTE: Record<
  AriaKnobColor,
  { outer: string; cap: string; ring: string; indicator: string }
> = {
  silver: { outer: '#5b5a57', cap: '#c9c8c3', ring: '#8e8d88', indicator: '#1e1d1b' },
  red: { outer: '#1d1d1d', cap: '#9f2f2b', ring: '#3a3a3a', indicator: '#f3f2ef' },
  black: { outer: '#161616', cap: '#2b2b2b', ring: '#424242', indicator: '#f0eee9' },
  green: { outer: '#1a1a1a', cap: '#2f6a56', ring: '#3a3a3a', indicator: '#f3f2ef' },
  blue: { outer: '#1a1a1a', cap: '#295b8c', ring: '#3a3a3a', indicator: '#f3f2ef' },
  white: { outer: '#1e1e1e', cap: '#d9d8d3', ring: '#525252', indicator: '#1a1a1a' },
};

export interface AriaRotaryKnobProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  step?: number;
  size?: number;
  capColor: AriaKnobColor;
  disabled?: boolean;
  centerTick?: boolean;
  title?: string;
  onChange: (next: number) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function snap(v: number, step: number): number {
  if (!(step > 0)) return v;
  return Math.round(v / step) * step;
}

export const AriaRotaryKnob: React.FC<AriaRotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  step = 0.01,
  size = 30,
  capColor,
  disabled = false,
  centerTick = false,
  title,
  onChange,
}) => {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const norm = max > min ? clamp((value - min) / (max - min), 0, 1) : 0;
  const angleDeg = -135 + norm * 270;
  const pal = KNOB_PALETTE[capColor];

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { startY: e.clientY, startVal: value };
    },
    [disabled, value]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current || disabled) return;
      const dy = dragRef.current.startY - e.clientY;
      const span = max - min;
      const sensitivity = e.shiftKey ? 360 : 120;
      const next = clamp(snap(dragRef.current.startVal + (dy / sensitivity) * span, step), min, max);
      if (next !== value) onChange(next);
    },
    [disabled, max, min, onChange, step, value]
  );

  const handlePointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  const handleDoubleClick = useCallback(() => {
    if (disabled || defaultValue === undefined) return;
    onChange(clamp(defaultValue, min, max));
  }, [defaultValue, disabled, max, min, onChange]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = clamp(snap(value + dir * step * (e.shiftKey ? 1 : 4), step), min, max);
      onChange(next);
    },
    [disabled, max, min, onChange, step, value]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        onChange(clamp(snap(value + step, step), min, max));
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        onChange(clamp(snap(value - step, step), min, max));
      } else if (e.key === 'Home') {
        e.preventDefault();
        onChange(min);
      } else if (e.key === 'End') {
        e.preventDefault();
        onChange(max);
      }
    },
    [disabled, max, min, onChange, step, value]
  );

  return (
    <div className="flex flex-col items-center gap-[1px] shrink-0">
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label ?? title ?? 'Control rotativo'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Number(value.toFixed(3))}
        aria-disabled={disabled}
        title={title ?? (label ? `${label}: ${value.toFixed(2)}` : undefined)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className={`relative select-none touch-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#e8d29c] rounded-full ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-ns-resize'
        }`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 40 40" className="w-full h-full block">
          {/* Scale tick marks */}
          {[-135, -90, -45, 0, 45, 90, 135].map((deg) => {
            if (deg === 0 && !centerTick) {
              return (
                <line
                  key={deg}
                  x1="20"
                  y1="1"
                  x2="20"
                  y2="3.5"
                  stroke="#d9d6cf"
                  strokeWidth="0.9"
                  strokeOpacity="0.6"
                />
              );
            }
            const rad = ((deg - 90) * Math.PI) / 180;
            const r1 = deg === 0 && centerTick ? 16.5 : 17;
            const r2 = 19.5;
            return (
              <line
                key={deg}
                x1={20 + Math.cos(rad) * r1}
                y1={20 + Math.sin(rad) * r1}
                x2={20 + Math.cos(rad) * r2}
                y2={20 + Math.sin(rad) * r2}
                stroke="#e8e6e0"
                strokeWidth={deg === -135 || deg === 135 || (deg === 0 && centerTick) ? '1.3' : '0.8'}
                strokeOpacity="0.75"
              />
            );
          })}
          {/* Outer fluted skirt */}
          <circle cx="20" cy="20" r="14.5" fill={pal.outer} stroke="#141414" strokeWidth="1" />
          <circle cx="20" cy="20" r="11.5" fill={pal.cap} stroke={pal.ring} strokeWidth="0.9" />
          {/* Pointer line rotated to current angle */}
          <g transform={`rotate(${angleDeg} 20 20)`}>
            <line
              x1="20"
              y1="9"
              x2="20"
              y2="16.5"
              stroke={pal.indicator}
              strokeWidth="2.1"
              strokeLinecap="square"
            />
          </g>
        </svg>
      </div>
      {label && (
        <span className="font-sans text-[7.5px] font-semibold tracking-[0.04em] text-[#e6e3dc] leading-none whitespace-nowrap">
          {label}
        </span>
      )}
    </div>
  );
};

export interface AriaConcentricOutPanKnobProps {
  outValue: number; // 0..1
  panValue: number; // -1..1
  panLockedCenter: boolean;
  size?: number;
  onChangeOut: (v: number) => void;
  onChangePan: (v: number) => void;
}

/**
 * Dual concentric silver knob matching the real Aria Studiotrack IIII R504:
 * - Outer silver fluted ring: PAN (L .. C .. R) — centered & locked during SEND bounce
 * - Inner machined silver cap: OUT level (0..10)
 */
export const AriaConcentricOutPanKnob: React.FC<AriaConcentricOutPanKnobProps> = ({
  outValue,
  panValue,
  panLockedCenter,
  size = 54,
  onChangeOut,
  onChangePan,
}) => {
  const dragPanRef = useRef<{ startY: number; startVal: number } | null>(null);
  const dragOutRef = useRef<{ startY: number; startVal: number } | null>(null);

  const effectivePan = panLockedCenter ? 0 : panValue;
  const panAngle = effectivePan * 135;
  const outAngle = -135 + clamp(outValue, 0, 1) * 270;

  return (
    <div className="flex flex-col items-center gap-[1px] shrink-0">
      <div className="relative select-none touch-none" style={{ width: size, height: size }}>
        <svg viewBox="0 0 60 60" className="w-full h-full block">
          {/* L / R scale markings */}
          <text x="5" y="13" fill="#e6e3dc" fontSize="6.5" fontFamily="monospace" fontWeight="700">L</text>
          <text x="50" y="13" fill="#e6e3dc" fontSize="6.5" fontFamily="monospace" fontWeight="700">R</text>
          {[-135, -90, -45, 0, 45, 90, 135].map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={30 + Math.cos(rad) * 24.5}
                y1={31 + Math.sin(rad) * 24.5}
                x2={30 + Math.cos(rad) * 27.8}
                y2={31 + Math.sin(rad) * 27.8}
                stroke="#e6e3dc"
                strokeWidth={deg === 0 ? '1.3' : '0.8'}
                strokeOpacity="0.8"
              />
            );
          })}
          {/* Outer PAN ring */}
          <circle cx="30" cy="31" r="22" fill="#9a9892" stroke="#24221f" strokeWidth="1.2" />
          <circle cx="30" cy="31" r="18.5" fill="#c7c5bf" stroke="#5c5a55" strokeWidth="1" />
          <g transform={`rotate(${panAngle} 30 31)`}>
            <line
              x1="30"
              y1="10"
              x2="30"
              y2="16.5"
              stroke={panLockedCenter ? '#8c4b3b' : '#1b1a18'}
              strokeWidth="2.4"
              strokeLinecap="square"
            />
          </g>
          {/* Inner OUT knob */}
          <circle cx="30" cy="31" r="13.5" fill="#5e5d58" stroke="#23211e" strokeWidth="1" />
          <circle cx="30" cy="31" r="11" fill="#d9d8d2" stroke="#75736e" strokeWidth="0.8" />
          <g transform={`rotate(${outAngle} 30 31)`}>
            <line
              x1="30"
              y1="21"
              x2="30"
              y2="27"
              stroke="#191816"
              strokeWidth="2.2"
              strokeLinecap="square"
            />
          </g>
        </svg>

        {/* Interactive outer PAN ring overlay */}
        <div
          role="slider"
          tabIndex={panLockedCenter ? -1 : 0}
          aria-label="PAN externo"
          aria-valuemin={-1}
          aria-valuemax={1}
          aria-valuenow={Number(effectivePan.toFixed(2))}
          aria-disabled={panLockedCenter}
          title={panLockedCenter ? 'PAN centrado (modo SEND bounce mono)' : `PAN: ${effectivePan.toFixed(2)} (doble clic para centrar)`}
          onPointerDown={(e) => {
            if (panLockedCenter) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            dragPanRef.current = { startY: e.clientY, startVal: panValue };
          }}
          onPointerMove={(e) => {
            if (!dragPanRef.current || panLockedCenter) return;
            const dy = dragPanRef.current.startY - e.clientY;
            const next = clamp(snap(dragPanRef.current.startVal + (dy / 110) * 2, 0.05), -1, 1);
            onChangePan(next);
          }}
          onPointerUp={() => {
            dragPanRef.current = null;
          }}
          onDoubleClick={() => {
            if (!panLockedCenter) onChangePan(0);
          }}
          className={`absolute inset-0 rounded-full ${panLockedCenter ? 'cursor-not-allowed' : 'cursor-ns-resize'}`}
        />

        {/* Interactive inner OUT cap overlay */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="OUT nivel"
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={Number(outValue.toFixed(2))}
          title={`OUT: ${Math.round(outValue * 100)}% (doble clic para 75%)`}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            dragOutRef.current = { startY: e.clientY, startVal: outValue };
          }}
          onPointerMove={(e) => {
            if (!dragOutRef.current) return;
            e.stopPropagation();
            const dy = dragOutRef.current.startY - e.clientY;
            const next = clamp(snap(dragOutRef.current.startVal + dy / 110, 0.01), 0, 1);
            onChangeOut(next);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            dragOutRef.current = null;
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onChangeOut(0.75);
          }}
          className="absolute inset-[25%] rounded-full cursor-ns-resize"
        />
      </div>
      <div className="flex items-center gap-1 font-mono text-[7px] text-[#e6e3dc] leading-none tabular-nums">
        <span>{Math.round(outValue * 100)}</span>
        <span className="text-[#a5a097]">·</span>
        <span>{panLockedCenter ? 'C' : effectivePan === 0 ? 'C' : effectivePan < 0 ? `L${Math.round(-effectivePan * 10)}` : `R${Math.round(effectivePan * 10)}`}</span>
      </div>
    </div>
  );
};

export interface AriaVuMeterProps {
  level: number; // normalized where 1.0 == 0 VU
  trackNumber: number;
}

const VU_MARKS = [
  { deg: -44, txt: '-20', red: false },
  { deg: -28, txt: '-10', red: false },
  { deg: -15, txt: '-7', red: false },
  { deg: -4, txt: '-5', red: false },
  { deg: 7, txt: '-3', red: false },
  { deg: 20, txt: '0', red: true },
  { deg: 38, txt: '+3', red: true },
];

/**
 * Warm amber-tan backlit analog VU meter faithful to the 1984 Aria Studiotrack IIII R504.
 * Flat matte styling — zero glow, zero blur, crisp mechanical needle.
 */
export const AriaVuMeter: React.FC<AriaVuMeterProps> = ({ level, trackNumber }) => {
  const safe = Number.isFinite(level) ? Math.max(0, level) : 0;
  const db = safe > 0.001 ? 20 * Math.log10(safe) : -40;
  const needleDeg = clamp(-46 + ((db + 22) / 26) * 84, -46, 44);

  return (
    <div
      className="w-full border border-[#1f1e1c] bg-[#1a1816] p-[3px]"
      aria-label={`VU Track ${trackNumber}`}
    >
      <svg viewBox="0 0 120 74" className="w-full h-auto block bg-[#d79a4c]">
        {/* Subtle bottom bezel shadow flat tone */}
        <rect x="0" y="0" width="120" height="74" fill="#d89d50" />
        <rect x="0" y="0" width="120" height="10" fill="#b97f36" />
        {/* Scale arc black (-20..0) and red (0..+3) */}
        <path
          d="M 19 49 A 52 52 0 0 1 78 24"
          fill="none"
          stroke="#1d1812"
          strokeWidth="1.8"
        />
        <path
          d="M 78 24 A 52 52 0 0 1 102 44"
          fill="none"
          stroke="#a8231b"
          strokeWidth="3.2"
        />
        {VU_MARKS.map((m) => {
          const rad = ((m.deg - 90) * Math.PI) / 180;
          const x1 = 60 + Math.cos(rad) * 44;
          const y1 = 70 + Math.sin(rad) * 44;
          const x2 = 60 + Math.cos(rad) * 51;
          const y2 = 70 + Math.sin(rad) * 51;
          const tx = 60 + Math.cos(rad) * 35;
          const ty = 70 + Math.sin(rad) * 35;
          return (
            <g key={m.txt}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={m.red ? '#a8231b' : '#1c1813'}
                strokeWidth="1.4"
              />
              <text
                x={tx}
                y={ty}
                fill={m.red ? '#9c1e17' : '#1c1813'}
                fontSize="8"
                fontFamily="monospace"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {m.txt}
              </text>
            </g>
          );
        })}
        <text
          x="60"
          y="55"
          fill="#1b1712"
          fontSize="16"
          fontFamily="sans-serif"
          fontWeight="700"
          textAnchor="middle"
          letterSpacing="1"
        >
          VU
        </text>
        {/* Needle */}
        <g transform={`rotate(${needleDeg} 60 72)`}>
          <line x1="60" y1="72" x2="60" y2="16" stroke="#181410" strokeWidth="1.8" />
        </g>
        <rect x="48" y="65" width="24" height="9" fill="#201d19" />
      </svg>
    </div>
  );
};

export interface MtrLadderFaderProps {
  label: string;
  value: number; // 0..1
  dualCap?: boolean;
  heightPx?: number;
  onChange: (next: number) => void;
}

/**
 * Vertical 105mm-style fader with crisp white horizontal ladder ticks and black cap
 * matching the 1984 MTR 6-4-2 mixer faceplate.
 */
export const MtrLadderFader: React.FC<MtrLadderFaderProps> = ({
  label,
  value,
  dualCap = false,
  heightPx = 104,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientY = useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pad = 8;
      const usable = Math.max(1, rect.height - pad * 2);
      const frac = 1 - clamp((clientY - (rect.top + pad)) / usable, 0, 1);
      onChange(Math.round(frac * 100) / 100);
    },
    [onChange]
  );

  const pct = clamp(value, 0, 1) * 100;
  const ticks = Array.from({ length: 15 }, (_, i) => i);

  return (
    <div className="flex flex-col items-center gap-[2px] w-full shrink-0">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={Number(value.toFixed(2))}
        title={`${label}: ${Math.round(value * 100)} (doble clic 75)`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          updateFromClientY(e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onDoubleClick={() => onChange(0.75)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(clamp(Math.round((value + 0.02) * 100) / 100, 0, 1));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(clamp(Math.round((value - 0.02) * 100) / 100, 0, 1));
          }
        }}
        className="relative flex items-center justify-center cursor-ns-resize select-none touch-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#e8d29c]"
        style={{ height: heightPx, width: dualCap ? 44 : 34 }}
      >
        {/* Crisp white horizontal ladder bars */}
        <div className="pointer-events-none absolute inset-y-[6px] left-[2px] right-[2px] flex flex-col justify-between">
          {ticks.map((t) => {
            const major = t === 0 || t === 3 || t === 7 || t === 11 || t === 14;
            return (
              <div key={t} className="flex items-center justify-between w-full">
                <span className={`h-[1.5px] bg-[#eceae3] ${major ? 'w-[9px]' : 'w-[6px]'}`} />
                <span className={`h-[1.5px] bg-[#eceae3] ${major ? 'w-[9px]' : 'w-[6px]'}`} />
              </div>
            );
          })}
        </div>
        {/* Center dark slot */}
        <div
          className={`pointer-events-none absolute inset-y-[6px] bg-[#0d0d0d] border-x border-[#3a3a3a] ${
            dualCap ? 'w-[14px]' : 'w-[4px]'
          }`}
        />
        {/* Fader cap */}
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2"
          style={{ bottom: `calc(${pct}% * 0.84 + 2px)` }}
        >
          {dualCap ? (
            <div className="flex gap-[2px]">
              <div className="w-[15px] h-[16px] bg-[#141414] border border-[#525252] flex items-center">
                <span className="w-full h-[1.5px] bg-[#f4f2ec]" />
              </div>
              <div className="w-[15px] h-[16px] bg-[#141414] border border-[#525252] flex items-center">
                <span className="w-full h-[1.5px] bg-[#f4f2ec]" />
              </div>
            </div>
          ) : (
            <div className="w-[18px] h-[16px] bg-[#141414] border border-[#575757] flex items-center">
              <span className="w-full h-[1.5px] bg-[#f4f2ec]" />
            </div>
          )}
        </div>
      </div>
      <span className="font-mono text-[7px] text-[#c8c5bd] leading-none tabular-nums">
        {Math.round(value * 100)}
      </span>
    </div>
  );
};

export const PanelJack: React.FC<{
  label?: string;
  active?: boolean;
  onClick?: () => void;
  title?: string;
}> = ({ label, active = false, onClick, title }) => {
  const inner = (
    <div
      className={`w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center ${
        active ? 'border-[#d89d50] bg-[#11100f]' : 'border-[#7c7972] bg-[#121110]'
      }`}
    >
      <div className="w-[8px] h-[8px] rounded-full bg-[#050505] border border-[#3a3834]" />
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-[2px]">
      {label && (
        <span className="font-sans text-[7px] font-semibold tracking-[0.05em] text-[#e6e3dc] leading-none whitespace-nowrap">
          {label}
        </span>
      )}
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          title={title}
          className="cursor-pointer rounded-full focus:outline-none focus-visible:ring-1 focus-visible:ring-[#e8d29c]"
        >
          {inner}
        </button>
      ) : (
        inner
      )}
    </div>
  );
};
