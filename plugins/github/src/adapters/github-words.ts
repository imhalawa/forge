import { rawCheckWord, type View } from './pull-request-view'
import type { Meanings } from '../domain/merge-rules'
import type { States } from '../settings'

export const meaningOf = (states: States, field: string, word: string | undefined): string | undefined =>
  word ? states[field]?.[word] : ''

export const meaningsOf = (view: View, states: States): Meanings => ({
  review: meaningOf(states, 'review', view.reviewDecision) ?? '',
  mergeable: meaningOf(states, 'mergeable', view.mergeable) ?? '',
  mergeState: meaningOf(states, 'mergeState', view.mergeStateStatus) ?? '',
  unknownWords: unknownWordsOf(view, states),
})

const unknownWordsOf = (view: View, states: States): string[] => {
  const words: [string, string | undefined][] = [
    ...(view.statusCheckRollup ?? []).map((check): [string, string | undefined] => ['check', rawCheckWord(check)]),
    ['review', view.reviewDecision],
    ['mergeable', view.mergeable],
    ['mergeState', view.mergeStateStatus],
  ]
  const unknown = words.filter(([field, word]) => meaningOf(states, field, word) === undefined)
  return [...new Set(unknown.map(([, word]) => word!))]
}
