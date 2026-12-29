import { useEffect } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { KEPT_PREFIX } from '../core-client/view-slice'
import { isSwitchedOff, listShortcuts, type Shortcut, SINGLE_KEYS } from '../domain/shortcuts'

const ANY = { useKey: true, ignoreModifiers: true, enableOnFormTags: true, enableOnContentEditable: true }

export const useAnyKey = (run: (event: KeyboardEvent) => void, shortcuts?: Shortcut[]) => {
  useEffect(() => shortcuts && listShortcuts(shortcuts), [shortcuts])
  useHotkeys('*', event => {
    const isInDialog = (event.target as Element).closest('[role=dialog]') !== null
    if (!isSwitchedOff(event, localStorage.getItem(KEPT_PREFIX + SINGLE_KEYS), isInDialog)) run(event)
  }, ANY, [run])
}
