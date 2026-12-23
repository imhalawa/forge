import type { PullRequestPlace } from '../domain/pull-request-address'
import { type Gh, ghJson } from './gh-program'
import { graphqlArguments } from './pull-request-reader'

type Node = {
  id: string
  author?: { login?: string } | null
  body?: string
  url?: string
  createdAt?: string
  submittedAt?: string
}

type Thread = {
  isResolved: boolean
  path?: string
  line?: number | null
  comments: { nodes: Node[] }
}

type Answer = {
  data: {
    repository: {
      pullRequest: {
        reviewThreads: { nodes: Thread[] }
        comments: { nodes: Node[] }
        reviews: { nodes: Node[] }
      }
    }
  }
}

const COMMENTS_QUERY = `query($owner:String!,$name:String!,$number:Int!){
  repository(owner:$owner,name:$name){pullRequest(number:$number){
    reviewThreads(last:100){nodes{isResolved path line comments(last:50){
      nodes{id author{login} body url createdAt}
    }}}
    comments(last:100){nodes{id author{login} body url createdAt}}
    reviews(last:100){nodes{id author{login} body url submittedAt}}
  }}
}`

const commentOf = (node: Node) => ({
  id: node.id,
  by: node.author?.login ?? 'deleted user',
  text: node.body ?? '',
  at: node.submittedAt ?? node.createdAt ?? '',
  ...(node.url ? { url: node.url } : {}),
})

const inThread = (thread: Thread) =>
  thread.comments.nodes.map(node => ({
    ...commentOf(node),
    ...(thread.path ? { file: thread.path } : {}),
    ...(typeof thread.line === 'number' ? { line: thread.line } : {}),
    isResolved: thread.isResolved,
  }))

const commentsOf = (answer: Answer, after = '') => {
  const { reviewThreads, comments, reviews } = answer.data.repository.pullRequest
  const written = reviews.nodes.filter(review => review.body)
  const all = [
    ...reviewThreads.nodes.flatMap(inThread),
    ...comments.nodes.map(commentOf),
    ...written.map(commentOf),
  ]
  const newer = all.filter(comment => comment.at > after)
  return { comments: newer.sort((first, second) => first.at.localeCompare(second.at)) }
}

export const readComments = async (gh: Gh, place: PullRequestPlace, after?: string) => {
  const args = graphqlArguments(COMMENTS_QUERY, place)
  const answer = await ghJson<Answer>(gh, args)
  return commentsOf(answer, after)
}
