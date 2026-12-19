/// <reference types="vite/client" />

declare module '*.css';

declare global {
  interface Window {
    jianyingDesktop?: {
      pickMedia?: () => Promise<string[]>
      readMediaFiles?: (paths: string[]) => Promise<Array<{ name: string; type: string; size: number; data: string }>>
      onMenuAction?: (callback: (action: string) => void) => () => void
    }
  }
}

export {}
