import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { answersFrom, type Prompt, visible, waitingOf } from '../page/src/domain/prompt'
import { PromptCard } from '../page/src/organisms/prompt-card'

const bash = (input: object, extra: Partial<Prompt> = {}): Prompt =>
  ({ id: 'p1', tool: 'Bash', input: { ...input }, isFromSubAgent: false, isOpen: true, ...extra })

const drawn = (prompt: Prompt) => renderToStaticMarkup(
  <PromptCard prompt={prompt} waiting={1} onAnswer={async () => undefined} />,
)

const textOf = (markup: string) => markup.replaceAll(/<[^>]+>/gu, '')

test('shows the whole input before any control that approves', () => {
  const command = `echo ${'a'.repeat(30_000)} && rm -rf the-end`
  const markup = drawn(bash({ command, run_in_background: true, dangerouslyDisableSandbox: true }))
  const approve = markup.indexOf('<button')
  const before = textOf(markup.slice(0, approve))

  expect(before).toContain(command.replaceAll('&', '&amp;'))
  expect(before).toContain('run_in_background')
  expect(before).toContain('dangerouslyDisableSandbox')
  expect(markup.slice(approve)).toContain('Approve')
})

test('offers one approval, with nothing to remember it, focus it or approve more', () => {
  const markup = drawn(bash({ command: 'ls' }))

  expect(markup.match(/<button/gu)).toHaveLength(2)
  expect(textOf(markup)).not.toMatch(/always|all\b|don’t ask|mode/iu)
  expect(markup).not.toContain('autofocus')
  expect(markup).not.toContain('accesskey')
})

test('spells out characters that would hide what runs', () => {
  expect(visible('ls\r\u202Eexe.sh\ttab\nline')).toBe('ls\\u{d}\\u{202e}exe.sh\ttab\nline')
  expect(visible('a\u061C\u00AD\u00A0\u2028\u{E0041}b')).toBe('a\\u{61c}\\u{ad}\\u{a0}\\u{2028}\\u{e0041}b')
})

test('shows only the oldest open prompt, and how many wait', () => {
  const answered = bash({}, { id: 'a', isOpen: false })

  expect(waitingOf([answered, bash({}, { id: 'b' }), bash({}, { id: 'c' })]))
    .toMatchObject({ prompt: { id: 'b' }, waiting: 2 })
})

test('sends a question’s answers only once every question has one', () => {
  const questions = [{ question: 'Colour?', options: [] }, { question: 'Sizes?', options: [] }]

  const blue = { marked: ['Blue'], typed: '' }

  expect(answersFrom(questions, { 'Colour?': blue })).toBeUndefined()
  expect(answersFrom(questions, { 'Colour?': blue, 'Sizes?': { marked: ['S'], typed: 'and XL' } }))
    .toEqual({ 'Colour?': 'Blue', 'Sizes?': 'S, and XL' })
  expect(answersFrom(questions, { 'Colour?': { marked: [], typed: 'Blue but darker' }, 'Sizes?': blue }))
    .toEqual({ 'Colour?': 'Blue but darker', 'Sizes?': 'Blue' })
})

test('a question shows its choices and sends nothing until one is picked', () => {
  const input = {
    questions: [{ question: 'Which colour?', multiSelect: false, options: [{ label: 'Red', description: 'warm' }] }],
  }
  const markup = drawn({ ...bash(input), tool: 'AskUserQuestion' })

  expect(textOf(markup)).toContain('Which colour?')
  expect(textOf(markup)).toContain('Red')
  expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>(<[^>]+>)*Send answer/u)
})
