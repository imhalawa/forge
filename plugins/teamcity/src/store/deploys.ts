import { type PluginContext, toProblem } from '@imhalawa/forge-sdk'

import { findCarryingThrough } from '../adapters/carrying-commits'
import { readDeploy } from '../adapters/deploy-reader'
import { changedEvents, type Deploy, isDue } from '../domain/deploy'
import { placeOf } from '../domain/deploy-address'
import type { MergedChange } from '../domain/merged-change'
import type { Settings } from '../settings'

export type Context = PluginContext<Settings>

export const DEPLOYS = 'deploys'

const linkedChange = async ({ core }: Context, address: string): Promise<Partial<Deploy>> => {
  const [link] = await core.links({ to: address, names: ['deploy.runs'] })
  if (!link) return {}
  const facts = await core.request<MergedChange>('read-change', { address: link.from }).catch(() => undefined)
  return { change: link.from, mergedAt: facts?.mergedAt }
}

export const storedDeploy = async ({ core }: Context, address: string): Promise<Deploy | undefined> => {
  const document = await core.get<Deploy>(DEPLOYS, address)
  return document?.value
}

export const refreshDeploy = async (
  context: Context,
  address: string,
  given: Partial<Deploy> = {},
): Promise<Deploy> => {
  const before = await storedDeploy(context, address)
  const known = before?.change ? before : await linkedChange(context, address)
  const change = given.change ?? known.change
  const mergedAt = given.mergedAt ?? known.mergedAt
  const base = { change, mergedAt, facts: before?.facts, kinds: before?.kinds, readAt: Date.now() }

  let deploy: Deploy
  try {
    const findCarrying = findCarryingThrough(context.core, change)
    const place = placeOf(address)
    const { facts, kinds } = await readDeploy(context.settings, place, mergedAt, findCarrying, fetch)
    deploy = { ...base, facts, kinds }
  } catch (error) {
    const { message, detail } = toProblem(error)
    deploy = { ...base, problem: detail.fix ? `${message} ${detail.fix}` : message }
  }

  const events = deploy.problem ? [] : changedEvents(address, before?.facts, deploy.facts!)
  await context.core.commit({ writes: [{ collection: DEPLOYS, key: address, value: deploy }], events })
  return deploy
}

export const currentDeploy = async (context: Context, address: string): Promise<Deploy> => {
  const stored = await storedDeploy(context, address)
  if (stored && !isDue(stored, Date.now())) return stored
  return refreshDeploy(context, address)
}
