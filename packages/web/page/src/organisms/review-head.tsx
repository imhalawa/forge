import { Badge, ProgressBar, Toolbar } from '@fluentui/react-components'
import {
  ArrowDownRegular, ArrowUpRegular, BotSparkleRegular, CheckmarkRegular, ChevronLeftRegular,
  ChevronRightRegular, CommentRegular, SendRegular,
} from '@fluentui/react-icons'

import { Tool } from '../atoms/tool'
import { withCommandKey } from '../domain/keys'
import type { ReviewLayout } from '../hooks/use-review-layout'
import { ViewMenu } from '../molecules/view-menu'

type Props = {
  name: string
  folder: string
  branch?: string
  base?: string
  reviewed: number
  amount: number
  unsent: number
  suggested: number
  isApproved: boolean
  isBusy: boolean
  canSend: boolean
  canApprove: boolean
  blocker?: string
  threads: number
  onThread: () => void
  isResolvedHidden: boolean
  onResolved: () => void
  columns?: 'one' | 'two'
  layout: ReviewLayout
  onLayout: (next: ReviewLayout) => void
  onColumns: () => void
  onChange: (by: 1 | -1) => void
  onAsk: () => void
  onSend: () => void
  onApprove: () => void
  isListShown: boolean
  onList?: () => void
}

const describe = (name: string, branch: string, base?: string): string => {
  if (!base || base === branch) return `Uncommitted changes on ${branch}`
  return branch === name ? `Compared with ${base}` : `${branch}, compared with ${base}`
}

const HIDE_LIST = { icon: <ChevronLeftRegular />, label: 'Hide the file list' }
const SHOW_LIST = { icon: <ChevronRightRegular />, label: 'Show the file list' }

export const ReviewHead = (props: Props) => {
  const { name, folder, branch, base, reviewed, amount, unsent, suggested, isApproved, columns, layout } = props
  const isAllReviewed = amount > 0 && reviewed === amount
  const isZen = layout === 'zen'

  return (
    <Toolbar as="div" className="review-head" aria-label="Review">
      {!isZen && props.onList && (
        <Tool {...(props.isListShown ? HIDE_LIST : SHOW_LIST)} onPress={props.onList} />
      )}
      {!isZen && (
        <div className="review-title" title={folder}>
          <h1 className={layout === 'page' ? 'sr-only' : 'cut'}>{name}</h1>
          {branch && <span className="muted cut">{describe(name, branch, base)}</span>}
        </div>
      )}
      {amount > 0 && (
        <div className="review-progress">
          <ProgressBar value={reviewed} max={amount} thickness="large" color="success" aria-label="Files reviewed" />
          <span>{isApproved ? 'Approved' : `${amount - reviewed} of ${amount} left to review`}</span>
        </div>
      )}
      {suggested > 0 && (
        <Badge appearance="ghost" className="count">
          <BotSparkleRegular fontSize={16} aria-hidden="true" />{suggested} to check
        </Badge>
      )}
      <span className="push" />
      <span className="tool-group">
        <Tool icon={<ArrowUpRegular />} label="Previous change" keys="k" onPress={() => props.onChange(-1)} />
        <Tool icon={<ArrowDownRegular />} label="Next change" keys="j" onPress={() => props.onChange(1)} />
      </span>
      <span className="tool-group">
        <ViewMenu columns={columns} layout={layout} onColumns={props.onColumns} onLayout={props.onLayout}
          isResolvedHidden={props.isResolvedHidden} onResolved={props.onResolved} />
      </span>
      <Tool icon={<BotSparkleRegular />} label="Ask an agent to review this change" keys="a"
        isDisabled={props.isBusy || amount === 0} onPress={props.onAsk} />
      <Tool icon={<SendRegular />} label="Send the comments to the agent that built this" keys={withCommandKey('Enter')}
        text={unsent > 0 ? `Send ${unsent}` : undefined} isMain={unsent > 0} isDisabled={!props.canSend}
        onPress={props.onSend} />
      {props.blocker && <span className="muted">{props.blocker}</span>}
      {props.threads > 0 && !isApproved && (
        <Tool icon={<CommentRegular />} label="Go to the next thread to resolve before approving"
          text={`${props.threads} to resolve`} onPress={props.onThread} />
      )}
      <Tool icon={<CheckmarkRegular />} label="Approve this change" text="Approve"
        isMain={isAllReviewed && unsent === 0} isDisabled={!props.canApprove} onPress={props.onApprove} />
    </Toolbar>
  )
}
