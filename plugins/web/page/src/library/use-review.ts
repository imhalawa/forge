import { useState } from 'react'

import { act, type Failure, toFailure } from './api'
import { useAsked } from './live'
import { DIFF_CONTRACT, REVIEW_CONTRACT } from './plugin-needs'
import type { Diff, Review } from './types'

export const useReview = (reviewAddress: string, codeAddress: string) => {
  const review = useAsked<Review>('request', { contract: REVIEW_CONTRACT, address: reviewAddress })
  const diff = useAsked<Diff>('request', { contract: DIFF_CONTRACT, address: codeAddress })
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()

  const change = async (contract: string, input: object = {}): Promise<boolean> => {
    const address = contract.startsWith('code.') ? codeAddress : reviewAddress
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
