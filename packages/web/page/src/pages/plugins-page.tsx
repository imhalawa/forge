import { ArrowLeftRegular } from '@fluentui/react-icons'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { IconButton } from '../atoms/press-button'
import { call, type Failure, inspect, install, toFailure } from '../core-client/core-client'
import type { Asked } from '../hooks/use-asked'
import type { PluginOverview } from '../domain/plugin'
import { FORGE_ID, partsShown, selectedPlugin } from '../domain/plugin-list'
import { Confirm, type Question } from '../molecules/confirm'
import { PluginFacts } from '../molecules/plugin-facts'
import { ProblemNotice } from '../molecules/problem-notice'
import { ForgeCard } from '../organisms/forge-card'
import { PluginCard } from '../organisms/plugin-card'
import { PluginList } from '../organisms/plugin-list'

const STARTS_AT_ONCE =
  'It starts immediately and has the same access to this computer as any program you run.'

type Props = { asked: Asked<PluginOverview[]>; selected?: string; dock?: HTMLElement | null }

export const PluginsPage = ({ asked: plugins, selected, dock }: Props) => {
  const [failure, setFailure] = useState<Failure>()
  const [question, setQuestion] = useState<Question>()
  const [isAdding, setIsAdding] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  const attempt = async (work: () => Promise<unknown>) => {
    setFailure(undefined)
    try {
      await work()
    } catch (error) {
      setFailure(toFailure(error))
    }
    await plugins.reload()
  }

  const add = async (file: File) => {
    const run = async () => {
      setIsAdding(true)
      await attempt(() => install(file))
      setIsAdding(false)
    }
    setFailure(undefined)
    try {
      const { manifest, settings, replaces } = await inspect(file)
      const { name, version, runsIn } = manifest
      const start = runsIn ? `It runs in ${runsIn}.` : STARTS_AT_ONCE
      setQuestion({
        title: `Add ${name} ${version}`,
        about: <PluginFacts manifest={manifest} settings={settings} />,
        text: replaces ? `It replaces ${name} ${replaces}. ${start}` : start,
        yes: 'Add plugin',
        run: () => void run(),
      })
    } catch (error) {
      setFailure(toFailure(error))
    }
  }

  const switchPlugin = ({ id, name }: PluginOverview, isOn: boolean) => {
    const run = () => void attempt(() => call('plugins.switch', { plugin: id, isOn }))
    if (isOn) return run()
    const text = 'Its queries, commands and events will stop working.'
    setQuestion({ title: `Disable ${name}?`, text, yes: 'Disable', run })
  }

  const remove = ({ id, name }: PluginOverview) => {
    setQuestion({
      title: `Remove ${name}?`,
      text: 'The plugin will be removed. Its data is kept.',
      yes: 'Remove',
      run: () => void attempt(() => call('plugins.remove', { plugin: id })),
    })
  }

  const { isListShown, isCardShown } = partsShown(dock === undefined, selected)
  const isForge = selected === FORGE_ID
  const shown = isForge ? undefined : selectedPlugin(plugins.value ?? [], selected)
  const list = (
    <PluginList plugins={plugins.value ?? []} selected={isForge ? FORGE_ID : shown?.id} isAdding={isAdding}
      onAdd={() => picker.current?.click()} />
  )

  return (
    <main className="sheet">
      <h1 className="sr-only">Plugins</h1>
      {isListShown && <section className="island plugin-list" aria-label="Plugins">{list}</section>}
      {dock && createPortal(list, dock)}
      <input ref={picker} type="file" accept=".zip" hidden
        onChange={event => {
          const [file] = event.target.files ?? []
          event.target.value = ''
          if (file) void add(file)
        }} />
      <ProblemNotice problem={failure} />
      {!plugins.value && !plugins.problem && <p className="muted panel-words">Loading plugins</p>}
      {dock === undefined && selected && (
        <div>
          <IconButton icon={<ArrowLeftRegular fontSize={16} />} label="All plugins"
            onPress={() => { location.hash = '#/plugins' }} />
        </div>
      )}
      {isForge && <ForgeCard />}
      {isCardShown && shown && (
        <PluginCard key={shown.id} plugin={shown} plugins={plugins.value!}
          onSwitch={isOn => switchPlugin(shown, isOn)} onRemove={() => remove(shown)} />
      )}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
