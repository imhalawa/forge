import { useHotkeys } from 'react-hotkeys-hook'

const ANY = { useKey: true, ignoreModifiers: true, enableOnFormTags: true, enableOnContentEditable: true }

export const useAnyKey = (run: (event: KeyboardEvent) => void) => {
  useHotkeys('*', run, ANY, [run])
}
