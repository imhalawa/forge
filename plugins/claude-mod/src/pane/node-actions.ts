import type { EngineInterface } from 'claude-code'

import { callCore } from '../adapters/core-client'
import { readTree } from './follow-core'
import { isWebUrl, type NodeAction } from '../domain/tree-rows'

const YES = 'Yes'
const NO = 'No'

async function openUrl($: EngineInterface, url: string): Promise<void> {
  const { exitCode } = await $.process.run(['open', url])
  if (exitCode !== 0) $.ui.toast(`Could not open the browser. Open this link yourself: ${url}`)
}

async function toastProblem($: EngineInterface, work: () => Promise<void>): Promise<void> {
  try {
    await work()
  } catch (error) {
    $.ui.toast(error instanceof Error ? error.message : String(error))
  }
}

export function openWeb($: EngineInterface, about?: string): Promise<void> {
  return toastProblem($, async () => {
    const input = about ? { about } : {}
    const { url } = await callCore<{ url: string }>($, 'web.link', input)
    if (isWebUrl(url)) await openUrl($, url)
  })
}

export function openLink($: EngineInterface, url: string): Promise<void> {
  return toastProblem($, async () => {
    if (isWebUrl(url)) await openUrl($, url)
  })
}

export function runAction($: EngineInterface, address: string, action: NodeAction): Promise<void> {
  if ('open' in action) return openWeb($, action.open)
  return toastProblem($, async () => {
    if (action.confirm && (await $.ui.ask(action.confirm, [YES, NO])) !== YES) return

    const answer = await callCore<{ url?: string } | undefined>($, 'request', {
      name: action.command,
      address: action.address ?? address,
      input: action.input,
      commandId: crypto.randomUUID(),
    })
    if (isWebUrl(answer?.url)) await openUrl($, answer.url)
    await readTree($)
  })
}
