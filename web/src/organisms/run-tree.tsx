import { Avatar, Badge, Link } from '@fluentui/react-components'
import { ArrowReplyRegular, CheckmarkRegular, ChevronDownRegular, ChevronRightRegular, DismissRegular, EyeRegular, OpenRegular, WrenchRegular, WrenchSettingsRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { Signal, TreeNode } from '../../../types'
import { NodeIcon } from '../atoms/node-icon'
import { Counts } from '../atoms/counts'
import { Words } from '../atoms/words'
import { Tool } from '../atoms/tool'

export type TreeActions = {
  ask: (kind: 'fix' | 'reply' | 'autoFix' | 'pipeline', link: string) => void
  judge: (criterion: string, state: 'passed' | 'failed') => void
  editor: (worktree: string) => void
  isBusy: boolean
  canAsk: boolean
}

const COMMENT_KEY = /:comment:\d+$/
const CRITERION_KEY = /^verify:(\d+)$/
const COPILOT = /^copilot/i
const SEVERITY = { high: 'danger', medium: 'warning', low: 'informative' } as const

export const Signals = ({ signal }: { signal: Signal }) => (
  <span className="signals">
    {signal.draft && <Badge size="medium" appearance="tint" color="informative">Draft</Badge>}
    {signal.conflicts && <Badge size="medium" appearance="tint" color="danger">Conflicts</Badge>}
    {signal.files > 0 && <span className="muted">{signal.files === 1 ? '1 file' : `${signal.files} files`}</span>}
    {signal.files > 0 && <Counts {...signal} />}
  </span>
)

const Row = ({ node, above, actions }: { node: TreeNode; above?: string; actions: TreeActions }) => {
  const [isOpened, setIsOpened] = useState<boolean>()
  const isFoldable = node.children.length > 0
  const isOpen = !isFoldable || (isOpened ?? node.fold?.open ?? true)
  const isComment = COMMENT_KEY.test(node.key)
  const criterion = CRITERION_KEY.exec(node.key)?.[1]
  const link = node.ref?.href
  const worktree = node.review?.worktree ?? node.action?.worktree
  return (
    <li>
      <div className={`node ${node.tone ?? ''} ${node.strong ? 'strong' : ''}`}>
        {isFoldable
          ? <Tool icon={isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />} label={isOpen ? `Hide what is under ${node.title}` : `Show what is under ${node.title}`} onPress={() => setIsOpened(!isOpen)} />
          : <span className="no-fold" />}
        <NodeIcon name={node.icon} />
        {node.avatar && <Avatar size={20} name={node.avatar.login} />}
        <div className="node-text">
          <span className="node-title">
            {node.avatar && isComment && <strong>{node.avatar.login}</strong>}
            {node.ref && (link ? <Link href={link} target="_blank" rel="noreferrer">{node.ref.text}</Link> : <span className="muted">{node.ref.text}</span>)}
            {!(node.ref && node.title === above) && <span><Words text={node.title} /></span>}
            {node.count && <span className="muted">{node.count}</span>}
            {node.severity && <Badge size="medium" appearance="tint" color={SEVERITY[node.severity]}>{node.severity}</Badge>}
            {node.signal && <Signals signal={node.signal} />}
          </span>
          {node.steps?.map((step, index) => <span key={index} className="muted">{step.keyword && <strong>{step.keyword} </strong>}<Words text={step.text} /></span>)}
          {node.note && <span className="muted">{node.note}</span>}
          {node.deploy?.action && <Link href={node.deploy.action.url} target="_blank" rel="noreferrer">{node.deploy.action.label}</Link>}
        </div>
        <div className="node-tools">
          {node.review?.worktree && <Tool icon={<EyeRegular />} label={node.review.label} text="Review" isMain onPress={() => { location.hash = `#/review/${encodeURIComponent(node.review!.worktree!)}` }} />}
          {worktree && <Tool icon={<OpenRegular />} label="Open in the editor" isDisabled={actions.isBusy} onPress={() => actions.editor(worktree)} />}
          {actions.canAsk && node.pullRequest && node.icon === 'you' && <Tool icon={<WrenchSettingsRegular />} label="Let the chat fix every new comment by itself" isDisabled={actions.isBusy} onPress={() => actions.ask('autoFix', node.pullRequest!)} />}
          {actions.canAsk && isComment && node.icon === 'you' && link && <Tool icon={<WrenchRegular />} label="Fix this comment in the chat" isDisabled={actions.isBusy} onPress={() => actions.ask('fix', link)} />}
          {actions.canAsk && isComment && node.icon === 'you' && link && !COPILOT.test(node.avatar?.login ?? '') && <Tool icon={<ArrowReplyRegular />} label="Draft a reply in the chat" isDisabled={actions.isBusy} onPress={() => actions.ask('reply', link)} />}
          {actions.canAsk && node.unmapped && <Tool icon={<WrenchRegular />} label="Let the chat find this pipeline and add it" text="Fix" isDisabled={actions.isBusy} onPress={() => actions.ask('pipeline', node.unmapped!)} />}
          {criterion && node.icon === 'you' && <Tool icon={<CheckmarkRegular />} label="This works" isDisabled={actions.isBusy} onPress={() => actions.judge(criterion, 'passed')} />}
          {criterion && node.icon === 'you' && <Tool icon={<DismissRegular />} label="This does not work" isDisabled={actions.isBusy} onPress={() => actions.judge(criterion, 'failed')} />}
        </div>
      </div>
      {isOpen && node.children.length > 0 && <ul>{node.children.map(child => <Row key={child.key} node={child} above={node.title} actions={actions} />)}</ul>}
    </li>
  )
}

const isOver = (node: TreeNode): boolean => node.icon !== 'you' && node.icon !== 'fail' && node.children.every(isOver)
export const isFinished = (node: TreeNode): boolean => node.icon === 'done' && isOver(node)

export const RunTree = ({ rows, actions }: { rows: TreeNode[]; actions: TreeActions }) => <ul className="run-tree card">{rows.map(child => <Row key={child.key} node={child} actions={actions} />)}</ul>
