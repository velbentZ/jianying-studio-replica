export type MediaKind = 'video' | 'audio' | 'image' | 'other';

export interface MediaItem {
  id: string;
  file: File;
  name: string;
  kind: MediaKind;
  size: number;
  mimeType: string;
  url: string;
  thumbnailUrl?: string;
  duration?: number;
  width?: number;
  height?: number;
  createdAt: number;
}

export interface MediaLibraryProps {
  items?: MediaItem[];
  onItemsChange?: (items: MediaItem[]) => void;
  onSelect?: (item: MediaItem) => void;
  className?: string;
  compact?: boolean;
}
