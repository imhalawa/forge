import { holdOf } from './hold'
import { nameOf, type Part, partsOf } from './part'
import type { Lane, Run } from './run'

type Question = {
  id: string
  text: string
  choices: { label: string }[]
  part: string
}

export const MERGE = 'Merge'
const ANSWERED_MARK = ' answered: '

const askedBy = (part: Part, run: Run): { text: string; options: string[] } | undefined => {
  const name = nameOf(part, run.key)
  const { state, finding } = part.lane ?? {}

  if (state === 'call' && !holdOf(part, run)) return { text: `${name} is ready to merge. Merge it?`, options: [MERGE] }
  if (state !== 'stopped') return undefined

  const text = finding ? `${name} stopped: ${finding.summary}` : `${name} stopped and needs your answer.`
  return { text, options: finding?.options ?? [] }
}

const questionOf = (part: Part, run: Run): Question | undefined => {
  const asked = askedBy(part, run)
  if (!asked) return undefined

  const id = `${part.pr}:${part.lane?.state}:${Bun.hash(asked.text)}`
  const choices = asked.options.map(label => ({ label }))
  return { id, text: asked.text, choices, part: part.pr }
}

export const answerNote = (id: string, answer: string): string => `${id}${ANSWERED_MARK}${answer}`

const isAnswered = (lane: Lane | undefined, id: string): boolean =>
  (lane?.notes ?? []).some(note => note.kind === 'question' && note.text.startsWith(`${id}${ANSWERED_MARK}`))

const questionsFor = (run: Run): { question: Question; isAnswered: boolean }[] =>
  partsOf(run.record).flatMap(part => {
    const question = questionOf(part, run)
    return question ? [{ question, isAnswered: isAnswered(part.lane, question.id) }] : []
  })

export const openQuestions = (run: Run): Question[] =>
  questionsFor(run)
    .filter(found => !found.isAnswered)
    .map(found => found.question)

export const answeredParts = (run: Run): Set<string> => {
  const answered = questionsFor(run).filter(found => found.isAnswered)
  return new Set(answered.map(found => found.question.part))
}
