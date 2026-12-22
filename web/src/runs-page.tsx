import { Badge, MessageBar, MessageBarBody, Tab, TabList, Textarea } from '@fluentui/react-components'
import { ArrowClockwiseRegular, ArrowUndoRegular, ChatRegular, PersonAlertRegular, SaveRegular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'

import type { AppOverview, AppRun } from '../../types'
import { call, problemOf } from './api'
import { RunTree } from './run-tree'
import { Tool } from './tool'
import { useLive } from './use-live'

const StateEditor = ({ run }: { run: AppRun }) => {
  const [opened, setOpened] = useState(run)
  const [text, setText] = useState(() => JSON.stringify(run.registry, null, 2))
  const [problem, setProblem] = useState('')
  const [isSaved, setIsSaved] = useState(false)
  const isChanged = text !== JSON.stringify(opened.registry, null, 2)
  const load = (next: AppRun) => { setOpened(next); setText(JSON.stringify(next.registry, null, 2)); setProblem('') }
  useEffect(() => { if (run.stamp > opened.stamp && !isChanged) load(run) }, [run, opened, isChanged])
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => { if (isChanged) event.preventDefault() }
    addEventListener('beforeunload', onLeave)
    return () => removeEventListener('beforeunload', onLeave)
  }, [isChanged])
  const save = async () => {
    try {
      load(await call<AppRun>('save-run', { run: run.key, stamp: opened.stamp, registry: JSON.parse(text) }))
      setIsSaved(true)
    } catch (error) { setProblem(problemOf(error)) }
  }
  return (
    <div className="state-editor">
      <div className="bar">
        <span className="muted">The plan, lanes and checks of this run. Forge checks it before it is stored, and Claude reads it from the same place.</span>
        <span className="push" role="status">{isSaved && !isChanged && 'Saved.'}</span>
        <Tool icon={<ArrowUndoRegular />} label="Undo my changes and read it again" isDisabled={!isChanged} onPress={() => load(run)} />
        <Tool icon={<SaveRegular />} label="Save the run" isMain isDisabled={!isChanged} onPress={() => { void save() }} />
      </div>
      {problem && <MessageBar intent="error" layout="multiline"><MessageBarBody className="lines-kept">{problem}</MessageBarBody></MessageBar>}
      {isChanged && run.stamp > opened.stamp && <MessageBar intent="warning"><MessageBarBody>Claude changed this run while you were editing. Undo to read it again.</MessageBarBody></MessageBar>}
      <Textarea className="json" value={text} aria-label={`The state of ${run.key}`} onChange={(_event, data) => setText(data.value)} textarea={{ spellCheck: false }} />
    </div>
  )
}

const Run = ({ name }: { name: string }) => {
  const { value: run, problem, isBusy, act } = useLive<AppRun>('run', { run: name })
  const [tab, setTab] = useState('tree')
  const [news, setNews] = useState<{ intent: 'info' | 'error'; text: string }>()
  if (!run) return <div className="empty"><h1>{problem || `Reading ${name}`}</h1></div>
  const tell = async (work: () => Promise<unknown>, done: string) => {
    try { await work(); setNews(done ? { intent: 'info', text: done } : undefined) } catch (error) { setNews({ intent: 'error', text: problemOf(error) }) }
  }
  const ask = (kind: string, link?: string) => { void tell(() => call('ask', { run: name, kind, ...(link ? { link } : {}) }), 'On its way to the chat. It answers there.') }
  return (
    <section className="run">
      <div className="bar">
        <TabList size="small" selectedValue={tab} onTabSelect={(_event, data) => setTab(String(data.value))}><Tab value="tree">Progress</Tab><Tab value="state">State</Tab></TabList>
        <span className="push" role="status">{news?.intent === 'info' && news.text}</span>
        {run.sessions.length > 0 && <Badge size="large" appearance="tint" color="success" icon={<ChatRegular />}>Chat open</Badge>}
        <Tool icon={<ArrowClockwiseRegular />} label="Read GitHub and TeamCity now" isDisabled={isBusy} onPress={() => { void act('read-now', { run: name }) }} />
        <Tool icon={<ChatRegular />} label={`Continue ${name} in the chat`} text="Continue" isMain isDisabled={isBusy} onPress={() => ask('continue')} />
      </div>
      {problem && <MessageBar intent="error"><MessageBarBody>{problem}</MessageBarBody></MessageBar>}
      {news?.intent === 'error' && <MessageBar intent="error"><MessageBarBody>{news.text}</MessageBarBody></MessageBar>}
      {tab === 'state' ? <StateEditor key={name} run={run} /> : (
        <RunTree
          key={name} tree={run.tree}
          actions={{
            ask, isBusy,
            judge: (criterion, state) => { void tell(() => call('store/registry_apply', { key: name, command: 'merge', arg: 'verify', payload: { [criterion]: state } }), '') },
            editor: worktree => { void tell(() => call('editor', { worktree }), '') },
          }}
        />
      )}
    </section>
  )
}

export const RunsPage = ({ name, overview }: { name?: string; overview: AppOverview }) => {
  const shown = name ?? overview.runs.find(run => run.needsYou > 0)?.key ?? overview.runs[0]?.key
  if (overview.runs.length === 0 && !name) return <div className="empty"><h1>No runs yet</h1><p>Start one in Claude Code with /forge and a ticket.</p></div>
  return (
    <div className="body">
      <nav aria-label="Runs">
        {overview.runs.map(run => (
          <a key={run.key} className="nav-row" href={`#/runs/${encodeURIComponent(run.key)}`} aria-current={run.key === shown ? 'page' : undefined}>
            <span className="nav-head">
              <strong>{run.key}</strong>
              <span className="push" />
              {run.isLive && <ChatRegular fontSize={16} className="node-icon good" aria-label="Chat open" title="Chat open" />}
              {run.needsYou > 0 && <Badge size="medium" appearance="tint" color="warning" icon={<PersonAlertRegular />} aria-label={`${run.needsYou} waiting on you`}>{run.needsYou}</Badge>}
            </span>
            <span className={run.isActive ? undefined : 'muted'}>{run.title || 'No title yet'}</span>
          </a>
        ))}
      </nav>
      <main>{shown && <Run key={shown} name={shown} />}</main>
    </div>
  )
}
