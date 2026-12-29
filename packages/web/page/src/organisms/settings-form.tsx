import { SaveRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { PressButton } from '../atoms/press-button'
import { call, type Failure, toFailure } from '../core-client/core-client'
import { useAsked } from '../hooks/use-asked'
import { type Draft, type Fields, toDraft, toValues } from '../domain/settings-fields'
import { ProblemNotice } from '../molecules/problem-notice'
import { SettingField } from './setting-field'

type Settings = {
  schema: { properties?: Fields }
  values: Record<string, unknown>
}

export const SettingsForm = ({ plugin }: { plugin: string }) => {
  const settings = useAsked<Settings>('settings.get', { plugin })
  const [edited, setEdited] = useState<Draft>({})
  const [failure, setFailure] = useState<Failure>()
  const [isSaved, setIsSaved] = useState(false)

  if (!settings.value) return <ProblemNotice problem={settings.problem} />

  const fields = settings.value.schema.properties ?? {}
  const { values } = settings.value
  const draft = { ...toDraft(fields, values), ...edited }

  const save = async () => {
    setFailure(undefined)
    const next = toValues(fields, draft, values)
    if (next.problems.length > 0) return setFailure({ code: 'invalid-input', message: next.problems.join('\n') })
    try {
      await call('settings.save', { plugin, values: next.values })
      await settings.reload()
      setEdited({})
      setIsSaved(true)
    } catch (error) {
      setFailure(toFailure(error))
    }
  }

  return (
    <form className="form" onSubmit={event => event.preventDefault()}>
      {Object.entries(fields).map(([name, schema]) => (
        <SettingField key={name} name={name} schema={schema} value={draft[name] ?? ''}
          onChange={value => {
            setIsSaved(false)
            setEdited(before => ({ ...before, [name]: value }))
          }} />
      ))}
      <ProblemNotice problem={failure} />
      <div className="bar">
        <PressButton isMain icon={<SaveRegular fontSize={16} aria-hidden="true" />} onPress={() => void save()}>
          Save the settings
        </PressButton>
        <span role="status">{isSaved && 'Saved'}</span>
      </div>
    </form>
  )
}
