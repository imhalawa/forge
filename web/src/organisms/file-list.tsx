import { CheckmarkSquareFilled, CommentRegular, DocumentAddRegular, DocumentDismissRegular, DocumentEditRegular } from '@fluentui/react-icons'

import type { WebFile } from '../../../types'
import { Counts } from '../atoms/counts'
import { PathName } from '../atoms/path-name'
import { splitPath } from './file-diff'

const STATUS_ICONS = { added: DocumentAddRegular, modified: DocumentEditRegular, deleted: DocumentDismissRegular, renamed: DocumentEditRegular } as const
const SHOWN_FOLDERS = 2

const shortFolder = (folder: string): string => {
  const parts = folder.split('/').filter(Boolean)
  return parts.length > SHOWN_FOLDERS ? `…/${parts.slice(-SHOWN_FOLDERS).join('/')}` : parts.join('/')
}

const FileRow = ({ file, isShown, onPick }: { file: WebFile; isShown: boolean; onPick: (path: string) => void }) => {
  const isStaged = file.staged === 'all'
  const StatusIcon = isStaged ? CheckmarkSquareFilled : STATUS_ICONS[file.status]
  return (
    <button type="button" className="list-row" aria-current={isShown} onClick={() => onPick(file.path)}>
      <StatusIcon className={isStaged ? 'staged' : undefined} fontSize={20} aria-label={isStaged ? 'Staged' : file.status} />
      <span className="list-text"><PathName text={splitPath(file.path).name} /></span>
      {file.comments.length > 0 && <span className="status" aria-label={`${file.comments.length} comments`}><CommentRegular fontSize={16} />{file.comments.length}</span>}
      <Counts {...file} />
    </button>
  )
}

export const inFolders = (files: WebFile[]): WebFile[] => [...new Set(files.map(file => splitPath(file.path).folder))].sort((one, other) => Number(one === '') - Number(other === '')).flatMap(folder => files.filter(file => splitPath(file.path).folder === folder))

export const FileList = ({ files, shown, onPick }: { files: WebFile[]; shown?: string; onPick: (path: string) => void }) => (
  <>{inFolders(files).map((file, index, all) => {
    const { folder } = splitPath(file.path)
    const isFirst = index === 0 || splitPath(all[index - 1]!.path).folder !== folder
    return (
      <div key={file.path}>
        {isFirst && <p className="list-head muted" title={folder || undefined}><PathName text={shortFolder(folder) || 'Top folder'} /></p>}
        <FileRow file={file} isShown={file.path === shown} onPick={onPick} />
      </div>
    )
  })}</>
)
