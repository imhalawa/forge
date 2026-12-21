import { EMOJI } from '../kit'

export const autoFixIcon = (isOn: boolean): string => `${EMOJI.agent} ${isOn ? EMOJI.watching : EMOJI.asleep}`

type Words = readonly (readonly [RegExp, string])[]

const swap = (words: Words) => (text: string): string => {
  const found = words.find(([pattern]) => pattern.test(text))
  return found ? text.replace(found[0], found[1]) : text
}

export const commentsTitle = swap([
  [/^(\d+) open comments?$/, `${EMOJI.comment} $1`],
  [/^No open comments$/, `${EMOJI.comment} 0`],
  [/^(\d+) resolved or outdated$/, `${EMOJI.comment} $1`],
])

export const countIcons = swap([
  [/^(\d+) resolved or outdated$/, `${EMOJI.done} $1`],
  [/^outdated$/, EMOJI.outdated],
  [/^(\d+) of (\d+) merged$/, `${EMOJI.pr} $1/$2`],
  [/^(\d+) of (\d+)( done| rules)?$/, '$1/$2'],
  [/^(\d+) pull requests$/, `${EMOJI.pr} $1`],
  [/^no pull request$/, `${EMOJI.pr} 0`],
])

export const stepIcons = swap([[/^(passed|running|queued|failed|waiting for you|not started) ?/, '']])

export const noteIcons = swap([
  [/^Skipped$/, EMOJI.skipped],
  [/^Merges after (.+) is in (\S+)$/, `${EMOJI.waits} $1 ${EMOJI.deploy} $2`],
  [/^Held: /, `${EMOJI.held} `],
])

export const statusIcons = swap([
  [/^Waiting on /, `${EMOJI.reviewer} `],
  [/^Closed$/, EMOJI.closed],
  [/^Draft$/, EMOJI.draft],
])
