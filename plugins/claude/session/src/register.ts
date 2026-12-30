import type { Register } from 'claude-code'

import { turnEnd } from './domain/turn-end'
import { deliver, giveBack, handedOver, handOver, wasRead } from './jobs/deliver-messages'
import { newRules } from './jobs/add-coding-rules'
import { nestStarted } from './jobs/nest-started-session'
import { reportCommands, wrote, wroteAll, wroteRest } from './jobs/report-live'
import { isInTurn, report, reportAgain, spent, stateNow, turnRuns } from './jobs/report-state'
import { publishToolUsed, reporterFor } from './jobs/report-tool-use'
import { withdrawAll, withdrawRun } from './jobs/withdraw-prompts'

const DELIVER_MILLISECONDS = 1_500
const HEARTBEAT_MILLISECONDS = 15_000
const WAITS_ON_YOU: readonly string[] = ['permission_prompt', 'elicitation_dialog']
const QUESTION_TOOL = 'AskUserQuestion'
const WRITING_TOOLS: readonly string[] = ['Write', 'Edit', 'MultiEdit']

let timers: (() => void)[] = []

export const register: Register = on => {
  on('session.start', ($, event, next) => {
    for (const cancel of timers) cancel()

    const delivering = $.clock.every(DELIVER_MILLISECONDS, () => {
      void deliver($).catch(() => undefined)
    })
    const beating = $.clock.every(HEARTBEAT_MILLISECONDS, () => reportAgain($))
    timers = [() => delivering.cancel(), () => beating.cancel()]

    reportAgain($)
    void reportCommands($).catch(() => undefined)
    return next(event)
  })

  on('prompt.submit', async ($, event, next) => {
    const answer = await next(event)
    if (!('drop' in answer) || !answer.drop) report($, 'working')
    return answer
  })

  on('turn.start', ($, event, next) => {
    if (event.agentId === undefined) {
      turnRuns(event.turnId)
      report($, 'working')
    }
    return next(event)
  })

  on('turn.step', async function* ($, event, next) {
    const handed = event.agentId === undefined ? handedOver() : []
    if (event.agentId === undefined) wroteAll($)
    const stream = next(event)
    for await (const chunk of stream) {
      if (event.agentId === undefined && chunk.kind === 'text') wrote($, chunk.text)
      yield chunk
    }
    const response = await stream.result
    if (event.agentId === undefined) wroteRest($)
    if (response.stopReason !== null) wasRead(handed)
    return response
  })

  on('turn.complete', ($, event, next) => {
    const { usage } = event
    if (usage) {
      spent(usage.input_tokens + usage.output_tokens + usage.cache_read_input_tokens
        + usage.cache_creation_input_tokens)
    }
    if (event.agentId === undefined) {
      turnRuns()
      wroteAll($)
      giveBack()
      void withdrawAll($).catch(() => undefined)
      const { state, note } = turnEnd(event.reason, event.answer)
      report($, state, note)
    }
    return next(event)
  })

  on('classic.SessionStart', ($, event, next) => {
    const isAnotherChat = event.source === 'clear' || event.source === 'resume'
    if (isAnotherChat && stateNow() === 'waiting' && !isInTurn()) report($, 'idle')
    return next(event)
  })

  on('classic.Notification', ($, event, next) => {
    const isWaiting = WAITS_ON_YOU.includes(event.notification_type)
    if (isWaiting && stateNow() === 'working') report($, 'waiting', event.message)
    return next(event)
  })

  on('tool.run', ($, event, next) => {
    void withdrawRun($, event as unknown as Record<string, unknown>).catch(() => undefined)
    if (stateNow() === 'waiting' && isInTurn()) report($, 'working')
    return next(event)
  })

  on('tool.call', async ($, event, next) => {
    const call = event as unknown as Record<string, unknown>
    const tool = String(call.tool)
    if (tool === QUESTION_TOOL && stateNow() === 'working') report($, 'waiting', 'Claude is asking you a question.')

    const path = WRITING_TOOLS.includes(tool) ? String(call.file_path ?? '') : ''
    const content = typeof call.content === 'string' ? call.content : undefined
    const rules = path ? await newRules($, path, content).catch(() => undefined) : undefined

    const command = await reporterFor($, call).catch(() => undefined)
    const rewritten = command ? ({ ...event, command } as never) : event
    const startedAt = Date.now()
    const result = await next(rewritten)

    if (stateNow() === 'waiting' && isInTurn()) report($, 'working')
    if (result.deny === undefined) {
      const used = { call: command ? { ...call, command } : call, output: result.text, startedAt }
      void publishToolUsed($, used).catch(() => undefined)
      void nestStarted($, tool, result.text).catch(() => undefined)
    }

    if (result.deny !== undefined) return result

    const isOwnLoop = event.agentId === undefined
    const said = isOwnLoop ? await handOver($).catch(() => undefined) : undefined
    const added = [rules, said].filter(text => text !== undefined)
    if (added.length === 0) return result
    return { ...result, context: [...(result.context ?? []), ...added] }
  })
}
