import { Problem } from '../../../packages/sdk/src'
import { headCommit } from './branches'
import { git } from './git'
import { hasStaged, readStatus } from './status'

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

export const commitStaged = async (folder: string, message: string, key?: string) => {
  checkMessage(message, key)

  const status = await readStatus(folder)
  if (!status.some(hasStaged)) throw new Problem('refused', 'Nothing is staged, so there is nothing to commit.')

  await git(folder, ['commit', '-m', message])
  return { commit: await headCommit(folder) }
}
