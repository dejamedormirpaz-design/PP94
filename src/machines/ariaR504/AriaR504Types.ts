import type { UniversalProcessorType } from '../../dsp/effects/UniversalProcessorCatalog';
import type { TransportSnapshot } from '../../session/Session';

export type AriaR504ChannelMode = 'rec' | 'play' | 'send';
export type AriaR504InputSource = 'mic' | 'line';
export type AriaR504MonitorSelect = 1 | 2 | 3 | 4 | 'mix';
export type AriaR504TrackIndex = 0 | 1 | 2 | 3;

export interface AriaR504LoopState {
  /** U-joint normalmente cerrado: true = puente conectado (bypass directo). */
  uJointBridged: boolean;
  processorType: UniversalProcessorType;
  params: Record<string, number>;
}

export interface AriaR504ChannelState {
  channelNumber: 1 | 2 | 3 | 4;
  mode: AriaR504ChannelMode;
  inputSource: AriaR504InputSource;
  /** Nivel de entrada hacia grabación (0..1). */
  inputLevel: number;
  /** Aro interior concéntrico OUT-PAN: nivel de salida / mezcla / bounce (0..1). */
  outputLevel: number;
  /** Aro exterior concéntrico OUT-PAN: posición estéreo (-1..+1). Centrado durante bounce mono. */
  pan: number;
  /** Loop individual EFFECT SEND/RETURN (puente U-Joint normalmente cerrado). */
  loop: AriaR504LoopState;
}

export interface AriaR504SystemSessionExtension {
  readonly schemaVersion: 1;
  powerOn: boolean;
  pitchFraction: number; // -0.10 .. +0.10
  monitorSelect: AriaR504MonitorSelect;
  monitorLevel: number; // Salida auriculares / MONITOR OUT estéreo (0..1)
  outputLevel: number; // Salida MIXDOWN OUT estéreo (0..1)
  memoryStopEnabled: boolean; // Detiene REW en 000
  counterZeroMeters: number;
  footswitchClosed: boolean; // Contacto momentáneo normalmente abierto
  activeCassetteProfileId: string; // ID de CompactCassetteLibrary compatible con R504
  channels: [
    AriaR504ChannelState,
    AriaR504ChannelState,
    AriaR504ChannelState,
    AriaR504ChannelState,
  ];
}

export interface AriaR504TelemetryData {
  active: boolean;
  vuMeters: [number, number, number, number];
  peakMeters: [number, number, number, number];
  clipLeds: [boolean, boolean, boolean, boolean];
  counterDigits: number; // 0..999
  memoryStopTriggered: boolean;
  isRecording: boolean;
  isPlaying: boolean;
  transport: TransportSnapshot;
}
