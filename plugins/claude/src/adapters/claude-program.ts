import { type Core, type PluginContext, Problem } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'

export type Doing = {
  core: Core
  settings: Settings
  run: Run
}

export type Ran = {
  exitCode: number
  output: string
  errorOutput: string
}

export type Run = (argumentList: string[], folder?: string) => Promise<Ran>

export const runnerFor = (program: string): Run => async (argumentList, folder) => {
  try {
    const process = Bun.spawn([program, ...argumentList], {
      cwd: folder,
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const output = new Response(process.stdout).text()
    const errorOutput = new Response(process.stderr).text()
    const [exitCode, printed, complained] = await Promise.all([process.exited, output, errorOutput])
    return { exitCode, output: printed, errorOutput: complained }
  } catch (error) {
    throw new Problem('refused', `${program} could not be run: ${error}`)
  }
}

export const doing = ({ core, settings }: PluginContext<Settings>): Doing => {
  const run = runnerFor(settings.program)
  return { core, settings, run }
}
