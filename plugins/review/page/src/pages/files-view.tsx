import { useEffect } from 'react'
import { type ViewProps } from '@imhalawa/forge-web/ui'

import { REVIEW_QUERY } from '../domain/address'
import { inReadingOrder } from '../domain/reading-order'
import type { Folding, Picking, Review, Shown } from '../domain/review'
import { FileList } from '../organisms/file-list'

const FilesView = ({ shell, address = '' }: ViewProps) => {
  const review = shell.useAsk<Review>(REVIEW_QUERY, address).value
  const { files } = inReadingOrder(review?.files ?? [], review?.summary)
  const [shown] = shell.useContext<Shown>('review:shown')
  const [pick, setPick] = shell.useContext<Picking>('review:pick')
  const [fold, setFold] = shell.useContext<Folding>('review:fold')
  const [isFlat, setIsFlat] = shell.useKept('files-flat', false)
  useEffect(() => shell.title(`Changed files (${files.length})`), [shell, files.length])

  return (
    <div className="review-files">
      <nav aria-label="Changed files">
        <FileList files={files} comments={review?.comments ?? []} isFlat={isFlat} onFlat={setIsFlat}
          shown={shown?.address === address ? shown.path : files[0]?.path}
          onPick={path => setPick({ address, path, at: (pick?.at ?? 0) + 1 })}
          onFoldAll={isOpen => setFold({ address, isOpen, at: (fold?.at ?? 0) + 1 })} />
      </nav>
    </div>
  )
}

export default FilesView
