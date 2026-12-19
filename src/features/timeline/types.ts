export type TrackKind = 'video' | 'audio' | 'text' | 'sticker' | 'effect';

export interface TimelineClip {
  id: string;
  name: string;
  start: number;
  duration: number;
  color?: string;
  thumbnail?: string;
  locked?: boolean;
  muted?: boolean;
}

export interface TimelineTrack {
  id: string;
  name: string;
  kind: TrackKind;
  clips: TimelineClip[];
  visible?: boolean;
  muted?: boolean;
  locked?: boolean;
}

export interface TimelineProps {
  tracks: TimelineTrack[];
  duration: number;
  currentTime: number;
  zoom?: number;
  selectedClipId?: string | null;
  className?: string;
  onCurrentTimeChange?: (time: number) => void;
  onClipSelect?: (clip: TimelineClip, track: TimelineTrack) => void;
  onClipChange?: (clip: TimelineClip, track: TimelineTrack) => void;
  onTrackToggle?: (track: TimelineTrack, property: 'visible' | 'muted' | 'locked') => void;
}
