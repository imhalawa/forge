import { Button, Field, Textarea } from '@fluentui/react-components'
import { CheckmarkRegular, DismissRegular, SendRegular } from '@fluentui/react-icons'
import { type MouseEvent, useState } from 'react'

import {
  type Answer, answersFrom, headingOf, type Picked, PLAN_TOOL, type Prompt, QUESTION_TOOL, questionsOf, shownValue,
  visible,
} from '../domain/prompt'
import { QuestionFields } from '../molecules/question-fields'

type Props = {
  prompt: Prompt
  waiting: number
  onAnswer: (answer: Answer) => Promise<unknown>
}

const NOTHING_PICKED: Picked = { marked: [], typed: '' }

const Input = ({ input }: { input: Prompt['input'] }) => (
  <dl className="prompt-input">
    {Object.entries(input).map(([name, value]) => (
      <div key={name}>
        <dt className="muted">{visible(name)}</dt>
        <dd><pre className="prompt-value">{shownValue(value)}</pre></dd>
      </div>
    ))}
  </dl>
)

export const PromptCard = ({ prompt, waiting, onAnswer }: Props) => {
  const [picked, setPicked] = useState<Record<string, Picked>>({})
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const questions = questionsOf(prompt)
  const isQuestion = prompt.tool === QUESTION_TOOL
  const answers = isQuestion ? answersFrom(questions, picked) : undefined
  const approve = prompt.tool === PLAN_TOOL ? 'Approve plan' : 'Approve'

  const say = (answer: Answer) => (event: MouseEvent) => {
    const isSecondClick = event.detail > 1
    if (isSecondClick || isSending) return
    setIsSending(true)
    void onAnswer(answer).finally(() => setIsSending(false))
  }

  return (
    <section className="prompt-card" aria-label={headingOf(prompt)} tabIndex={0}>
      <h3>{headingOf(prompt)}</h3>
      {waiting > 1 && <p className="muted">{waiting} wait. This is the oldest.</p>}
      {isQuestion
        ? questions.map(question => (
          <QuestionFields key={question.question} question={question}
            picked={picked[question.question] ?? NOTHING_PICKED}
            onPick={one => setPicked(before => ({ ...before, [question.question]: one }))} />
        ))
        : <Input input={prompt.input} />}
      {!isQuestion && (
        <Field label="What should change, if you send it back">
          <Textarea value={message} onChange={(_event, data) => setMessage(data.value)} />
        </Field>
      )}
      <div className="prompt-actions">
        {isQuestion
          ? (
            <Button appearance="primary" icon={<SendRegular />} disabled={!answers || isSending}
              onClick={say({ decision: 'allow', answers })}>Send answer</Button>
          )
          : (
            <Button appearance="primary" icon={<CheckmarkRegular />} disabled={isSending}
              onClick={say({ decision: 'allow' })}>{approve}</Button>
          )}
        <Button icon={<DismissRegular />} disabled={isSending}
          onClick={say({ decision: 'deny', ...(message.trim() && { message: message.trim() }) })}>Send back</Button>
      </div>
    </section>
  )
}
