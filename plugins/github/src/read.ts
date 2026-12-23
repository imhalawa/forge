import type { PullRequestPlace } from './address'
import { type Gh, ghJson } from './gh'
import { missingOf, type Threads } from './missing'
import type { ChangeFacts, States } from './types'
import { factsOfView, meaningsOf, type View, VIEW_FIELDS } from './view'

const THREADS_QUERY = `query($owner:String!,$name:String!,$number:Int!){
  repository(owner:$owner,name:$name){pullRequest(number:$number){
    reviewThreads(first:100){pageInfo{hasNextPage} nodes{isResolved isOutdated}}
  }}
}`

type ThreadsAnswer = {
  data?: {
    repository?: {
      pullRequest?: {
        reviewThreads?: {
          pageInfo: { hasNextPage: boolean }
          nodes: { isResolved: boolean; isOutdated: boolean }[]
        }
      }
    }
  }
}

export const graphqlArguments = (query: string, { repository, number }: PullRequestPlace): string[] => {
  const [owner, name] = repository.split('/')
  const variables = ['-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `number=${number}`]
  return ['api', 'graphql', '-f', `query=${query}`, ...variables]
}

const readThreads = async (gh: Gh, place: PullRequestPlace): Promise<Threads | undefined> => {
  const args = graphqlArguments(THREADS_QUERY, place)
  const answer = await ghJson<ThreadsAnswer>(gh, args).catch(() => undefined)
  const threads = answer?.data?.repository?.pullRequest?.reviewThreads
  if (!threads) return undefined

  const unresolved = threads.nodes.filter(thread => !thread.isResolved)
  const open = unresolved.filter(thread => !thread.isOutdated)
  return { open: open.length, unresolved: unresolved.length, isCut: threads.pageInfo.hasNextPage }
}

export type RepositoryRules = {
  defaultBranchRef: { name: string }
  viewerDefaultMergeMethod: string
}

export const readRepository = (gh: Gh, repository: string): Promise<RepositoryRules> =>
  ghJson<RepositoryRules>(gh, ['repo', 'view', repository, '--json', 'defaultBranchRef,viewerDefaultMergeMethod'])

export const readFacts = async (
  gh: Gh,
  place: PullRequestPlace,
  states: States,
): Promise<ChangeFacts> => {
  const view = await ghJson<View>(gh, ['pr', 'view', place.url, '--json', VIEW_FIELDS])
  const facts = factsOfView(view, place.repository, states)
  if (facts.state !== 'open') return facts

  const threads = await readThreads(gh, place)
  const repository = await readRepository(gh, place.repository)
  const defaultBranch = repository.defaultBranchRef.name
  const missing = missingOf(facts, { meanings: meaningsOf(view, states), threads, defaultBranch })

  return {
    ...facts,
    ...(threads ? { openThreads: threads.open } : {}),
    mergeable: missing.length === 0,
    missing,
  }
}
