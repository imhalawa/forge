import {
  CheckmarkSquareFilled, CommentRegular, DocumentAddRegular, DocumentDismissRegular, DocumentEditRegular,
} from '@fluentui/react-icons'

import { Counts } from '../atoms/counts'
import { PathName } from '../atoms/path-name'
import type { ReviewComment, ReviewFile } from '../library/types'

const STATE_ICONS: Record<string, typeof DocumentEditRegular> = {
  added: DocumentAddRegular,
  deleted: DocumentDismissRegular,
}

type Props = {
  files: ReviewFile[]
  comments: ReviewComment[]
  shown?: string
  onPick: (path: string) => void
}

export const FileList = ({ files, comments, shown, onPick }: Props) => (
  <div className="file-list">
    {files.map(file => {
      const Icon = file.isStaged ? CheckmarkSquareFilled : STATE_ICONS[file.state] ?? DocumentEditRegular
      const amount = comments.filter(comment => comment.path === file.path).length
      return (
        <button key={file.path} type="button" className="list-row" aria-current={file.path === shown}
          onClick={() => onPick(file.path)}>
          <Icon className={file.isStaged ? 'staged' : undefined} fontSize={20}
            aria-label={file.isStaged ? 'Staged' : file.state} />
          <span className="file-name"><PathName text={file.path} /></span>
          {amount > 0 && (
            <span className="count" aria-label={`${amount} comments`}>
              <CommentRegular fontSize={16} aria-hidden="true" />{amount}
            </span>
          )}
          <Counts additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
        </button>
      )
    })}
  </div>
)
