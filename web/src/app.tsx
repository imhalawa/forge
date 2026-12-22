import { type BrandVariants, createDarkTheme, createLightTheme, FluentProvider } from '@fluentui/react-components'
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
const READABLE = { fontFamilyBase: "Geist, system-ui, sans-serif", fontFamilyMonospace: "'Geist Mono', ui-monospace, monospace", fontSizeBase100: '13px', fontSizeBase200: '13px', lineHeightBase100: '16px', lineHeightBase200: '18px', fontWeightMedium: 400, fontWeightSemibold: 400, fontWeightBold: 400 }
const VIOLET: BrandVariants = {
  10: '#0d0620', 20: '#1a0f3c', 30: '#291660', 40: '#361d80', 50: '#43259c', 60: '#512fb5', 70: '#5f3bc9', 80: '#6844d4',
  90: '#7c5ce3', 100: '#8b6eea', 110: '#9a81ef', 120: '#a994f3', 130: '#b8a7f6', 140: '#c7baf9', 150: '#d7cdfb', 160: '#eeeafd',
}
const LIGHT = { colorNeutralBackground2: '#faf9fc', colorNeutralBackground1Hover: '#f6f4fb', colorNeutralBackground3: '#f2f0f7', colorNeutralStroke2: '#e3e0eb' }
const DARK = { colorNeutralBackground1: '#1a1821', colorNeutralBackground2: '#121017', colorNeutralBackground1Hover: '#24212e', colorNeutralBackground3: '#282433', colorNeutralStroke2: '#35303f', colorNeutralStroke1: '#625b70', colorBrandForeground1: VIOLET[120], colorBrandForegroundLink: VIOLET[120], colorBrandBackground2: '#2a2147' }
const THEMES = { light: { ...createLightTheme(VIOLET), ...READABLE, ...LIGHT }, dark: { ...createDarkTheme(VIOLET), ...READABLE, ...DARK } }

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
