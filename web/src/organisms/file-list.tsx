import { ArrowSyncCircleRegular, CheckboxIndeterminateRegular, CheckmarkSquareFilled, ChevronDownRegular, ChevronRightRegular, CommentRegular, DocumentAddRegular, DocumentDismissRegular, DocumentEditRegular } from '@fluentui/react-icons'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { WebFile } from '../../../types'
import { Counts } from '../atoms/counts'
import { type FileLayout, type Folder, splitPath, tellingFolder, treeOf } from '../library/file-order'

const STATUS_ICONS = { added: DocumentAddRegular, modified: DocumentEditRegular, deleted: DocumentDismissRegular, renamed: DocumentEditRegular } as const
const INDENT = 16
const EDGE = 8

const markOf = (file: WebFile) => (file.staged === 'all' ? { Icon: CheckmarkSquareFilled, label: 'Staged' }
  : file.staged === 'part' ? { Icon: CheckboxIndeterminateRegular, label: 'Partly staged' } : { Icon: STATUS_ICONS[file.status], label: file.status })
const indented = (depth: number) => ({ paddingLeft: EDGE + depth * INDENT })

type Props = { files: WebFile[]; layout: FileLayout; shown?: string; changed: Set<string>; onPick: (path: string) => void }
type RowProps = { file: WebFile; depth: number; hint?: string; isShown: boolean; isChanged: boolean; onPick: (path: string) => void }

const FileRow = ({ file, depth, hint, isShown, isChanged, onPick }: RowProps) => {
  const { Icon, label } = markOf(file)
  return (
    <button type="button" className="list-row file-row" style={indented(depth)} aria-current={isShown} title={file.path} onClick={() => onPick(file.path)}>
      <Icon className={file.staged === 'none' ? undefined : 'staged'} fontSize={20} aria-label={label} />
      <span className="one-line file-name">{splitPath(file.path).name}{hint && <span className="muted"> {hint}</span>}</span>
      {isChanged && <ArrowSyncCircleRegular className="node-icon you" fontSize={20} aria-label="Changed since you looked" />}
      {file.comments.length > 0 && <span className="status" aria-label={`${file.comments.length} comments`}><CommentRegular fontSize={16} />{file.comments.length}</span>}
      <Counts {...file} />
    </button>
  )
}

export const FileList = ({ files, layout, shown, changed, onPick }: Props) => {
  const [closed, setClosed] = useState<string[]>([])
  const list = useRef<HTMLDivElement>(null)
  const tree = useMemo(() => treeOf(files), [files])
  useEffect(() => { setClosed(before => before.filter(folder => !shown?.startsWith(folder))) }, [shown])
  useEffect(() => { list.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' }) }, [shown, layout])

  const row = (file: WebFile, depth: number, hint?: string) => <FileRow key={file.path} file={file} depth={depth} hint={hint} isShown={file.path === shown} isChanged={changed.has(file.path)} onPick={onPick} />
  const branch = (folder: Folder, depth: number) => {
    const isOpen = !closed.includes(folder.path)
    const Chevron = isOpen ? ChevronDownRegular : ChevronRightRegular
    return (
      <div key={folder.path}>
        <button type="button" className="list-row file-row" style={indented(depth)} aria-expanded={isOpen} title={folder.path} onClick={() => setClosed(before => (isOpen ? [...before, folder.path] : before.filter(path => path !== folder.path)))}>
          <Chevron fontSize={20} /><span className="one-line file-name muted">{folder.name}</span>
        </button>
        {isOpen && inside(folder, depth + 1)}
      </div>
    )
  }
  const inside = (folder: Folder, depth: number) => <>{folder.folders.map(child => branch(child, depth))}{folder.files.map(file => row(file, depth))}</>
  return <div ref={list} className={`file-list ${layout}`}>{layout === 'tree' ? inside(tree, 0) : files.map(file => row(file, 0, tellingFolder(file, files)))}</div>
}
