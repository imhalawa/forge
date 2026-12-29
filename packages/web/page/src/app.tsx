import { FluentProvider } from '@fluentui/react-components'
import { MotionBehaviourProvider } from '@fluentui/react-motion'
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'

import { Empty } from './atoms/empty'
import { key } from './core-client/core-client'
import { THEMES } from './domain/code-colors'
import { useMedia } from './hooks/use-media'
import { Workbench } from './pages/workbench'
import { followCore } from './core-client/live-events'
import { makeStore } from './core-client/store'
import './app.css'
import './workbench.css'
import './markdown.css'
import './grids.css'
import './side-pane.css'
import './library.css'

const DARK_QUERY = '(prefers-color-scheme: dark)'

const store = makeStore()

const Live = () => {
  useEffect(() => followCore(store.dispatch), [])
  return (
    <Provider store={store}>
      <Workbench />
    </Provider>
  )
}

const App = () => {
  const isDark = useMedia(DARK_QUERY)
  return (
    <MotionBehaviourProvider value="skip">
      <FluentProvider theme={isDark ? THEMES.dark : THEMES.light}>
        <div className="app">
          {key ? <Live /> : (
            <Empty title="Open this page from Forge">
              Ask Forge for the web link, for example in a Claude session, then open it.
            </Empty>
          )}
        </div>
      </FluentProvider>
    </MotionBehaviourProvider>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
