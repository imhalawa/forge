import {
  ArrowSyncRegular, BookRegular, BranchForkRegular, BranchRequestRegular, BugRegular, CheckmarkCircleFilled, CheckmarkCircleRegular, CircleHalfFillRegular, CircleRegular,
  ClockRegular, DismissCircleFilled, EyeRegular, FlagRegular, type FluentIcon, MergeRegular, MoreCircleRegular, PersonAlertRegular, PlayCircleRegular, ProhibitedRegular,
  QuestionCircleRegular, RocketRegular, StopRegular, TaskListSquareLtrRegular, TicketDiagonalRegular, WrenchRegular,
} from '@fluentui/react-icons'

type Look = { icon: FluentIcon; label: string; tone?: 'good' | 'bad' | 'you' | 'now' | 'merged' }

const LOOKS: Record<string, Look> = {
  done: { icon: CheckmarkCircleFilled, label: 'Done', tone: 'good' }, approved: { icon: CheckmarkCircleRegular, label: 'Approved', tone: 'good' }, fixed: { icon: CheckmarkCircleRegular, label: 'Comment fixed', tone: 'good' },
  delivered: { icon: FlagRegular, label: 'Delivered', tone: 'good' }, merged: { icon: MergeRegular, label: 'Merged', tone: 'merged' },
  fail: { icon: DismissCircleFilled, label: 'Failed', tone: 'bad' }, closed: { icon: DismissCircleFilled, label: 'Closed', tone: 'bad' }, changes: { icon: QuestionCircleRegular, label: 'Changes requested', tone: 'you' },
  you: { icon: PersonAlertRegular, label: 'Waits on you', tone: 'you' }, review: { icon: EyeRegular, label: 'Your review', tone: 'you' }, call: { icon: PlayCircleRegular, label: 'Your call', tone: 'you' }, stopped: { icon: StopRegular, label: 'Stopped', tone: 'you' },
  progress: { icon: CircleHalfFillRegular, label: 'In progress', tone: 'now' }, hammer: { icon: WrenchRegular, label: 'Building', tone: 'now' }, ci: { icon: ArrowSyncRegular, label: 'Checks', tone: 'now' }, deploy: { icon: RocketRegular, label: 'Deploy' },
  pr: { icon: BranchRequestRegular, label: 'Pull request open' }, rebased: { icon: BranchForkRegular, label: 'Rebased' }, queue: { icon: MoreCircleRegular, label: 'In queue' }, waits: { icon: ClockRegular, label: 'Waits on its base' }, waiting: { icon: ClockRegular, label: 'Held' },
  pending: { icon: CircleRegular, label: 'Not started' }, cancelled: { icon: ProhibitedRegular, label: 'Cancelled' },
  story: { icon: BookRegular, label: 'Story' }, bug: { icon: BugRegular, label: 'Bug', tone: 'bad' }, task: { icon: TaskListSquareLtrRegular, label: 'Task' }, ticket: { icon: TicketDiagonalRegular, label: 'Ticket' },
}

export const NodeIcon = ({ name }: { name: string }) => {
  const { icon: Icon, label, tone } = LOOKS[name] ?? { icon: CircleRegular, label: name }
  return <Icon className={`node-icon ${tone ?? ''}`} fontSize={16} aria-label={label} title={label} />
}
