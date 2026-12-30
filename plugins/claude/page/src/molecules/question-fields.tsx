import { Checkbox, Field, Input, Radio, RadioGroup } from '@fluentui/react-components'

import { type Picked, type Question, visible } from '../domain/prompt'

type Props = {
  question: Question
  picked: Picked
  onPick: (picked: Picked) => void
}

const words = ({ label, description }: Question['options'][number]): string =>
  visible(description ? `${label} (${description})` : label)

export const QuestionFields = ({ question, picked, onPick }: Props) => {
  const { options, multiSelect } = question
  const { marked, typed } = picked
  const mark = (label: string, isOn: boolean) => {
    const rest = marked.filter(word => word !== label)
    onPick({ typed, marked: isOn ? [...rest, label] : rest })
  }
  const write = (text: string) => onPick({ typed: text, marked: multiSelect ? marked : [] })

  return (
    <fieldset className="question">
      <legend>{visible(question.question)}</legend>
      {multiSelect
        ? (
          <div className="question-choices">
            {options.map(option => (
              <Checkbox key={option.label} label={words(option)} checked={marked.includes(option.label)}
                onChange={(_event, data) => mark(option.label, data.checked === true)} />
            ))}
          </div>
        )
        : (
          <RadioGroup aria-label={visible(question.question)} value={marked[0] ?? ''}
            onChange={(_event, data) => onPick({ typed: '', marked: [data.value] })}>
            {options.map(option => <Radio key={option.label} value={option.label} label={words(option)} />)}
          </RadioGroup>
        )}
      {options.filter(option => option.preview).map(option => (
        <pre key={option.label} className="prompt-value">{visible(option.preview ?? '')}</pre>
      ))}
      <Field label="Or in your own words">
        <Input value={typed} onChange={(_event, data) => write(data.value)} />
      </Field>
    </fieldset>
  )
}
