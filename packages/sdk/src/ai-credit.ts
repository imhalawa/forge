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

export const creditsAi = (text: string): boolean => AI_CREDIT.test(text)
