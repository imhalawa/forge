import { creditsAi, Problem } from '@imhalawa/forge-sdk'

export const checkMessage = (message: string, key?: string): void => {
  const [subject = ''] = message.split('\n')
  if (!subject.trim()) throw new Problem('refused', 'The commit message needs a subject line.')

  if (key && !subject.startsWith(`${key} `) && !subject.startsWith(`${key}:`)) {
    throw new Problem('refused', `The subject must start with ${key}.`)
  }
  if (creditsAi(message)) throw new Problem('refused', 'Remove the text that credits an AI, then commit.')
}
