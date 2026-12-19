import type React from 'react'

export type PreviewFit = 'fit' | 'fill' | 'one-to-one';

export interface PreviewMedia {
  id?: string;
  src: string;
  type?: 'video' | 'image';
  name?: string;
  width?: number;
  height?: number;
  duration?: number;
}

export interface PreviewCanvasProps {
  media?: PreviewMedia | null;
  currentTime?: number;
  onTimeChange?: (time: number) => void;
  onDurationChange?: (duration: number) => void;
  className?: string;
  autoPlay?: boolean;
  isPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  muted?: boolean;
  onMutedChange?: (muted: boolean) => void;
  volume?: number;
  playbackRate?: number;
  visible?: boolean;
  effectStyle?: React.CSSProperties;
}
