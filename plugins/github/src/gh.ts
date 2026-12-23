import { Problem } from '../../../packages/sdk/src'
import type { Settings } from './types'

const TOOL_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'

export type Gh = (args: string[]) => Promise<string>

export const ghOf = ({ program, host }: Settings): Gh => async args => {
  const path = `${TOOL_PATH}:${process.env.PATH ?? ''}`
  const env = { ...process.env, PATH: path, GH_HOST: host }
  const child = Bun.spawn([program, ...args], { env, stdout: 'pipe', stderr: 'pipe' })

  const output = new Response(child.stdout).text()
  const complaint = new Response(child.stderr).text()
  const [stdout, stderr] = await Promise.all([output, complaint])

  const exitCode = await child.exited
  if (exitCode === 0) return stdout

  const [firstLine] = stderr.trim().split('\n')
  const message = firstLine || `gh ended with code ${exitCode}.`
  throw new Problem('failed', message, { fix: 'Check that gh is installed and signed in: gh auth status' })
}

export const ghJson = async <Value>(gh: Gh, args: string[]): Promise<Value> => {
  const text = await gh(args)
  return JSON.parse(text) as Value
}
