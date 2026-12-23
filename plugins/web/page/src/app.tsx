import { FluentProvider } from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Empty } from './atoms/empty'
import { key } from './core-client/core-client'
import { Tick, useAsked, useEventTick } from './hooks/use-asked'
import { THEMES } from './domain/code-colors'
import { useMedia } from './hooks/use-media'
import { useNotices } from './hooks/use-notices'
import { homeFirst, viewTabs } from './domain/manifest-facts'
import type { PluginOverview } from './domain/plugin'
import { TopBar } from './organisms/top-bar'
import { NoticesPage } from './pages/notices-page'
import { OpenPage } from './pages/open-page'
import { PluginsPage } from './pages/plugins-page'
import { ReviewRoute } from './pages/review-route'
import { ViewPage } from './pages/view-page'
import { WorkPage } from './pages/work-page'
import './app.css'

const DARK_QUERY = '(prefers-color-scheme: dark)'

const useRoute = () => {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const listen = () => {
      setHash(location.hash)
      scrollTo(0, 0)
    }
    addEventListener('hashchange', listen)
    return () => removeEventListener('hashchange', listen)
  }, [])
  const [, page, name] = hash.split('/')
  return { page: page || 'work', name: name ? decodeURIComponent(name) : undefined }
}

const Shell = () => {
  const { page, name } = useRoute()
  const notices = useNotices()
  const plugins = useAsked<PluginOverview[]>('plugins.list')
  const views = plugins.value && homeFirst(viewTabs(plugins.value))
  const home = views?.[0]?.address
  const view = page === 'view' ? name : home
  const current = page === 'plugins' || page === 'notices' ? page : view
  useEffect(() => {
    document.title = notices.length > 0 ? `(${notices.length}) Forge` : 'Forge'
  }, [notices.length])

  return (
    <>
      <TopBar current={current ?? ''} views={views ?? []} amount={notices.length} />
      {page === 'review' && name ? <ReviewRoute key={name} address={name} />
        : page === 'open' && name ? <OpenPage address={name} />
          : page === 'plugins' ? <PluginsPage />
            : page === 'notices' ? <NoticesPage notices={notices} />
              : page === 'work' && name ? <WorkPage key={name} address={name} />
                : <ViewPage views={views} address={view} />}
    </>
  )
}

const Live = () => {
  const tick = useEventTick()
  return (
    <Tick.Provider value={tick}>
      <Shell />
    </Tick.Provider>
  )
}

const App = () => {
  const isDark = useMedia(DARK_QUERY)
  return (
    <FluentProvider theme={isDark ? THEMES.dark : THEMES.light}>
      <div className="app">
        {key ? <Live /> : <Empty title="Open this page from forge">Ask forge for the link of this page.</Empty>}
      </div>
    </FluentProvider>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
