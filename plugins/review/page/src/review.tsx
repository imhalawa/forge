import type { ViewProps } from '@imhalawa/forge-web/ui'
import { useEffect, useState } from 'react'

import ReviewPage from './pages/review-page'

const useEditorStyle = (): boolean => {
  const [isStyled, setIsStyled] = useState(false)
  useEffect(() => {
    const done = () => setIsStyled(true)
    const href = new URL('./review.css', import.meta.url).href
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: done, onerror: done })
    document.head.prepend(link)
    return () => link.remove()
  }, [])
  return isStyled
}

const Review = (props: ViewProps) => (useEditorStyle() ? <ReviewPage {...props} /> : null)

export default Review
