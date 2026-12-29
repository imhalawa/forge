export type Shortcut = { keys: string; label: string }

export const SINGLE_KEYS = 'single-keys'

type Pressed = { key: string; metaKey: boolean; ctrlKey: boolean }

export const isSwitchedOff = (pressed: Pressed, kept: string | null, isInDialog = false): boolean => {
  const { key, metaKey, ctrlKey } = pressed
  return (kept === 'false' || isInDialog) && key.length === 1 && !metaKey && !ctrlKey
}

const listed = new Set<Shortcut[]>()

export const listShortcuts = (shortcuts: Shortcut[]) => {
  listed.add(shortcuts)
  return () => {
    listed.delete(shortcuts)
  }
}

export const shortcutsNow = (): Shortcut[] => [...listed].flat()
