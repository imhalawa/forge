import { useEffect, useMemo, useRef } from 'react'

import { type Contributions, contributionsOf } from '../domain/contributions'
import { heldViews, keptFor, unloadOf } from '../domain/module-views'
import type { PluginOverview } from '../domain/plugin'
import { hasUnsaved, loadedUrls, questions, shellAdded, unsavedReports } from '../domain/shell-stores'
import { ask } from './use-shell'

const RELOAD = { title: 'Reload the page?', text: 'Unsent text is lost.', yes: 'Reload' }

const reload = (answer?: string) => {
  if (answer !== 'yes') return
  unsavedReports.clear()
  location.reload()
}

export const useContributions = (plugins: PluginOverview[]) => {
  const next = useMemo(() => contributionsOf(plugins), [plugins])
  const shown = useRef<Contributions>(next)
  const isAsked = useRef(false)
  const loaded = shown.current.views.filter(view => view.url && loadedUrls.all().includes(view.url))
  const unloads = loaded.map(view => ({ view, unload: unloadOf(view.url!, next.views, hasUnsaved(view.plugin)) }))
  const holding = [...new Set(unloads.filter(one => one.unload === 'ask').map(one => one.view.plugin))].join()
  const isHeld = holding !== ''
  const left = [...shown.current.views.filter(view => view.isGone), ...unloads
    .filter(one => one.unload === 'drop').map(one => one.view)]
  const added = useMemo(() => {
    const base = isHeld ? keptFor(holding.split(','), shown.current, next) : next
    return { ...base, views: [...base.views, ...heldViews(left, base.views)] }
  }, [next, holding])
  shown.current = added

  useEffect(() => {
    if (!isHeld) questions.get('shell')?.answer()
    if (isHeld && !isAsked.current) ask('shell', RELOAD).then(reload)
    isAsked.current = isHeld
  }, [isHeld])
  useEffect(() => shellAdded.set('all', added), [added])
  return added
}
