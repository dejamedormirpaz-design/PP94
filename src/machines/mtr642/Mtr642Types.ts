export type Mtr642ChannelNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type Mtr642InputSource = 'mic' | 'line' | 'tape-return';
export type Mtr642Aux1Mode = 'pre' | 'post';

/**
 * Canal individual de la mezcladora MTR 6-4-2 (1984).
 * - Canales 1 y 2: fuentes externas (MIC / LINE -30 dB), AUX 1 con selector PRE/POST.
 * - Canales 3–6: MIC / retorno de cinta off-tape, salida TAPE LINE OUT hacia grabador,
 *   función TAPE CUE y MONITOR PAN independientes.
 * - Inserts por canal: estrictamente PENDING (sin DSP ni conectores activos).
 */
export interface Mtr642ChannelState {
  channelNumber: Mtr642ChannelNumber;
  inputSource: Mtr642InputSource;
  /** Control MIC/LINE GAIN (0..42 dB aproximado). */
  gainDb: number;
  /** EQ fijo 3 bandas: LOW 80 Hz, MID 2 kHz, HIGH 12 kHz (±18 dB). */
  eqLowDb: number;
  eqMidDb: number;
  eqHighDb: number;
  /** Envío AUX 1 mono foldback/cue (0..1). */
  aux1Send: number;
  /** Selector PRE/POST para AUX 1 (canales 1 y 2). */
  aux1PrePost: Mtr642Aux1Mode;
  /** Función TAPE CUE y MONITOR PAN (canales 3–6). */
  tapeCueEnabled: boolean;
  tapeCueLevel: number;
  monitorPan: number; // -1..+1
  /** Envío AUX 2 post-fader mono (0..1). */
  aux2Send: number;
  /** Panorama del canal (-1..+1). */
  pan: number;
  /** Asignaciones explícitas a grupos y bus estéreo. */
  assignGroup12: boolean;
  assignGroup34: boolean;
  assignStereoMix: boolean;
  /** Fader de 105 mm (0..1). */
  fader: number;
  /**
   * Reservado arquitectónicamente para investigación futura.
   * Permanece estrictamente deshabilitado/PENDING hasta evidencia primaria verificable.
   */
  readonly insertStatus: 'PENDING';
}

export interface Mtr642Aux2ReturnState {
  level: number; // 0..1
  pan: number; // -1..+1
  assignGroup12: boolean;
  assignGroup34: boolean;
  assignStereoMix: boolean;
}

export interface Mtr642SessionState {
  readonly schemaVersion: 1;
  readonly mixerId: 'mtr-642';
  powerOn: boolean;
  channels: [
    Mtr642ChannelState,
    Mtr642ChannelState,
    Mtr642ChannelState,
    Mtr642ChannelState,
    Mtr642ChannelState,
    Mtr642ChannelState,
  ];
  aux1MasterLevel: number;
  aux2SendMasterLevel: number;
  aux2Return: Mtr642Aux2ReturnState;
  groupFaders: [number, number, number, number]; // 4 buses de grupo
  stereoMasterFader: number; // Bus principal estéreo L/R
  monitorLevel: number;
  phonesLevel: number; // PHONES estéreo
  phonesAux1Level: number; // PHONES AUX 1 mono
  /** MIX/PLAYBACK: true escucha 2 TRACK IN sin reconectar cables. */
  monitorPlayback2Track: boolean;
}

export interface Mtr642TelemetryData {
  /** LED rojo PPI de pico post-EQ por canal (sin VU meters inexistentes). */
  ppiPeakLeds: [boolean, boolean, boolean, boolean, boolean, boolean];
  channelPostEqPeaks: [number, number, number, number, number, number];
  groupLevels: [number, number, number, number];
  stereoOutPeakL: number;
  stereoOutPeakR: number;
}
