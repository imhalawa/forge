import { AddRegular } from '@fluentui/react-icons'
import { useRef, useState } from 'react'

import { PressButton } from '../atoms/press-button'
import { call, type Failure, inspect, install, toFailure } from '../core-client/core-client'
import type { Asked } from '../hooks/use-asked'
import type { PluginOverview } from '../domain/plugin'
import { Confirm, type Question } from '../molecules/confirm'
import { PluginFacts } from '../molecules/plugin-facts'
import { ProblemNotice } from '../molecules/problem-notice'
import { PluginCard } from '../organisms/plugin-card'

const STARTS_AT_ONCE = 'It starts at once, and can do anything a program on this computer can.'

export const PluginsPage = ({ asked: plugins }: { asked: Asked<PluginOverview[]> }) => {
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
        yes: 'Add it',
        run: () => void run(),
      })
    } catch (error) {
      setFailure(toFailure(error))
    }
  }

  const switchPlugin = ({ id, name }: PluginOverview, isOn: boolean) => {
    const run = () => void attempt(() => call('plugins.switch', { plugin: id, isOn }))
    if (isOn) return run()
    setQuestion({ title: `Switch off ${name}`, text: 'What it offers stops working.', yes: 'Switch off', run })
  }

  const remove = ({ id, name }: PluginOverview) => {
    setQuestion({
      title: `Remove ${name}`,
      text: 'The plugin is removed. Its data is kept.',
      yes: 'Remove',
      run: () => void attempt(() => call('plugins.remove', { plugin: id })),
    })
  }

  return (
    <main className="sheet">
      <header className="island page-head">
        <h1>Plugins</h1>
        <span className="push" />
        <PressButton isMain icon={<AddRegular fontSize={16} aria-hidden="true" />} isDisabled={isAdding}
          onPress={() => picker.current?.click()}>
          {isAdding ? 'Adding' : 'Add a plugin from a zip'}
        </PressButton>
        <input ref={picker} type="file" accept=".zip" hidden
          onChange={event => {
            const [file] = event.target.files ?? []
            event.target.value = ''
            if (file) void add(file)
          }} />
      </header>
      <ProblemNotice problem={failure} />
      {!plugins.value && !plugins.problem && <p className="muted panel-words">Reading the plugins</p>}
      {plugins.value?.map(plugin => (
        <PluginCard key={plugin.id} plugin={plugin} plugins={plugins.value!}
          onSwitch={isOn => switchPlugin(plugin, isOn)} onRemove={() => remove(plugin)} />
      ))}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
