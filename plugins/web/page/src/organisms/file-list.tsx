import {
  ArrowExpandAllRegular, ArrowCollapseAllRegular, BotSparkleRegular, CheckmarkSquareFilled, CommentRegular,
  DocumentAddRegular, DocumentDismissRegular, DocumentEditRegular,
} from '@fluentui/react-icons'
import { useState } from 'react'

import { Counts } from '../atoms/counts'
import { PathName } from '../atoms/path-name'
import { Tool } from '../atoms/tool'
import type { ReviewComment, ReviewFile } from '../domain/review'

const STATE_ICONS: Record<string, typeof DocumentEditRegular> = {
  added: DocumentAddRegular,
  deleted: DocumentDismissRegular,
}

type Props = {
  files: ReviewFile[]
  comments: ReviewComment[]
  shown?: string
  onPick: (path: string) => void
  onFoldAll: (isOpen: boolean) => void
}

type RowProps = { file: ReviewFile; comments: ReviewComment[]; isShown: boolean; onPick: () => void }

const FileRow = ({ file, comments, isShown, onPick }: RowProps) => {
  const Icon = file.isStaged ? CheckmarkSquareFilled : STATE_ICONS[file.state] ?? DocumentEditRegular
  const Mark = comments.some(comment => comment.isSuggested) ? BotSparkleRegular : CommentRegular
  const cut = file.path.lastIndexOf('/')
  return (
    <button type="button" className="list-row" aria-current={isShown} title={file.path} onClick={onPick}>
      <Icon className={file.isStaged ? 'staged' : undefined} fontSize={16}
        aria-label={file.isStaged ? 'Staged' : file.state} />
      <span className="file-name cut">
        <span className="cut">{file.path.slice(cut + 1)}</span>
        {cut > 0 && <span className="muted"><PathName text={file.path.slice(0, cut)} /></span>}
      </span>
      {comments.length > 0 && (
        <span className="count" aria-label={`${comments.length} comments`}>
          <Mark fontSize={16} aria-hidden="true" />{comments.length}
        </span>
      )}
      <Counts additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
    </button>
  )
}

export const FileList = ({ files, comments, shown, onPick, onFoldAll }: Props) => {
  const [filter, setFilter] = useState('')
  const found = files.filter(file => file.path.toLowerCase().includes(filter.trim().toLowerCase()))

  return (
    <div className="file-list">
      <div className="file-tools">
        <input type="search" className="field" placeholder="Filter files" aria-label="Filter files" value={filter}
          onChange={event => setFilter(event.target.value)} />
        <Tool icon={<ArrowExpandAllRegular />} label="Open all files" onPress={() => onFoldAll(true)} />
        <Tool icon={<ArrowCollapseAllRegular />} label="Fold all files" onPress={() => onFoldAll(false)} />
      </div>
      {found.map(file => (
        <FileRow key={file.path} file={file} isShown={file.path === shown} onPick={() => onPick(file.path)}
          comments={comments.filter(comment => comment.path === file.path)} />
      ))}
      {found.length === 0 && <p className="muted">No file matches.</p>}
    </div>
  )
}
