import { Tree, TreeItem, TreeItemLayout } from '@fluentui/react-components'
import { CheckmarkSquareFilled, CommentRegular, DocumentAddRegular, DocumentDismissRegular, DocumentEditRegular, FolderRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { WebFile } from '../../types'
import { Counts, splitPath } from './file-diff'

const STATUS_ICONS = { added: DocumentAddRegular, modified: DocumentEditRegular, deleted: DocumentDismissRegular, renamed: DocumentEditRegular } as const

export const FileTree = ({ files, onPick }: { files: WebFile[]; onPick: (path: string) => void }) => {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const folders = [...new Set(files.map(file => splitPath(file.path).folder))]
  const leaf = (file: WebFile) => {
    const StatusIcon = file.staged === 'all' ? CheckmarkSquareFilled : STATUS_ICONS[file.status]
    return (
      <TreeItem key={file.path} itemType="leaf" value={file.path} onClick={() => onPick(file.path)}>
        <TreeItemLayout
          iconBefore={<StatusIcon className={file.staged === 'all' ? 'staged' : undefined} aria-label={file.staged === 'all' ? 'Staged' : file.status} />}
          aside={<>{file.comments.length > 0 && <span className="said" aria-label={`${file.comments.length} comments`}><CommentRegular fontSize={16} />{file.comments.length}</span>}<Counts file={file} /></>}
        >{splitPath(file.path).name}</TreeItemLayout>
      </TreeItem>
    )
  }
  const inFolder = (folder: string) => files.filter(file => splitPath(file.path).folder === folder).map(leaf)
  return (
    <Tree
      size="small" aria-label="Changed files" openItems={folders.filter(folder => !closed.has(folder))}
      onOpenChange={(_event, data) => setClosed(before => {
        const after = new Set(before)
        if (data.open) after.delete(String(data.value))
        else after.add(String(data.value))
        return after
      })}
    >
      {folders.map(folder => (folder === '' ? inFolder(folder) : (
        <TreeItem key={folder} itemType="branch" value={folder}>
          <TreeItemLayout iconBefore={<FolderRegular />}>{folder.slice(0, -1)}</TreeItemLayout>
          <Tree>{inFolder(folder)}</Tree>
        </TreeItem>
      )))}
    </Tree>
  )
}
