import { Button, Link } from '@fluentui/react-components'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { type SyntheticEvent, useState } from 'react'

import { PressButton } from '../atoms/press-button'
import { act, type Failure, toFailure } from '../core-client/core-client'
import { formFields, missingIn, type NewWork } from '../domain/new-work'
import { type Draft, toValues } from '../domain/settings-fields'
import { useAsked } from '../hooks/use-asked'
import { ProblemNotice } from '../molecules/problem-notice'
import { SettingField } from './setting-field'

type Made = { address?: string; url?: string }

type Described = { plugin: string; input?: Schema }

type Props = { kind: NewWork; onBack: () => void; onMade: (address: string | undefined) => void }

export const NewWorkForm = ({ kind, onBack, onMade }: Props) => {
  const [given, setGiven] = useState<Draft>({})
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()
  const [made, setMade] = useState<Made>()
  const described = useAsked<Described[]>('catalog', { name: kind.command })
  const input = described.value?.find(one => one.plugin === kind.plugin)?.input
  const { fields } = formFields(input)

  const start = async () => {
    const missing = missingIn(input, given)
    if (missing.length > 0) return setFailure({ code: 'invalid-input', message: `Fill in: ${missing.join(', ')}` })
    const { values, problems } = toValues(fields, given, {})
    if (problems.length > 0) return setFailure({ code: 'invalid-input', message: problems.join(' ') })

    setIsBusy(true)
    setFailure(undefined)
    try {
      const answer = await act<Made>(kind.command, undefined, values)
      if (answer?.url) setMade(answer)
      else onMade(answer?.address)
    } catch (error) {
      setFailure(toFailure(error))
    } finally {
      setIsBusy(false)
    }
  }
  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    if (!isBusy && input) void start()
  }

  if (made) {
    return (
      <div className="new-work">
        <p role="status">
          Ticket created. <Link href={made.url} target="_blank" rel="noreferrer">Open ticket</Link>
        </p>
        <span className="buttons"><PressButton onPress={() => onMade(undefined)}>Close</PressButton></span>
      </div>
    )
  }

  return (
    <form className="new-work" onSubmit={submit}>
      <h2>{kind.title}</h2>
      {Object.entries(fields).map(([name, schema], index) => (
        <SettingField key={name} name={name} schema={schema} value={given[name] ?? ''} isFirst={index === 0}
          onChange={value => setGiven(before => ({ ...before, [name]: value }))} />
      ))}
      <ProblemNotice problem={failure ?? described.problem} />
      <span className="buttons">
        <Button type="submit" size="small" className="press" appearance="primary" disabledFocusable={isBusy}>
          {isBusy ? 'Starting' : kind.yes}
        </Button>
        <PressButton onPress={onBack}>Back</PressButton>
      </span>
    </form>
  )
}
