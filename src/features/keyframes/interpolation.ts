import type { KeyframeEasing, Keyframe, KeyframeTrack } from './types'

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function easingProgress(progress: number, easing: KeyframeEasing = 'linear') {
  const t = clamp(progress, 0, 1)
  if (easing === 'ease-in') return t * t
  if (easing === 'ease-out') return 1 - (1 - t) * (1 - t)
  if (easing === 'ease-in-out') return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
  return t
}

export function evaluateKeyframes(keyframes: Keyframe[], time: number, fallback = 0) {
  if (!keyframes.length) return fallback
  const sorted = [...keyframes].sort((a, b) => a.time - b.time)
  if (time <= sorted[0].time) return sorted[0].value
  const last = sorted[sorted.length - 1]
  if (time >= last.time) return last.value
  const nextIndex = sorted.findIndex((item) => item.time >= time)
  const next = sorted[nextIndex]
  const previous = sorted[nextIndex - 1]
  const span = Math.max(0.0001, next.time - previous.time)
  const progress = easingProgress((time - previous.time) / span, previous.easing)
  return previous.value + (next.value - previous.value) * progress
}

export function evaluateAt(tracks: KeyframeTrack[], time: number): Record<string, number> {
  return Object.fromEntries(tracks.map((track) => [track.property, evaluateKeyframes(track.keyframes, time, track.property === 'scale' || track.property === 'opacity' ? 100 : 0)]))
}

export function sortKeyframes(keyframes: Keyframe[]) {
  return [...keyframes].sort((a, b) => a.time - b.time)
}
