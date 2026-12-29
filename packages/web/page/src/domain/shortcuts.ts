export type Shortcut = { keys: string; label: string }

export const SINGLE_KEYS = 'single-keys'

type Pressed = { key: string; metaKey: boolean; ctrlKey: boolean }

export const isSwitchedOff = ({ key, metaKey, ctrlKey }: Pressed, kept: string | null): boolean =>
  kept === 'false' && key.length === 1 && !metaKey && !ctrlKey

const listed = new Set<Shortcut[]>()

export const listShortcuts = (shortcuts: Shortcut[]) => {
  listed.add(shortcuts)
  return () => {
    listed.delete(shortcuts)
  }
}

export const shortcutsNow = (): Shortcut[] => [...listed].flat()
