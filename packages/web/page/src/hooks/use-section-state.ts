import { arranged, moved, NO_SECTION_STATE, type SectionState } from '../domain/section-state'
import { useKept } from './use-kept'

const toggled = (list: string[], key: string): string[] =>
  list.includes(key) ? list.filter(one => one !== key) : [...list, key]

export const useSectionState = (container: string, keys: string[]) => {
  const [state, keep] = useKept<SectionState>(`container-${container}`, NO_SECTION_STATE)
  const { shown, all } = arranged(keys, state)
  const placeAt = (key: string, to: number) => keep({ ...state, order: moved(all, key, to) })

  return {
    shown,
    all,
    sizes: state.sizes,
    isOpen: (key: string) => !state.collapsed.includes(key),
    isHidden: (key: string) => state.hidden.includes(key),
    reveal: (key: string) => keep({
      ...state,
      collapsed: state.collapsed.filter(one => one !== key),
      hidden: state.hidden.filter(one => one !== key),
    }),
    fold: (key: string) => keep({ ...state, collapsed: toggled(state.collapsed, key) }),
    toggleHidden: (key: string) => keep({ ...state, hidden: toggled(state.hidden, key) }),
    drop: (key: string, on: string) => placeAt(key, all.indexOf(on)),
    step: (key: string, by: number) => {
      const neighbour = shown[shown.indexOf(key) + by]
      if (neighbour) placeAt(key, all.indexOf(neighbour))
    },
    size: (sizes: Record<string, number>) => keep({ ...state, sizes: { ...state.sizes, ...sizes } }),
    unsize: (dropped: string[]) => {
      const sizes = Object.fromEntries(Object.entries(state.sizes).filter(([key]) => !dropped.includes(key)))
      keep({ ...state, sizes })
    },
  }
}

export type Sections = ReturnType<typeof useSectionState>
