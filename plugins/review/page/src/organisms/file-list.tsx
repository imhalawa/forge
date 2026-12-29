import {
  Accordion, AccordionHeader, AccordionItem, AccordionPanel, Badge, SearchBox, Tree, TreeItem, TreeItemLayout,
} from '@fluentui/react-components'
import {
  ArrowExpandAllRegular, ArrowCollapseAllRegular, BotSparkleRegular, CheckmarkRegular, CommentRegular,
  DocumentAddRegular, DocumentDismissRegular,
  FolderRegular, TextBulletListTreeRegular,
} from '@fluentui/react-icons'
import { type KeyboardEvent, type ReactNode, useState } from 'react'
import { Tool } from '@imhalawa/forge-web/ui'

import { Counts } from '../atoms/counts'
import { FileIcon } from '../atoms/file-icon'
import { FILE_FILTERS, type FileFilter, filtered } from '../domain/file-filter'
import { hintOf, namePartOf, sortedByName, type Tree as Folder, treeOf } from '../domain/file-groups'
import type { ReviewComment, ReviewFile } from '../domain/review'
import { FilterMenu } from '../molecules/filter-menu'

const STATE_ICONS: Record<string, typeof DocumentAddRegular> = {
  added: DocumentAddRegular,
  deleted: DocumentDismissRegular,
}

type Props = {
  files: ReviewFile[]
  comments: ReviewComment[]
  shown?: string
  onPick: (path: string) => void
  onFoldAll: (isOpen: boolean) => void
  isFlat: boolean
  onFlat: (isFlat: boolean) => void
}

type RowProps = {
  file: ReviewFile
  comments: ReviewComment[]
  folder?: string
  isShown: boolean
  onPick: () => void
}

const keepFocus = (event: KeyboardEvent) => {
  if (/^\w$/.test(event.key)) event.preventDefault()
}

const FileRow = ({ file, comments, folder, isShown, onPick }: RowProps) => {
  const State = STATE_ICONS[file.state]
  const Mark = comments.some(comment => comment.isSuggested) ? BotSparkleRegular : CommentRegular
  return (
    <TreeItem itemType="leaf" value={file.path} aria-current={isShown} title={file.path} onKeyDown={keepFocus}
      onClick={event => {
        event.stopPropagation()
        onPick()
      }}>
      <TreeItemLayout>
        <span className="list-row" data-reviewed={file.isReviewed} aria-current={isShown}>
          <FileIcon path={file.path} />
          <span className="file-name">
            <span className="cut">{namePartOf(file.path)}</span>
            {folder && <span className="file-folder">{folder}</span>}
          </span>
          {State && <State fontSize={16} aria-label={file.state} />}
          {comments.length > 0 && (
            <Badge appearance="ghost" className="count" aria-label={`${comments.length} comments`}>
              <Mark fontSize={16} aria-hidden="true" />{comments.length}
            </Badge>
          )}
          <Counts additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
          {file.isReviewed && <CheckmarkRegular className="reviewed" fontSize={16} aria-label="Reviewed" />}
        </span>
      </TreeItemLayout>
    </TreeItem>
  )
}

type FoldersProps = { tree: Folder<ReviewFile>; closed: ReadonlySet<string>; row: (file: ReviewFile) => ReactNode }

const pathsIn = (tree: Folder<ReviewFile>): string[] =>
  tree.folders.flatMap(folder => [folder.path, ...pathsIn(folder)])

const Folders = ({ tree, closed, row }: FoldersProps) => (
  <>
    {tree.files.map(row)}
    {tree.folders.map(folder => (
      <TreeItem key={folder.path} itemType="branch" value={folder.path} aria-label={folder.path}
        onKeyDown={keepFocus}>
        <TreeItemLayout>
          <span className="folder-row" title={folder.path}>
            <FolderRegular fontSize={16} aria-hidden="true" />
            <span className="file-name"><span className="cut">{folder.name}</span></span>
          </span>
        </TreeItemLayout>
        {!closed.has(folder.path) && <Tree><Folders tree={folder} closed={closed} row={row} /></Tree>}
      </TreeItem>
    ))}
  </>
)

export const FileList = ({ files, comments, shown, onPick, onFoldAll, isFlat, onFlat }: Props) => {
  const [filter, setFilter] = useState('')
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const [wanted, setWanted] = useState<FileFilter>('all')
  const flip = (folder: string) => setClosed(before => new Set(before).symmetricDifference(new Set([folder])))
  const found = filtered(files, comments, wanted)
    .filter(file => file.path.toLowerCase().includes(filter.trim().toLowerCase()))

  const reviewed = found.filter(file => file.isReviewed)
  const paths = files.map(file => file.path)
  const row = (file: ReviewFile) => (
    <FileRow key={file.path} file={file} isShown={file.path === shown} onPick={() => onPick(file.path)}
      comments={comments.filter(comment => comment.path === file.path)}
      folder={isFlat ? hintOf(file.path, paths) : undefined} />
  )
  const listOf = (listed: ReviewFile[], label: string) => {
    const tree = isFlat ? { files: sortedByName(listed), folders: [] } : treeOf(listed)
    const open = pathsIn(tree).filter(path => !closed.has(path))
    return (
      <Tree aria-label={label} openItems={open} onOpenChange={(_event, data) => flip(String(data.value))}>
        <Folders tree={tree} closed={closed} row={row} />
      </Tree>
    )
  }

  return (
    <div className="file-list">
      <div className="file-tools">
        <SearchBox size="small" placeholder="Filter files" aria-label="Filter files" value={filter}
          onChange={(_event, data) => setFilter(data.value)} />
        <FilterMenu filter={wanted} onFilter={setWanted} />
        <Tool icon={<TextBulletListTreeRegular />} label="Show folders" isPressed={!isFlat}
          onPress={() => onFlat(!isFlat)} />
        <Tool icon={<ArrowExpandAllRegular />} label="Open all files" onPress={() => onFoldAll(true)} />
        <Tool icon={<ArrowCollapseAllRegular />} label="Fold all files" onPress={() => onFoldAll(false)} />
      </div>
      {wanted !== 'all' && <p className="muted">Showing: {FILE_FILTERS[wanted].toLowerCase()}</p>}
      {listOf(found.filter(file => !file.isReviewed), 'Files left to review')}
      {found.length === 0 && files.length > 0 && <p className="muted">No file matches.</p>}
      {reviewed.length > 0 && (
        <Accordion collapsible defaultOpenItems="reviewed" className="reviewed-files">
          <AccordionItem value="reviewed">
            <AccordionHeader size="small">Reviewed ({reviewed.length})</AccordionHeader>
            <AccordionPanel collapseMotion={null}>
              {listOf(reviewed, 'Reviewed files')}
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  )
}
