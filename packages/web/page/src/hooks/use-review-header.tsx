import {
  ArrowDownRegular, ArrowUpRegular, BookOpenRegular, BotSparkleRegular, CheckmarkCircleRegular, CheckmarkRegular,
  CommentRegular, FullScreenMaximizeRegular, FullScreenMinimizeRegular, LayoutColumnTwoRegular, LayoutRowTwoRegular,
  OptionsRegular, SendRegular,
} from '@fluentui/react-icons'

import { withCommandKey } from '../domain/keys'
import type { HeaderAction, Layout, Shell } from '../domain/shell'

type Facts = {
  name: string
  folder: string
  branch?: string
  base?: string
  reviewed: number
  amount: number
  unsent: number
  suggested: number
  threads: number
  isApproved: boolean
  isBusy: boolean
  canSend: boolean
  canApprove: boolean
  blocker?: string
  columns?: 'one' | 'two'
  layout: Layout
  isResolvedHidden: boolean
  onThread: () => void
  onResolved: () => void
  onLayout: (next: Layout) => void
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

const viewMenu = (facts: Facts): HeaderAction => {
  const { columns, layout, isResolvedHidden, onColumns, onResolved, onLayout } = facts
  const columnsItem = columns && {
    id: 'columns', keys: 'v', press: onColumns,
    icon: columns === 'two' ? <LayoutRowTwoRegular /> : <LayoutColumnTwoRegular />,
    label: columns === 'two' ? 'Show in one column' : 'Show side by side',
  }
  const items = [
    ...(columnsItem ? [columnsItem] : []),
    {
      id: 'resolved', icon: <CheckmarkCircleRegular />, press: onResolved,
      label: isResolvedHidden ? 'Show resolved comments' : 'Hide resolved comments',
    },
    {
      id: 'full', keys: 'f', press: () => onLayout('full'),
      icon: layout === 'full' ? <FullScreenMinimizeRegular /> : <FullScreenMaximizeRegular />,
      label: layout === 'full' ? 'Leave full page' : 'Full page',
    },
    {
      id: 'zen', keys: 'z', press: () => onLayout('zen'), icon: <BookOpenRegular />,
      label: layout === 'zen' ? 'Leave zen mode' : 'Zen mode',
    },
  ]
  return { id: 'view', label: 'View', icon: <OptionsRegular />, items }
}

const closing = (facts: Facts): HeaderAction[] => {
  const { unsent, suggested, amount, reviewed, threads, isApproved, blocker } = facts
  const approve: HeaderAction = {
    id: 'approve', icon: <CheckmarkRegular />, label: 'Approve this change', text: 'Approve',
    isMain: amount > 0 && reviewed === amount && unsent === 0, isDisabled: !facts.canApprove, press: facts.onApprove,
  }
  const toResolve: HeaderAction = {
    id: 'threads', icon: <CommentRegular />, label: 'Go to the next thread to resolve before approving',
    text: `${threads} to resolve`, press: facts.onThread,
  }
  const [first, ...rest] = threads > 0 && !isApproved ? [toResolve, approve] : [approve]
  return [
    {
      id: 'ask', icon: <BotSparkleRegular />, label: 'Ask an agent to review this change', keys: 'a',
      isDisabled: facts.isBusy || amount === 0, press: facts.onAsk,
    },
    {
      id: 'send', icon: <SendRegular />, label: 'Send the comments to the agent that built this',
      keys: withCommandKey('Enter'), text: unsent > 0 ? `Send ${unsent}` : undefined, isMain: unsent > 0,
      isDisabled: !facts.canSend, press: facts.onSend,
    },
    { ...first!, note: blocker },
    ...rest,
  ]
}

export const useReviewHeader = (shell: Shell, facts: Facts) => {
  const { name, folder, branch, base, reviewed, amount, suggested, isApproved } = facts
  const text = isApproved ? 'Approved' : `${amount - reviewed} of ${amount} left to review`
  shell.useHeader({
    name,
    tooltip: folder,
    about: branch ? describe(name, branch, base) : undefined,
    progress: amount > 0 ? { value: reviewed, max: amount, text, label: 'Files reviewed' } : undefined,
    marks: suggested > 0
      ? [{ icon: <BotSparkleRegular fontSize={16} aria-hidden="true" />, text: `${suggested} to check` }]
      : undefined,
    actions: [
      [
        {
          id: 'previous', icon: <ArrowUpRegular />, label: 'Previous change', keys: 'k',
          press: () => facts.onChange(-1),
        },
        {
          id: 'next', icon: <ArrowDownRegular />, label: 'Next change', keys: 'j',
          press: () => facts.onChange(1),
        },
      ],
      [viewMenu(facts)],
      closing(facts),
    ],
  })
}
