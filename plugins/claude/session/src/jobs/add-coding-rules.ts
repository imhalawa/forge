import type { EngineInterface } from 'claude-code'

import { ask } from '../adapters/core-client'

type Rule = { title: string; text: string }
type Answered = { value?: { rules: Rule[] } }

const passedOn = new Set<string>()

export async function newRules($: EngineInterface, path: string, content?: string): Promise<string | undefined> {
  const input = { path, ...(content ? { content } : {}) }
  const answers = await ask<Answered[]>($, 'read-coding-rules', { input, everyone: true })

  const rules = answers.flatMap(answer => answer.value?.rules ?? [])
  const fresh = rules.filter(rule => !passedOn.has(rule.title))
  if (fresh.length === 0) return undefined

  for (const rule of fresh) passedOn.add(rule.title)
  const text = fresh.map(rule => `${rule.title}\n${rule.text}`).join('\n\n')
  return `Coding rules for ${path}. Follow them in this edit and all later edits:\n\n${text}`
}
