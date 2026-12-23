import { Button } from '@fluentui/react-components'
import { AddRegular } from '@fluentui/react-icons'
import { useRef, useState } from 'react'

import { Empty } from '../atoms/empty'
import { call, type Failure, install, toFailure } from '../library/api'
import { useAsked } from '../library/live'
import type { PluginOverview } from '../library/types'
import { Confirm, type Question } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { PluginCard } from '../organisms/plugin-card'

export const PluginsPage = () => {
  const plugins = useAsked<PluginOverview[]>('plugins.list')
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

  const add = (file: File) => {
    const run = async () => {
      setIsAdding(true)
      await attempt(() => install(file))
      setIsAdding(false)
    }
    setQuestion({
      title: 'Add a plugin',
      text: `${file.name} is installed and started. It runs programs on this computer.`,
      yes: 'Add it',
      run: () => void run(),
    })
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
    <main className="page">
      <div className="page-head">
        <h1>Plugins</h1>
        <span className="push" />
        <Button icon={<AddRegular />} appearance="primary" disabledFocusable={isAdding}
          onClick={() => picker.current?.click()}>
          {isAdding ? 'Adding' : 'Add a plugin from a zip'}
        </Button>
        <input ref={picker} type="file" accept=".zip" hidden
          onChange={event => {
            const [file] = event.target.files ?? []
            event.target.value = ''
            if (file) add(file)
          }} />
      </div>
      <ProblemNotice problem={plugins.problem} />
      <ProblemNotice problem={failure} />
      {!plugins.value && !plugins.problem && <Empty title="Reading the plugins" />}
      {plugins.value?.map(plugin => (
        <PluginCard key={plugin.id} plugin={plugin} plugins={plugins.value!}
          onSwitch={isOn => switchPlugin(plugin, isOn)} onRemove={() => remove(plugin)} />
      ))}
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </main>
  )
}
