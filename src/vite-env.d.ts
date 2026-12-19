/// <reference types="vite/client" />

declare module '*.css';

declare global {
  interface Window {
    jianyingDesktop?: {
      pickMedia?: () => Promise<string[]>
      readMediaFiles?: (paths: string[]) => Promise<Array<{ name: string; type: string; size: number; data: string }>>
      windowControl?: (action: 'close' | 'minimize' | 'maximize') => void
      onMenuAction?: (callback: (action: string, payload?: { path?: string; data?: string }) => void) => () => void
    }
  }
}

export {}
