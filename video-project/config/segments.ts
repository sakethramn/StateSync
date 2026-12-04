import rawConfig from './segments.json';

export interface SubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface ZoomEffect {
  startSec: number;
  endSec: number;
  scale: number;
  originX: number;
  originY: number;
}

export interface HighlightBox {
  startSec: number;
  endSec: number;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export interface SegmentConfig {
  id: string;
  index: number;
  compositionId: string;
  outputFile: string;
  title: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  caption: string;
  narration: string;
  voiceoverFile: string;
  subtitleFile: string;
  footageFile: string | null;
  subtitles: SubtitleCue[];
  zoomEffects: ZoomEffect[];
  highlights: HighlightBox[];
}

export interface VideoProjectConfig {
  fps: number;
  width: number;
  height: number;
  totalDurationSec: number;
  bgMusicVolume: number;
  segments: SegmentConfig[];
}

export const videoConfig: VideoProjectConfig = rawConfig as VideoProjectConfig;

export function getSegmentById(id: string): SegmentConfig {
  const seg = videoConfig.segments.find((s) => s.id === id);
  if (!seg) {
    throw new Error(`Unknown segment id: ${id}`);
  }
  return seg;
}
