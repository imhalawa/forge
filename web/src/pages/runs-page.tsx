import { Link } from '@fluentui/react-components'
import { ArrowLeftRegular, BracesRegular, ChatRegular, ChevronDownRegular, ChevronRightRegular, CopyRegular, EyeOffRegular, WarningRegular, WrenchRegular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'

import type { AppOverview, AppRun } from '../../../types'
import { Empty } from '../atoms/empty'
import { Tool } from '../atoms/tool'
import { call, problemOf } from '../library/api'
import { inOrder } from '../library/chats'
import { canAsk, isWaiting, type RunSummary } from '../library/runs'
import { isTyping, useKept } from '../library/use-kept'
import { useLive } from '../library/use-live'
import { Notice } from '../molecules/notice'
import { RunCard } from '../molecules/run-card'
import { ChatPanel } from '../organisms/chat-panel'
import { isFinished, RunTree, Signals } from '../organisms/run-tree'
import { StateEditor } from '../organisms/state-editor'
import { Columns } from './columns'

const Run = ({ name, isHiding, canReach, onHide }: { name: string; isHiding: boolean; canReach: boolean; onHide: () => void }) => {
  const { value: run, problem, isBusy } = useLive<AppRun>('run', { run: name })
  const [isEditing, setIsEditing] = useState(false)
  const [failure, setFailure] = useState('')
  const [isAsked, setIsAsked] = useState(false)
  const [isCopied, setIsCopied] = useState(false)
  const command = `claude "/forge ${name}"`
  if (!run) return <Empty title={problem || `Reading ${name}`} />
  const attempt = async (work: () => Promise<unknown>, isAsk = false) => {
    setIsAsked(false)
    try { await work(); setFailure(''); setIsAsked(isAsk) } catch (error) { setFailure(problemOf(error)) }
  }
  const ask = (kind: string, link?: string) => { void attempt(() => call('ask', { run: name, kind, ...(link ? { link } : {}) }), true) }
  const { tree } = run
  const rows = isHiding ? tree.children.filter(child => !isFinished(child)) : tree.children
  const finished = tree.children.filter(isFinished).length
  return (
    <>
      <header className="page-head">
        <h1>{tree.ref && (tree.ref.href ? <Link href={tree.ref.href} target="_blank" rel="noreferrer">{tree.ref.text}</Link> : <span className="muted">{tree.ref.text}</span>)} {tree.title}</h1>
        {tree.signal && <Signals signal={tree.signal} />}
        <span className="push muted" role="status">{isAsked && 'Sent to the chat.'}</span>
        <span className="head-tools">
          {finished > 0 && <Tool icon={<EyeOffRegular />} label="Hide finished work" keys="h" text={isHiding ? `${finished} hidden` : undefined} isPressed={isHiding} onPress={onHide} />}
          <Tool icon={<BracesRegular />} label={isEditing ? 'Back to the progress' : 'Edit what is stored'} isPressed={isEditing} onPress={() => setIsEditing(!isEditing)} />
          {canReach
            ? <Tool icon={<ChatRegular />} label={`Continue ${name} in the chat`} text="Continue" isMain isDisabled={isBusy} onPress={() => ask('continue')} />
            : <Tool icon={<CopyRegular />} label={`Copy the command that opens a chat for ${name}: ${command}`} text={isCopied ? 'Copied, paste it in a terminal' : 'Open a chat'} isMain onPress={() => { void navigator.clipboard.writeText(command).then(() => setIsCopied(true)) }} />}
        </span>
      </header>
      {tree.note && <p className="muted">{tree.note}</p>}
      <Notice text={problem} />
      <Notice text={failure} />
      {run.breaks.length > 0 && (
        <section className="breaks card" aria-label="Not shown right">
          <div className="bar">
            <WarningRegular fontSize={20} />
            <ul>{run.breaks.map(problem => <li key={problem}>{problem}</li>)}</ul>
            {canReach && <Tool icon={<WrenchRegular />} label="Let the chat fix this" text="Fix" isDisabled={isBusy} onPress={() => ask('tidy')} />}
          </div>
        </section>
      )}
      {isEditing ? <StateEditor run={run} /> : tree.children.length === 0 ? <Empty title="No plan yet">Continue in the chat to plan it.</Empty> : rows.length === 0 ? <Empty title="Everything here is done">Finished work is hidden.</Empty> : (
        <RunTree
          rows={rows}
          actions={{
            ask, isBusy, canAsk: canReach,
            judge: (criterion, state) => { void attempt(() => call('store/registry_apply', { key: name, command: 'merge', arg: 'verify', payload: { [criterion]: state } })) },
            editor: worktree => { void attempt(() => call('editor', { worktree })) },
          }}
        />
      )}
    </>
  )
}

const RunChat = ({ name, overview }: { name: string; overview: AppOverview }) => {
  const [picked, setPicked] = useState<string>()
  const sessions = inOrder(overview.sessions.filter(session => session.ticket === name))
  const shown = sessions.find(session => session.id === picked) ?? sessions[0]
  return shown && <ChatPanel sessions={sessions} shown={shown} onPick={setPicked} />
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
  const shown = name ?? runs.find(run => isWaiting(run, overview))?.key ?? runs[0]?.key
  if (!shown) return <Empty title="No work yet">Start one in Claude Code with /forge and a ticket.</Empty>
  const groups = [
    { label: 'Waiting on you', runs: runs.filter(run => isWaiting(run, overview)) },
    { label: 'In progress', runs: runs.filter(run => !isWaiting(run, overview) && !run.isDone) },
  ]
  const ended = runs.filter(run => !isWaiting(run, overview) && run.isDone)
  const card = (run: RunSummary) => <RunCard key={run.key} run={run} overview={overview} isShown={run.key === shown} />
  const Chevron = isHiding ? ChevronRightRegular : ChevronDownRegular
  return (
    <Columns
      label="Work" isChosen={name !== undefined}
      list={<>{groups.map(group => group.runs.length > 0 && (
        <section key={group.label} className="run-cards"><h2 className="list-head muted">{group.label}</h2>{group.runs.map(card)}</section>
      ))}
        {ended.length > 0 && (
          <section className="run-cards">
            <button type="button" className="list-row muted" aria-expanded={!isHiding} title={`${isHiding ? 'Show' : 'Hide'} finished work (h)`} onClick={changeFinished}><Chevron fontSize={20} />{ended.length} finished</button>
            {ended.filter(run => !isHiding || run.key === shown).map(card)}
          </section>
        )}</>}
      aside={overview.sessions.some(session => session.ticket === shown) && <RunChat key={shown} name={shown} overview={overview} />}
    >
      {name && <div className="back"><Tool icon={<ArrowLeftRegular />} label="All work" text="Work" onPress={() => { location.hash = '#/runs' }} /></div>}
      <Run key={shown} name={shown} isHiding={isHiding} canReach={canAsk(shown, overview)} onHide={changeFinished} />
    </Columns>
  )
}
