import { creditsAi, Problem } from '@imhalawa/forge-sdk'

export const checkDescription = (...texts: (string | undefined)[]): void => {
  const isCredited = texts.some(text => text !== undefined && creditsAi(text))
  if (isCredited) throw new Problem('refused', 'Remove the text that credits an AI, then try again.')
}
