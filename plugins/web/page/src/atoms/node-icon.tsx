import {
  ArrowSyncRegular, BeakerRegular, BookRegular, BotRegular,
  BranchForkRegular, BranchRequestRegular, BugRegular, CheckmarkCircleFilled,
  CheckmarkCircleRegular, CircleHalfFillRegular, CircleRegular, ClockRegular, CommentRegular, DismissCircleFilled,
  EyeRegular, FlagRegular, type FluentIcon, MergeRegular, MoreCircleRegular, OpenRegular, PersonAlertRegular,
  PlayCircleRegular, ProhibitedRegular, QuestionCircleRegular, RocketRegular, StopRegular, TaskListSquareLtrRegular,
  TicketDiagonalRegular, WrenchRegular,
} from '@fluentui/react-icons'

import type { Tone } from '../library/types'

const ICONS: Record<string, FluentIcon> = {
  done: CheckmarkCircleFilled, approved: CheckmarkCircleRegular, fixed: CheckmarkCircleRegular,
  delivered: FlagRegular, merged: MergeRegular, fail: DismissCircleFilled, closed: DismissCircleFilled,
  changes: QuestionCircleRegular, you: PersonAlertRegular, review: EyeRegular, call: PlayCircleRegular,
  stopped: StopRegular, progress: CircleHalfFillRegular, hammer: WrenchRegular, ci: ArrowSyncRegular,
  deploy: RocketRegular, pr: BranchRequestRegular, rebased: BranchForkRegular, queue: MoreCircleRegular,
  waits: ClockRegular, waiting: ClockRegular, pending: CircleRegular, cancelled: ProhibitedRegular,
  story: BookRegular, bug: BugRegular, task: TaskListSquareLtrRegular, ticket: TicketDiagonalRegular,
  open: OpenRegular, comment: CommentRegular, agent: BotRegular, branch: BranchForkRegular, tests: BeakerRegular,
  'pr-draft': BranchRequestRegular,
}

export const iconOf = (name: string | undefined): FluentIcon | undefined => ICONS[name ?? '']

type Props = { name?: string; tone?: Tone; label: string }

export const NodeIcon = ({ name, tone = 'neutral', label }: Props) => {
  const Icon = iconOf(name) ?? CircleRegular
  return <Icon className={`node-icon ${tone}`} fontSize={20} aria-label={label} title={label} />
}
