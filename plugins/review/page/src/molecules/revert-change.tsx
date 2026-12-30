import { ArrowUndoRegular } from '@fluentui/react-icons'
import { Tool } from '@imhalawa/forge-web/ui'

import { type Hunk, hunksOf, linesOf } from '../domain/revert'
import type { DiffFile, FileActions } from '../domain/review'
import type { Zone } from '../hooks/use-view-zones'

type Props = {
  file?: DiffFile
  isDisabled: boolean
  revert: FileActions['revert']
}

const PARTLY = 'Partly staged: stage or unstage all of it to revert'

export const RevertFile = ({ file, isDisabled, revert }: Props) => {
  const isPartly = file !== undefined && file.isStaged === undefined
  const label = isPartly ? PARTLY : 'Revert this file'

  return (
    <Tool icon={<ArrowUndoRegular />} label={label} isDisabled={isDisabled || !file || isPartly}
      onPress={() => void revert(file!)} />
  )
}

const RevertHunk = ({ file, isDisabled, revert, hunk }: Props & { file: DiffFile; hunk: Hunk }) => (
  <div className="revert">
    <Tool icon={<ArrowUndoRegular />} label={`Revert this change, ${linesOf(hunk)}`} text="Revert change"
      isDisabled={isDisabled} onPress={() => void revert(file, hunk)} />
  </div>
)

export const revertZones = ({ file, isDisabled, revert }: Props): Zone[] => {
  if (file?.state !== 'changed' || file.isStaged === undefined || !file.patch) return []

  return hunksOf(file.patch).map(hunk => ({
    key: `revert:${hunk.range}`,
    side: 'new',
    line: hunk.after,
    node: <RevertHunk file={file} hunk={hunk} isDisabled={isDisabled} revert={revert} />,
  }))
}
