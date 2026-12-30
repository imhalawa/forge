import { render } from 'pele'
import { useMemo } from 'react'

const drawn = (flow: string): string | undefined => {
  try {
    return render(flow).svg
  } catch {
    return undefined
  }
}

export const Flowchart = ({ flow }: { flow: string }) => {
  const svg = useMemo(() => drawn(flow), [flow])
  if (!svg) return <pre className="review-flow">{flow}</pre>
  return (
    <div className="review-flow" role="img" aria-label="Flowchart of how it works now"
      dangerouslySetInnerHTML={{ __html: svg }} />
  )
}
