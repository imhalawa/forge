import { FluentProvider, webDarkTheme, webLightTheme } from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import type { AppOverview } from '../../types'
import { Empty } from './atoms/empty'
import { access } from './library/api'
import { isTyping, useKept } from './library/use-kept'
import { useLive } from './library/use-live'
import { useMedia } from './library/use-media'
import { Notice } from './molecules/notice'
import { TopBar, waitingOnYou } from './organisms/top-bar'
import { ChatsPage } from './pages/chats-page'
import { ReviewPage } from './pages/review-page'
import { RunsPage } from './pages/runs-page'
import { SettingsPage } from './pages/settings-page'
import './app.css'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const READABLE = { fontFamilyBase: "Geist, system-ui, sans-serif", fontFamilyMonospace: "'Geist Mono', ui-monospace, monospace", fontSizeBase100: '13px', fontSizeBase200: '13px', lineHeightBase100: '16px', lineHeightBase200: '18px' }
const LIGHT = { colorNeutralBackground2: '#f6f8fc', colorNeutralBackground1Hover: '#f0f5fc', colorNeutralBackground3: '#edf2f9', colorNeutralStroke2: '#dbe2ec' }
const DARK = { colorNeutralBackground1: '#171c25', colorNeutralBackground2: '#10141b', colorNeutralBackground1Hover: '#1f2632', colorNeutralBackground3: '#222a37', colorNeutralStroke2: '#2d3646', colorNeutralStroke1: '#556175' }
const THEMES = { light: { ...webLightTheme, ...READABLE, ...LIGHT }, dark: { ...webDarkTheme, ...READABLE, ...DARK } }

const useRoute = () => {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const listen = () => { setHash(location.hash); scrollTo(0, 0) }
    addEventListener('hashchange', listen)
    return () => removeEventListener('hashchange', listen)
  }, [])
  const [, page = 'runs', name] = hash.split('/')
  return { page: page || 'runs', name: name ? decodeURIComponent(name) : undefined }
}

const MOVED: Record<string, { page: string; name?: string }> = { activity: { page: 'chats' }, data: { page: 'settings', name: 'data' } }

const Shell = ({ page, name }: { page: string; name?: string }) => {
  const { value: overview, problem } = useLive<AppOverview>('overview', {}, 'always')
  const waiting = waitingOnYou(overview)
  const amount = waiting.runs + waiting.chats
  useEffect(() => { document.title = amount > 0 ? `(${amount}) Forge` : 'Forge' }, [amount])
  const [width, changeWidth] = useKept('forge-width', 'full', 'zen')
  useEffect(() => { document.documentElement.classList.toggle('zen', width === 'zen') }, [width])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'z' && !isTyping(event)) changeWidth() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [changeWidth])
  return (
    <>
      <TopBar page={page === 'review' ? 'runs' : page} overview={overview} isZen={width === 'zen'} onZen={changeWidth} />
      {problem && <div className="notices wide" role="status"><Notice text={problem} /></div>}
      {page === 'review' && name ? <ReviewPage key={name} worktree={name} />
        : page === 'settings' ? <SettingsPage name={name} />
          : !overview ? <Empty title="Reading forge" />
            : page === 'chats' ? <ChatsPage name={name} overview={overview} /> : <RunsPage name={name} overview={overview} />}
    </>
  )
}

const App = () => {
  const { page, name } = useRoute()
  const isDark = useMedia(DARK_QUERY)
  return (
    <FluentProvider theme={isDark ? THEMES.dark : THEMES.light}>
      <div className="app">
        {access ? <Shell {...(MOVED[page] ?? { page, name })} /> : <Empty title="Open this page from forge">Press the browser icon in the forge pane, or ask Claude to open the forge app.</Empty>}
      </div>
    </FluentProvider>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
