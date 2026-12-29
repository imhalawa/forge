import { FluentProvider } from '@fluentui/react-components'
import { MotionBehaviourProvider } from '@fluentui/react-motion'
import { useEffect, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'

import { Empty } from './atoms/empty'
import { key } from './core-client/core-client'
import { THEMES } from './domain/code-colors'
import { rootStyleOf } from './domain/theme'
import { useTheme } from './hooks/use-theme'
import { Workbench } from './pages/workbench'
import { followCore } from './core-client/live-events'
import { makeStore } from './core-client/store'
import './app.css'
import './workbench.css'
import './markdown.css'
import './grids.css'
import './side-pane.css'
import './library.css'

const store = makeStore()

const Live = () => {
  useEffect(() => followCore(store.dispatch), [])
  return <Workbench />
}

const App = () => {
  const { mode, saved, chosen } = useTheme()
  useLayoutEffect(() => {
    const { style } = document.documentElement
    Object.entries(rootStyleOf(chosen, saved)).forEach(([name, value]) => style.setProperty(name, value))
  }, [chosen, saved])
  return (
    <MotionBehaviourProvider value="skip">
      <FluentProvider theme={THEMES[mode]}>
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

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <App />
  </Provider>,
)
