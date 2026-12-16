import type { States } from '../../types'

export type { States }

export const UNMAPPED = 'unmapped'

export type Unmapped = (vendor: string, field: string, raw: string) => void
export type StateReader = (vendor: string, field: string, raw: unknown) => string

export const stateReader = (states: States, unmapped: Unmapped = () => undefined): StateReader => (vendor, field, raw) => {
  if (typeof raw !== 'string' || raw === '') return ''
  const meaning = states[vendor]?.[field]?.[raw]
  if (meaning === undefined) unmapped(vendor, field, raw)
  return meaning ?? UNMAPPED
}

export type Found = { vendor: string; field: string; raw: string }

export const withUnmapped = (states: States, found: readonly Found[]): States =>
  found.reduce<States>((all, { vendor, field, raw }) => (all[vendor]?.[field]?.[raw] !== undefined ? all : {
    ...all, [vendor]: { ...all[vendor], [field]: { ...all[vendor]?.[field], [raw]: UNMAPPED } },
  }), states)

export const GITHUB_ENUMS: Record<string, readonly string[]> = {
  check: ['CheckConclusionState', 'CheckStatusState', 'StatusState'],
  review: ['PullRequestReviewState', 'PullRequestReviewDecision'],
  mergeable: ['MergeableState'],
}

type Run = (argv: readonly string[]) => Promise<{ exitCode: number; stdout: string }>

const enumValues = async (run: Run, name: string): Promise<string[]> => {
  const out = await run(['gh', 'api', 'graphql', '-f', `query={ __type(name: "${name}") { enumValues { name } } }`]).catch(() => null)
  if (!out || out.exitCode !== 0) return []
  const answer = JSON.parse(out.stdout) as { data?: { __type?: { enumValues?: { name: string }[] } | null } }
  return (answer.data?.__type?.enumValues ?? []).map(value => value.name)
}

export const githubValues = async (run: Run): Promise<Found[]> =>
  (await Promise.all(Object.entries(GITHUB_ENUMS).flatMap(([field, names]) => names.map(async name =>
    (await enumValues(run, name)).map(raw => ({ vendor: 'github', field, raw })))))).flat()
