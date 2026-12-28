import { type SyntheticEvent, useState } from 'react'

import { PressButton } from '../atoms/press-button'
import { act, type Failure, toFailure } from '../core-client/core-client'
import { filledIn, missingIn, type NewWork } from '../domain/new-work'
import { ProblemNotice } from '../molecules/problem-notice'

type Made = { address?: string; url?: string }

type Props = { kind: NewWork; onBack: () => void; onMade: (address: string | undefined) => void }

export const NewWorkForm = ({ kind, onBack, onMade }: Props) => {
  const [given, setGiven] = useState<Record<string, string>>({})
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()
  const [made, setMade] = useState<Made>()

  const start = async () => {
    const missing = missingIn(kind, given)
    if (missing.length > 0) return setFailure({ code: 'invalid-input', message: `Fill in: ${missing.join(', ')}` })

    setIsBusy(true)
    setFailure(undefined)
    try {
      const answer = await act<Made>(kind.command, undefined, filledIn(given))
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
    if (!isBusy) void start()
  }

  if (made) {
    return (
      <div className="new-work">
        <p role="status">Done. <a href={made.url} target="_blank" rel="noreferrer">Open it</a></p>
        <span className="buttons"><PressButton onPress={() => onMade(undefined)}>Close</PressButton></span>
      </div>
    )
  }

  return (
    <form className="new-work" onSubmit={submit}>
      <h2>{kind.title}</h2>
      {kind.fields.map(({ name, label, hint, isLong }, index) => {
        const id = `new-${name}`
        const field = {
          id,
          className: 'field',
          value: given[name] ?? '',
          autoFocus: index === 0,
          'aria-describedby': `${id}-hint`,
          onChange: (event: { target: { value: string } }) => {
            const { value } = event.target
            setGiven(before => ({ ...before, [name]: value }))
          },
        }
        return (
          <div key={name} className="new-field">
            <label htmlFor={id}>{label}</label>
            {isLong ? <textarea rows={4} {...field} /> : <input {...field} />}
            <span id={`${id}-hint`} className="muted">{hint}</span>
          </div>
        )
      })}
      <ProblemNotice problem={failure} />
      <span className="buttons">
        <button type="submit" className="button main" aria-disabled={isBusy}>{isBusy ? 'Starting' : kind.yes}</button>
        <PressButton onPress={onBack}>Back</PressButton>
      </span>
    </form>
  )
}
