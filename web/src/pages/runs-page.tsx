import { Badge, Link } from '@fluentui/react-components'
import { ArrowClockwiseRegular, ArrowLeftRegular, BracesRegular, ChatRegular, EyeOffRegular, PersonAlertRegular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'

import type { AppOverview, AppRun } from '../../../types'
import { Empty } from '../atoms/empty'
import { NodeIcon } from '../atoms/node-icon'
import { Tool } from '../atoms/tool'
import { call, problemOf } from '../library/api'
import { inOrder } from '../library/chats'
import { isTyping, useKept } from '../library/use-kept'
import { useLive } from '../library/use-live'
import { ListRow } from '../molecules/list-row'
import { Notice } from '../molecules/notice'
import { ChatPanel, NoChat } from '../organisms/chat-panel'
import { isFinished, RunTree, Signals } from '../organisms/run-tree'
import { StateEditor } from '../organisms/state-editor'
import { Columns } from './columns'

type RunSummary = AppOverview['runs'][number]

const Run = ({ name, isHiding }: { name: string; isHiding: boolean }) => {
  const { value: run, problem, isBusy, act } = useLive<AppRun>('run', { run: name })
  const [isEditing, setIsEditing] = useState(false)
  const [failure, setFailure] = useState('')
  const [isAsked, setIsAsked] = useState(false)
  if (!run) return <Empty title={problem || `Reading ${name}`} />
  const attempt = async (work: () => Promise<unknown>, isAsk = false) => {
    setIsAsked(false)
    try { await work(); setFailure(''); setIsAsked(isAsk) } catch (error) { setFailure(problemOf(error)) }
  }
  const ask = (kind: string, link?: string) => { void attempt(() => call('ask', { run: name, kind, ...(link ? { link } : {}) }), true) }
  const { tree } = run
  const rows = isHiding ? tree.children.filter(child => !isFinished(child)) : tree.children
  const hidden = tree.children.length - rows.length
  return (
    <>
      <header className="page-head">
        <NodeIcon name={tree.icon} />
        <h1>{tree.ref && (tree.ref.href ? <Link href={tree.ref.href} target="_blank" rel="noreferrer">{tree.ref.text}</Link> : <span className="muted">{tree.ref.text}</span>)} {tree.title}</h1>
        {tree.count && <span className="muted">{tree.count}{hidden > 0 && `, ${hidden} hidden`}</span>}
        {tree.signal && <Signals signal={tree.signal} />}
        <span className="push muted" role="status">{isAsked && 'Sent to the chat.'}</span>
        <span className="head-tools">
          <Tool icon={<BracesRegular />} label={isEditing ? 'Back to the progress' : 'Edit what is stored'} isPressed={isEditing} onPress={() => setIsEditing(!isEditing)} />
          <Tool icon={<ArrowClockwiseRegular />} label="Read GitHub and TeamCity now" isDisabled={isBusy} onPress={() => { void act('read-now', { run: name }) }} />
          <Tool icon={<ChatRegular />} label={`Continue ${name} in the chat`} text="Continue" isMain isDisabled={isBusy} onPress={() => ask('continue')} />
        </span>
      </header>
      {tree.note && <p className="muted">{tree.note}</p>}
      <Notice text={problem} />
      <Notice text={failure} />
      {isEditing ? <StateEditor run={run} /> : tree.children.length === 0 ? <Empty title="No plan yet">Continue in the chat to plan it.</Empty> : rows.length === 0 ? <Empty title="Everything here is done">Finished work is hidden.</Empty> : (
        <RunTree
          rows={rows}
          actions={{
            ask, isBusy,
            judge: (criterion, state) => { void attempt(() => call('store/registry_apply', { key: name, command: 'merge', arg: 'verify', payload: { [criterion]: state } })) },
            editor: worktree => { void attempt(() => call('editor', { worktree })) },
          }}
        />
      )}
    </>
  )
}

const RunRow = ({ run, isShown }: { run: RunSummary; isShown: boolean }) => (
  <ListRow href={`#/runs/${encodeURIComponent(run.key)}`} isShown={isShown} title={run.title || 'No title yet'} detail={run.key}>
    {run.isLive && <ChatRegular fontSize={16} className="node-icon good" aria-label="Chat open" title="Chat open" />}
    {run.needsYou > 0 && <Badge size="medium" appearance="tint" color="warning" icon={<PersonAlertRegular />} aria-label={`${run.needsYou} waiting on you`} title={`${run.needsYou} waiting on you`}>{run.needsYou}</Badge>}
  </ListRow>
)

const RunChat = ({ name, overview }: { name: string; overview: AppOverview }) => {
  const [picked, setPicked] = useState<string>()
  const sessions = inOrder(overview.sessions.filter(session => session.ticket === name))
  const shown = sessions.find(session => session.id === picked) ?? sessions[0]
  return shown ? <ChatPanel sessions={sessions} shown={shown} onPick={setPicked} /> : <NoChat run={name} />
}

export const RunsPage = ({ name, overview }: { name?: string; overview: AppOverview }) => {
  const { runs } = overview
  const [finished, changeFinished] = useKept('forge-finished', 'shown', 'hidden')
  const isHiding = finished === 'hidden'
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'h' && !isTyping(event)) changeFinished() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [changeFinished])
  const shown = name ?? runs.find(run => run.needsYou > 0)?.key ?? runs[0]?.key
  if (!shown) return <Empty title="No runs yet">Start one in Claude Code with /forge and a ticket.</Empty>
  const groups = [
    { label: 'Waiting on you', runs: runs.filter(run => run.needsYou > 0) },
    { label: 'In progress', runs: runs.filter(run => run.needsYou === 0 && run.isActive) },
    { label: 'Finished', runs: runs.filter(run => run.needsYou === 0 && !run.isActive && (!isHiding || run.key === shown)) },
  ]
  const hidden = runs.length - groups.reduce((sum, group) => sum + group.runs.length, 0)
  return (
    <Columns
      label="Runs" isChosen={name !== undefined}
      list={<><div className="pane-head">
        <p className="muted">{runs.length === 1 ? '1 run' : `${runs.length} runs`}{hidden > 0 && `, ${hidden} hidden`}</p>
        <Tool icon={<EyeOffRegular />} label="Hide finished work" keys="h" isPressed={isHiding} onPress={changeFinished} />
      </div>{groups.map(group => group.runs.length > 0 && (
        <section key={group.label}><h2 className="list-head muted">{group.label}</h2>{group.runs.map(run => <RunRow key={run.key} run={run} isShown={run.key === shown} />)}</section>
      ))}</>}
      aside={<RunChat key={shown} name={shown} overview={overview} />}
    >
      {name && <div className="back"><Tool icon={<ArrowLeftRegular />} label="All runs" text="Runs" onPress={() => { location.hash = '#/runs' }} /></div>}
      <Run key={shown} name={shown} isHiding={isHiding} />
    </Columns>
  )
}
