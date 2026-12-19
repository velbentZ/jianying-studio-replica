import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

/** A serializable snapshot of an editor project.
 *  Features are free to add their own fields; commands work on the whole value
 *  and therefore remain independent from the UI modules.
 */
export type ProjectState = Record<string, unknown>

export type StateUpdater<T extends ProjectState> = (state: T) => T

export type EditorCommand<T extends ProjectState = ProjectState> = {
  id?: string
  label: string
  execute: StateUpdater<T>
  undo?: StateUpdater<T>
}

export type HistorySnapshot<T extends ProjectState> = {
  state: T
  past: number
  future: number
}

type Listener = () => void

/** Small command stack used by the editor and usable without React. */
export class CommandHistory<T extends ProjectState = ProjectState> {
  private current: T
  private readonly pastStack: Array<{ command: EditorCommand<T>; before: T; after: T }> = []
  private readonly futureStack: Array<{ command: EditorCommand<T>; before: T; after: T }> = []
  private readonly listeners = new Set<Listener>()

  constructor(initial: T) {
    this.current = cloneValue(initial)
  }

  getState(): T {
    return cloneValue(this.current)
  }

  /** Stable reference for React's external-store contract. */
  getSnapshot(): T {
    return this.current
  }

  canUndo(): boolean { return this.pastStack.length > 0 }
  canRedo(): boolean { return this.futureStack.length > 0 }

  snapshot(): HistorySnapshot<T> {
    return { state: this.getState(), past: this.pastStack.length, future: this.futureStack.length }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  execute(command: EditorCommand<T>): T {
    const before = cloneValue(this.current)
    const after = cloneValue(command.execute(cloneValue(this.current)))
    this.current = after
    this.pastStack.push({ command, before, after: cloneValue(after) })
    this.futureStack.length = 0
    this.emit()
    return this.getState()
  }

  /** Set state while optionally recording a reversible command. */
  setState(next: T, label = 'Update project', record = true): T {
    const before = cloneValue(this.current)
    const after = cloneValue(next)
    if (!record) {
      this.current = after
      this.futureStack.length = 0
      this.emit()
      return this.getState()
    }
    this.current = after
    this.pastStack.push({
      command: { label, execute: () => cloneValue(after), undo: () => cloneValue(before) },
      before,
      after: cloneValue(after),
    })
    this.futureStack.length = 0
    this.emit()
    return this.getState()
  }

  undo(): T {
    const entry = this.pastStack.pop()
    if (!entry) return this.getState()
    this.current = entry.command.undo ? cloneValue(entry.command.undo(cloneValue(this.current))) : cloneValue(entry.before)
    this.futureStack.push(entry)
    this.emit()
    return this.getState()
  }

  redo(): T {
    const entry = this.futureStack.pop()
    if (!entry) return this.getState()
    this.current = cloneValue(entry.command.execute(cloneValue(this.current)))
    this.pastStack.push(entry)
    this.emit()
    return this.getState()
  }

  clearHistory(): void {
    this.pastStack.length = 0
    this.futureStack.length = 0
    this.emit()
  }

  replaceState(next: T): T {
    this.current = cloneValue(next)
    this.clearHistory()
    return this.getState()
  }

  private emit() { this.listeners.forEach(listener => listener()) }
}

export function createCommandHistory<T extends ProjectState>(initial: T) {
  return new CommandHistory(initial)
}

export function useCommandHistory<T extends ProjectState>(history: CommandHistory<T>) {
  const subscribe = useCallback((listener: Listener) => history.subscribe(listener), [history])
  const getSnapshot = useCallback(() => history.getSnapshot(), [history])
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return {
    state,
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
    execute: history.execute.bind(history),
    undo: history.undo.bind(history),
    redo: history.redo.bind(history),
    setState: history.setState.bind(history),
    replaceState: history.replaceState.bind(history),
  }
}

export type ProjectFile<T extends ProjectState = ProjectState> = {
  schema: 'jianying-project'
  version: 1
  updatedAt: string
  project: T
}

export function exportProject<T extends ProjectState>(project: T): string {
  const file: ProjectFile<T> = {
    schema: 'jianying-project',
    version: 1,
    updatedAt: new Date().toISOString(),
    project: cloneValue(project),
  }
  return JSON.stringify(file, null, 2)
}

export function importProject<T extends ProjectState>(raw: string): T {
  const parsed: unknown = JSON.parse(raw)
  if (!isRecord(parsed) || parsed.schema !== 'jianying-project' || parsed.version !== 1 || !isRecord(parsed.project)) {
    throw new Error('Invalid Jianying project file')
  }
  return cloneValue(parsed.project as T)
}

export function saveProject<T extends ProjectState>(key: string, project: T, storage: Storage = window.localStorage): void {
  storage.setItem(key, exportProject(project))
}

export function loadProject<T extends ProjectState>(key: string, storage: Storage = window.localStorage): T | null {
  const raw = storage.getItem(key)
  if (!raw) return null
  try { return importProject<T>(raw) } catch { return null }
}

/** Connects a history instance to localStorage. Debounced writes avoid blocking drag interactions. */
export function useProjectPersistence<T extends ProjectState>(history: CommandHistory<T>, key: string, delay = 350): void {
  const state = useCommandHistory(history).state
  const hydrated = useRef(false)
  useEffect(() => {
    if (typeof window === 'undefined' || hydrated.current) return
    const saved = loadProject<T>(key)
    if (saved) history.replaceState(saved)
    hydrated.current = true
  }, [history, key])
  useEffect(() => {
    if (typeof window === 'undefined' || !hydrated.current) return
    const timer = window.setTimeout(() => saveProject(key, state), delay)
    return () => window.clearTimeout(timer)
  }, [key, state, delay])
}

/** Install standard Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z and Cmd/Ctrl+Y shortcuts. */
export function useEditorShortcuts<T extends ProjectState>(history: CommandHistory<T>, target: Window | null = typeof window === 'undefined' ? null : window): void {
  useEffect(() => {
    if (!target) return
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey
      if (!modifier || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement) {
        if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return
        if (target instanceof HTMLInputElement) {
          const type = (target.type || 'text').toLowerCase()
          if (!['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color'].includes(type)) return
        }
      }
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) history.redo(); else history.undo()
      } else if (key === 'y') {
        event.preventDefault()
        history.redo()
      }
    }
    target.addEventListener('keydown', onKeyDown)
    return () => target.removeEventListener('keydown', onKeyDown)
  }, [history, target])
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cloneValue<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value)
  return JSON.parse(JSON.stringify(value)) as T
}

