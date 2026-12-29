import {
  ArrowDownRegular, ArrowUpRegular, BookOpenRegular, BotSparkleRegular, CheckmarkCircleRegular, CheckmarkRegular,
  CommentRegular, DismissCircleRegular, FullScreenMaximizeRegular, FullScreenMinimizeRegular,
  LayoutColumnTwoRegular, LayoutRowTwoRegular, LightbulbRegular, OptionsRegular, SendRegular, TextWrapOffRegular,
} from '@fluentui/react-icons'
import { type HeaderAction, type Layout, type Shell, withCommandKey } from '@imhalawa/forge-web/ui'

import { countsOf, type TestRun, whenOf } from '../domain/test-run'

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
  onSuggested: () => void
  onResolved: () => void
  isSpaceHidden: boolean
  onSpaces: () => void
  onLayout: (next: Layout) => void
  onColumns: () => void
  onChange: (by: 1 | -1) => void
  onAsk: () => void
  onSend: () => void
  onApprove: () => void
  tests?: TestRun
  onTests: () => void
}

const SHORT_BLOCKERS: Record<string, string> = {
  'Finish your comment first': 'Finish comment',
  'Send your comments first': 'Send first',
  'Reload the changed files first': 'Reload first',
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
      id: 'spaces', icon: <TextWrapOffRegular />, press: facts.onSpaces,
      label: facts.isSpaceHidden ? 'Show whitespace changes' : 'Hide whitespace changes',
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

const testsAction = (tests: TestRun, press: () => void): HeaderAction => {
  const older = tests.isOutdated ? ['older than the change'] : []
  const text = [countsOf(tests), whenOf(tests), ...older].join(', ')
  return {
    id: 'tests', text, press, label: `Tests: ${text}. Open the results`,
    icon: tests.failures.length > 0
      ? <DismissCircleRegular className="review-failed" />
      : <CheckmarkCircleRegular className="review-passed" />,
  }
}

const closing = (facts: Facts): HeaderAction[] => {
  const { unsent, suggested, amount, reviewed, threads, isApproved, blocker } = facts
  const approve: HeaderAction = {
    id: 'approve', icon: <CheckmarkRegular />, text: 'Approve',
    label: blocker ? `Approve this change. ${blocker}` : 'Approve this change',
    isMain: amount > 0 && reviewed === amount && unsent === 0 && suggested === 0,
    isDisabled: !facts.canApprove, press: facts.onApprove,
  }
  const toResolve: HeaderAction = {
    id: 'threads', icon: <CommentRegular />, label: `${threads} to resolve: go to the next thread before approving`,
    text: String(threads), press: facts.onThread,
  }
  const toCheck: HeaderAction = {
    id: 'suggested', icon: <LightbulbRegular />, label: `${suggested} to check: go to the next suggested comment`,
    text: String(suggested), press: facts.onSuggested,
  }
  const [first, ...rest] = [
    ...(suggested > 0 && !isApproved ? [toCheck] : []),
    ...(threads > 0 && !isApproved ? [toResolve] : []),
    approve,
  ]
  return [
    {
      id: 'ask', icon: <BotSparkleRegular />, label: 'Ask an agent to review this change', keys: 'a',
      isDisabled: facts.isBusy || amount === 0, press: facts.onAsk,
    },
    {
      id: 'send', icon: <SendRegular />, keys: withCommandKey('Enter'), isMain: unsent > 0,
      label: unsent === 1 ? 'Send 1 comment to the agent that built this'
        : unsent > 1 ? `Send ${unsent} comments to the agent that built this` : 'No comments to send',
      text: unsent > 0 ? String(unsent) : undefined,
      isDisabled: !facts.canSend, press: facts.onSend,
    },
    { ...first!, note: blocker && SHORT_BLOCKERS[blocker] },
    ...rest,
  ]
}

export const useReviewHeader = (shell: Shell, facts: Facts) => {
  const { name, folder, branch, base, reviewed, amount, isApproved } = facts
  const text = isApproved ? 'Approved' : `${amount - reviewed} left`
  shell.useHeader({
    name,
    tooltip: folder,
    about: branch ? describe(name, branch, base) : undefined,
    progress: amount > 0 ? { value: reviewed, max: amount, text, label: 'Files reviewed' } : undefined,
    actions: [
      ...(facts.tests ? [[testsAction(facts.tests, facts.onTests)]] : []),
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
