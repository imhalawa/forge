import { FluentProvider } from '@fluentui/react-components'
import { createRoot } from 'react-dom/client'

import { Empty } from './atoms/empty'
import { key } from './core-client/core-client'
import { THEMES } from './domain/code-colors'
import { Tick, useEventTick } from './hooks/use-asked'
import { useMedia } from './hooks/use-media'
import { Workbench } from './pages/workbench'
import './app.css'
import './workbench.css'
import './chat.css'
import './grids.css'
import './review.css'

const DARK_QUERY = '(prefers-color-scheme: dark)'

const Live = () => {
  const tick = useEventTick()
  return (
    <Tick.Provider value={tick}>
      <Workbench />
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
