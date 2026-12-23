import { useState } from 'react'

import { act, type Failure, toFailure } from '../core-client/core-client'
import { useAsked } from './use-asked'
import { DIFF_CONTRACT, REVIEW_CONTRACT } from '../domain/plugin-needs'
import type { Diff, Review } from '../domain/review'

export const useReview = (address: string) => {
  const review = useAsked<Review>('request', { contract: REVIEW_CONTRACT, address })
  const diff = useAsked<Diff>('request', { contract: DIFF_CONTRACT, address })
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()

  const change = async (contract: string, input: object = {}): Promise<boolean> => {
    setIsBusy(true)
    setFailure(undefined)
    try {
      await act(contract, address, input)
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
