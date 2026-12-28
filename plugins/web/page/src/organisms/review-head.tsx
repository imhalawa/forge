import {
  ArrowDownRegular, ArrowLeftRegular, ArrowUpRegular, BotSparkleRegular, CheckmarkRegular,
  FullScreenMaximizeRegular, FullScreenMinimizeRegular, LayoutColumnTwoRegular,
  LayoutRowTwoRegular, LeafOneRegular, SendRegular,
} from '@fluentui/react-icons'

import { Tool } from '../atoms/tool'
import type { ReviewLayout } from '../hooks/use-review-layout'

type Props = {
  name: string
  folder: string
  branch?: string
  base?: string
  staged: number
  amount: number
  unsent: number
  suggested: number
  isApproved: boolean
  isBusy: boolean
  canSend: boolean
  canApprove: boolean
  columns?: 'one' | 'two'
  layout: ReviewLayout
  onLayout: (next: ReviewLayout) => void
  onColumns: () => void
  onChange: (by: 1 | -1) => void
  onAsk: () => void
  onSend: () => void
  onApprove: () => void
}

const describe = (name: string, branch: string, base?: string): string => {
  if (!base || base === branch) return `Uncommitted changes on ${branch}`
  return branch === name ? `Compared with ${base}` : `${branch}, compared with ${base}`
}

export const ReviewHead = (props: Props) => {
  const { name, folder, branch, base, staged, amount, unsent, suggested, isApproved, columns, layout } = props
  const isAllStaged = amount > 0 && staged === amount
  const isZen = layout === 'zen'

  return (
    <header className="review-head">
      {layout === 'page' && (
        <Tool icon={<ArrowLeftRegular />} label="Back to Home" onPress={() => { location.hash = '#/home' }} />
      )}
      {!isZen && (
        <div className="review-title" title={folder}>
          <h1 className="cut">{name}</h1>
          {branch && <span className="muted cut">{describe(name, branch, base)}</span>}
        </div>
      )}
      {amount > 0 && (
        <label className="review-progress">
          <progress value={staged} max={amount} />
          <span>{isApproved ? 'Approved' : `${staged}/${amount} staged`}</span>
        </label>
      )}
      {suggested > 0 && (
        <span className="count"><BotSparkleRegular fontSize={16} aria-hidden="true" />{suggested} to check</span>
      )}
      <span className="push" />
      <span className="tool-group">
        <Tool icon={<ArrowUpRegular />} label="Previous change" keys="k" onPress={() => props.onChange(-1)} />
        <Tool icon={<ArrowDownRegular />} label="Next change" keys="j" onPress={() => props.onChange(1)} />
      </span>
      <span className="tool-group">
      {columns && (
        <Tool icon={columns === 'two' ? <LayoutRowTwoRegular /> : <LayoutColumnTwoRegular />} keys="v"
          label={columns === 'two' ? 'Show in one column' : 'Show side by side'} onPress={props.onColumns} />
      )}
      <Tool icon={layout === 'full' ? <FullScreenMinimizeRegular /> : <FullScreenMaximizeRegular />} keys="f"
        label={layout === 'full' ? 'Leave full page' : 'Full page'} isPressed={layout === 'full'}
        onPress={() => props.onLayout('full')} />
      <Tool icon={<LeafOneRegular />} keys="z" label={isZen ? 'Leave zen mode' : 'Zen mode'} isPressed={isZen}
        onPress={() => props.onLayout('zen')} />
      </span>
      <Tool icon={<BotSparkleRegular />} label="Ask an agent to review this change" keys="a"
        isDisabled={props.isBusy || amount === 0} onPress={props.onAsk} />
      <Tool icon={<SendRegular />} label="Send the comments to the agent that built this" keys="Ctrl or ⌘ Enter"
        text={unsent > 0 ? `Send ${unsent}` : undefined} isMain={unsent > 0} isDisabled={!props.canSend}
        onPress={props.onSend} />
      <Tool icon={<CheckmarkRegular />} label="Approve this change" text="Approve" isMain={isAllStaged && unsent === 0}
        isDisabled={!props.canApprove} onPress={props.onApprove} />
    </header>
  )
}
