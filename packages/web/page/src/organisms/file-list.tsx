import {
  Accordion, AccordionHeader, AccordionItem, AccordionPanel, Button, SearchBox,
} from '@fluentui/react-components'
import {
  ArrowExpandAllRegular, ArrowCollapseAllRegular, BotSparkleRegular, CheckmarkRegular, ChevronDownRegular,
  ChevronRightRegular, CommentRegular, DocumentAddRegular, DocumentDismissRegular,
  FolderRegular, TextBulletListTreeRegular,
} from '@fluentui/react-icons'
import { type ReactNode, useState } from 'react'

import { Counts } from '../atoms/counts'
import { FileIcon } from '../atoms/file-icon'
import { PathName } from '../atoms/path-name'
import { Tool } from '../atoms/tool'
import { hintOf, namePartOf, sortedByName, type Tree, treeOf } from '../domain/file-groups'
import type { ReviewComment, ReviewFile } from '../domain/review'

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

const FileRow = ({ file, comments, folder, isShown, onPick }: RowProps) => {
  const State = STATE_ICONS[file.state]
  const Mark = comments.some(comment => comment.isSuggested) ? BotSparkleRegular : CommentRegular
  return (
    <Button appearance="subtle" className="list-row" data-reviewed={file.isReviewed} aria-current={isShown}
      title={file.path} onClick={onPick}>
      <FileIcon path={file.path} />
      <span className="file-name">
        <PathName text={namePartOf(file.path)} />
        {folder && <span className="file-folder">{folder}</span>}
      </span>
      {State && <State fontSize={16} aria-label={file.state} />}
      {comments.length > 0 && (
        <span className="count" aria-label={`${comments.length} comments`}>
          <Mark fontSize={16} aria-hidden="true" />{comments.length}
        </span>
      )}
      <Counts additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
      {file.isReviewed && <CheckmarkRegular className="reviewed" fontSize={16} aria-label="Reviewed" />}
    </Button>
  )
}

type TreeProps = {
  tree: Tree<ReviewFile>
  closed: ReadonlySet<string>
  onFlip: (folder: string) => void
  row: (file: ReviewFile) => ReactNode
}

const FileTree = (props: TreeProps) => {
  const { tree, closed, onFlip, row } = props
  return (
    <>
      {tree.files.map(row)}
      {tree.folders.map(folder => {
        const isOpen = !closed.has(folder.path)
        const Chevron = isOpen ? ChevronDownRegular : ChevronRightRegular
        return (
          <div key={folder.path} className="file-group" role="group" aria-label={folder.path}>
            <Button appearance="subtle" className="folder-row" aria-expanded={isOpen}
              onClick={() => onFlip(folder.path)}>
              <Chevron fontSize={16} aria-hidden="true" />
              <FolderRegular fontSize={16} aria-hidden="true" />
              <span className="file-name"><PathName text={folder.name} /></span>
            </Button>
            {isOpen && <div className="folder-inside"><FileTree {...props} tree={folder} /></div>}
          </div>
        )
      })}
    </>
  )
}

export const FileList = ({ files, comments, shown, onPick, onFoldAll, isFlat, onFlat }: Props) => {
  const [filter, setFilter] = useState('')
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const flip = (folder: string) => setClosed(before => new Set(before).symmetricDifference(new Set([folder])))
  const found = files.filter(file => file.path.toLowerCase().includes(filter.trim().toLowerCase()))

  const reviewed = found.filter(file => file.isReviewed)
  const paths = files.map(file => file.path)
  const row = (file: ReviewFile) => (
    <FileRow key={file.path} file={file} isShown={file.path === shown} onPick={() => onPick(file.path)}
      comments={comments.filter(comment => comment.path === file.path)}
      folder={isFlat ? hintOf(file.path, paths) : undefined} />
  )
  const listOf = (listed: ReviewFile[]) =>
    isFlat ? sortedByName(listed).map(row) : <FileTree tree={treeOf(listed)} closed={closed} onFlip={flip} row={row} />

  return (
    <div className="file-list">
      <div className="file-tools">
        <SearchBox size="small" placeholder="Filter files" aria-label="Filter files" value={filter}
          onChange={(_event, data) => setFilter(data.value)} />
        <Tool icon={<TextBulletListTreeRegular />} label="Show folders" isPressed={!isFlat}
          onPress={() => onFlat(!isFlat)} />
        <Tool icon={<ArrowExpandAllRegular />} label="Open all files" onPress={() => onFoldAll(true)} />
        <Tool icon={<ArrowCollapseAllRegular />} label="Fold all files" onPress={() => onFoldAll(false)} />
      </div>
      <div className="file-group">{listOf(found.filter(file => !file.isReviewed))}</div>
      {found.length === 0 && files.length > 0 && <p className="muted">No file matches.</p>}
      {reviewed.length > 0 && (
        <Accordion collapsible defaultOpenItems="reviewed" className="reviewed-files">
          <AccordionItem value="reviewed">
            <AccordionHeader size="small">Reviewed ({reviewed.length})</AccordionHeader>
            <AccordionPanel collapseMotion={null}>
              <div className="file-group">{listOf(reviewed)}</div>
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  )
}
