import { NERD_ICONS } from '../kit'

export const autoFixIcon = (isOn: boolean): string => `${NERD_ICONS.fix}  ${isOn ? NERD_ICONS.on : NERD_ICONS.off}`

type Words = readonly (readonly [RegExp, string])[]

const swap = (words: Words) => (text: string): string => {
  const found = words.find(([pattern]) => pattern.test(text))
  return found ? text.replace(found[0], found[1]) : text
}

export const commentsTitle = swap([
  [/^(\d+) open comments?$/, `${NERD_ICONS.comment}  $1`],
  [/^No open comments$/, `${NERD_ICONS.comment}  0`],
  [/^(\d+) resolved or outdated$/, `${NERD_ICONS.comment}  $1`],
])

export const countIcons = swap([
  [/^(\d+) resolved or outdated$/, `${NERD_ICONS.done}  $1`],
  [/^outdated$/, NERD_ICONS.outdated],
  [/^(\d+) of (\d+) merged$/, `${NERD_ICONS.pr}  $1/$2`],
  [/^(\d+) of (\d+)( done| rules)?$/, '$1/$2'],
  [/^(\d+) pull requests$/, `${NERD_ICONS.pr}  $1`],
  [/^no pull request$/, `${NERD_ICONS.pr}  0`],
])

export const stepIcons = swap([[/^(passed|running|queued|failed|waiting for you|not started) ?/, '']])

export const noteIcons = swap([
  [/^Skipped$/, NERD_ICONS.skipped],
  [/^Merges after (.+) is in (\S+)$/, `${NERD_ICONS.waits}  $1 ${NERD_ICONS.deploy}  $2`],
  [/^Held: /, `${NERD_ICONS.held}  `],
])

export const statusIcons = swap([
  [/^Waiting on /, `${NERD_ICONS.reviewer}  `],
  [/^Closed$/, NERD_ICONS.closed],
  [/^Draft$/, NERD_ICONS.draft],
])
