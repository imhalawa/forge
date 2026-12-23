import { connectClient } from '../../../packages/sdk/src'

import { replyTo } from './mcp-protocol'

const core = connectClient('claude-mcp')

const answer = async (line: string): Promise<void> => {
  const reply = await replyTo(core, line)
  if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`)
}

for await (const line of console) {
  if (line.trim()) void answer(line)
}
