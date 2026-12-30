import { connectClient } from '@imhalawa/forge-sdk'

import { waitForAnswer, withdraw } from './adapters/prompt-wait'
import type { Hooked } from './domain/decision'

const PAUSE_MILLISECONDS = 1_000

const ask = async (): Promise<void> => {
  const hooked = JSON.parse(await Bun.stdin.text()) as Hooked
  const core = connectClient('claude-permission')
  const id = crypto.randomUUID()
  const parent = process.ppid

  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) {
    process.once(signal, () => void withdraw(core, hooked, id).finally(() => process.exit(0)))
  }
  const pause = async () => {
    await Bun.sleep(PAUSE_MILLISECONDS)
    if (process.ppid !== parent) throw new Error('Claude Code has stopped.')
  }

  const decision = await waitForAnswer(core, hooked, { id, pause })
  if (!decision) return
  const hookSpecificOutput = { hookEventName: 'PermissionRequest', decision }
  process.stdout.write(JSON.stringify({ hookSpecificOutput }))
}

const hasNobodyAtTerminal = process.env.CLAUDE_CODE_ENTRYPOINT?.startsWith('sdk-')

if (!hasNobodyAtTerminal) await ask().catch(() => undefined)
