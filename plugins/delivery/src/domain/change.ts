export type ChangeFacts = {
  state: string
  mergeable?: boolean
  missing?: string[]
  checks?: { state: string }[]
  reviews?: { state: string }[]
  openThreads?: number
}

export const commentCounts = ({ reviews = [], openThreads = 0 }: ChangeFacts) => ({
  reviews: reviews.filter(review => review.state === 'changes').length,
  reviewComments: openThreads,
})
