import { Problem } from '@imhalawa/forge-sdk'

const AI_NAMES = '(claude|anthropic|copilot|codex|openai|chatgpt|gemini|cursor)'
const AI_CREDIT = new RegExp(
  [
    `co-authored-by:[^\\n]*${AI_NAMES}`,
    `generated (with|by|using) \\[?(${AI_NAMES}|an? ai\\b)`,
    'noreply@anthropic\\.com',
    'claude-session:',
    '🤖',
  ].join('|'),
  'iu',
)

export const checkMessage = (message: string, key?: string): void => {
  const [subject = ''] = message.split('\n')
  if (!subject.trim()) throw new Problem('refused', 'A commit needs a subject.')

  if (key && !subject.startsWith(`${key} `) && !subject.startsWith(`${key}:`)) {
    throw new Problem('refused', `The subject must start with ${key}.`)
  }
  if (AI_CREDIT.test(message)) throw new Problem('refused', 'Remove the text that credits an AI, then commit.')
}
