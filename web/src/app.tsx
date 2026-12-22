import { Badge, FluentProvider, MessageBar, MessageBarBody, Tab, TabList, webDarkTheme, webLightTheme } from '@fluentui/react-components'
import { DatabaseRegular, HistoryRegular, SettingsRegular, TaskListSquareLtrRegular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import type { AppOverview } from '../../types'
import { ActivityPage } from './activity-page'
import { access } from './api'
import { DataPage } from './data-page'
import { ReviewPage } from './review-page'
import { RunsPage } from './runs-page'
import { SettingsPage } from './settings-page'
import { useLive } from './use-live'
import { useMedia } from './use-media'
import './app.css'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const READABLE = { fontSizeBase100: '13px', fontSizeBase200: '13px', lineHeightBase100: '16px', lineHeightBase200: '18px' }
const THEMES = { light: { ...webLightTheme, ...READABLE }, dark: { ...webDarkTheme, ...READABLE } }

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

const Shell = ({ page, name }: { page: string; name?: string }) => {
  const { value: overview, problem } = useLive<AppOverview>('overview')
  const needsYou = overview?.runs.reduce((sum, run) => sum + run.needsYou, 0) ?? 0
  useEffect(() => { document.title = needsYou > 0 ? `(${needsYou}) Forge` : 'Forge' }, [needsYou])
  return (
    <>
      <header className="top shell">
        <h1>Forge</h1>
        <TabList size="small" selectedValue={page} onTabSelect={(_event, data) => { location.hash = `#/${String(data.value)}` }}>
          <Tab value="runs" icon={<TaskListSquareLtrRegular />}>Runs</Tab>
          <Tab value="activity" icon={<HistoryRegular />}>Activity</Tab>
          <Tab value="data" icon={<DatabaseRegular />}>Data</Tab>
          <Tab value="settings" icon={<SettingsRegular />}>Settings</Tab>
        </TabList>
        <span className="push" />
        {needsYou > 0 && <Badge size="large" appearance="tint" color="warning">{needsYou} waiting on you</Badge>}
      </header>
      {problem && <div className="news" role="status"><MessageBar intent="error"><MessageBarBody>{problem}</MessageBarBody></MessageBar></div>}
      {page === 'settings' ? <SettingsPage name={name} />
        : page === 'data' ? <DataPage name={name} />
          : !overview ? <div className="empty"><h1>Reading forge</h1></div>
            : page === 'activity' ? <ActivityPage overview={overview} /> : <RunsPage name={name} overview={overview} />}
    </>
  )
}

const App = () => {
  const { page, name } = useRoute()
  const isDark = useMedia(DARK_QUERY)
  return (
    <FluentProvider theme={isDark ? THEMES.dark : THEMES.light}>
      <div className="app">
        {!access ? <main className="empty"><h1>Open this page from forge</h1><p>Press the browser icon in the forge pane, or ask Claude to open the forge app.</p></main>
          : page === 'review' && name ? <ReviewPage key={name} worktree={name} /> : <Shell page={page} name={name} />}
      </div>
    </FluentProvider>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
