import { useEffect, useMemo, useRef } from 'react'

import { type Contributions, contributionsOf } from '../domain/contributions'
import { heldViews, unloadOf } from '../domain/module-views'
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
  const isHeld = unloads.some(one => one.unload === 'ask')
  const left = [...shown.current.views.filter(view => view.isGone), ...unloads
    .filter(one => one.unload === 'drop').map(one => one.view)]
  const added = useMemo(
    () => (isHeld ? shown.current : { ...next, views: [...next.views, ...heldViews(left, next.views)] }),
    [next, isHeld],
  )
  shown.current = added

  useEffect(() => {
    if (!isHeld) questions.get('shell')?.answer()
    if (isHeld && !isAsked.current) ask('shell', RELOAD).then(reload)
    isAsked.current = isHeld
  }, [isHeld])
  useEffect(() => shellAdded.set('all', added), [added])
  return added
}
