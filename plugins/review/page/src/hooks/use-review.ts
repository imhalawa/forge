import { useState } from 'react'
import { type Failure, type Shell, toFailure } from '@imhalawa/forge-web/ui'

import { DIFF_QUERY, REVIEW_QUERY } from '../domain/address'
import type { Diff, Review } from '../domain/review'

export const useReview = (shell: Shell, address: string) => {
  const review = shell.useAsk<Review>(REVIEW_QUERY, address)
  const diff = shell.useAsk<Diff>(DIFF_QUERY, address)
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()

  const change = async (name: string, input: object = {}): Promise<boolean> => {
    setIsBusy(true)
    setFailure(undefined)
    try {
      await shell.act(name, address, input)
      await Promise.all([review.reload(), diff.reload()])
      return true
    } catch (error) {
      setFailure(toFailure(error))
      return false
    } finally {
      setIsBusy(false)
    }
  }

  const problem = failure ?? review.problem ?? diff.problem
  return { review: review.value, diff: diff.value, problem, isBusy, change }
}
