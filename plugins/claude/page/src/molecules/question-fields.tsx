import { Checkbox, Field, Input, Radio, RadioGroup } from '@fluentui/react-components'

import { type Question, visible } from '../domain/prompt'

type Props = {
  question: Question
  picked: string[]
  onPick: (words: string[]) => void
}

const words = ({ label, description }: Question['options'][number]): string =>
  visible(description ? `${label} (${description})` : label)

export const QuestionFields = ({ question, picked, onPick }: Props) => {
  const { options, multiSelect } = question
  const labels = options.map(option => option.label)
  const other = picked.find(word => !labels.includes(word)) ?? ''
  const marked = picked.filter(word => labels.includes(word))
  const mark = (label: string, isOn: boolean) => {
    const rest = picked.filter(word => word !== label)
    onPick(isOn ? [...rest, label] : rest)
  }
  const write = (text: string) => {
    const kept = multiSelect ? marked : []
    onPick(text ? [...kept, text] : kept)
  }

  return (
    <fieldset className="question">
      <legend>{visible(question.question)}</legend>
      {multiSelect
        ? (
          <div className="question-choices">
            {options.map(option => (
              <Checkbox key={option.label} label={words(option)} checked={picked.includes(option.label)}
                onChange={(_event, data) => mark(option.label, data.checked === true)} />
            ))}
          </div>
        )
        : (
          <RadioGroup aria-label={visible(question.question)} value={marked[0] ?? ''}
            onChange={(_event, data) => onPick([data.value])}>
            {options.map(option => <Radio key={option.label} value={option.label} label={words(option)} />)}
          </RadioGroup>
        )}
      {options.filter(option => option.preview).map(option => (
        <pre key={option.label} className="prompt-value">{visible(option.preview ?? '')}</pre>
      ))}
      <Field label="Or in your own words">
        <Input value={other} onChange={(_event, data) => write(data.value)} />
      </Field>
    </fieldset>
  )
}
