/// <reference types="vite/client" />

declare module '*.css';

declare global {
  interface Window {
    jianyingDesktop?: {
      pickMedia?: () => Promise<string[]>
      onMenuAction?: (callback: (action: string) => void) => () => void
    }
  }
}

export {}
