import { Textarea } from '@fluentui/react-components'
import { ArrowUndoRegular, SaveRegular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'

import type { AppRun } from '../../../types'
import { Tool } from '../atoms/tool'
import { call, problemOf } from '../library/api'
import { Notice } from '../molecules/notice'

export const StateEditor = ({ run }: { run: AppRun }) => {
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
        <span className="muted">Claude reads this run from here. Forge checks it before it is stored.</span>
        <span className="push" role="status">{isSaved && !isChanged && 'Saved.'}</span>
        <Tool icon={<ArrowUndoRegular />} label="Undo my changes and read it again" isDisabled={!isChanged} onPress={() => load(run)} />
        <Tool icon={<SaveRegular />} label="Save the run" isMain isDisabled={!isChanged} onPress={() => { void save() }} />
      </div>
      <Notice text={problem} />
      {isChanged && run.stamp > opened.stamp && <Notice intent="warning" text="Claude changed this run while you were editing. Undo to read it again." />}
      <Textarea className="json" value={text} aria-label={`The state of ${run.key}`} onChange={(_event, data) => setText(data.value)} textarea={{ spellCheck: false }} />
    </div>
  )
}
