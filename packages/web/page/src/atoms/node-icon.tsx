import {
  ArrowSyncRegular, BeakerRegular, BookRegular, BotRegular, BranchForkRegular, BranchRequestRegular,
  BugRegular, CheckmarkCircleFilled, CheckmarkCircleRegular, CircleHalfFillRegular, CircleRegular,
  ClockRegular, CodeRegular, CommentRegular, DataTrendingRegular, DismissCircleFilled, EyeRegular,
  FlagRegular, GlobeRegular, HomeRegular, MergeRegular, MoreCircleRegular, OpenRegular, PersonAlertRegular,
  PlayCircleRegular, PlugConnectedRegular, ProhibitedRegular, QuestionCircleRegular, RocketRegular,
  StopRegular, TaskListSquareLtrRegular, TicketDiagonalRegular, WindowRegular, WrenchRegular, type FluentIcon,
} from '@fluentui/react-icons'
import { ICONS as VENEER } from '@imhalawa/veneer/icons'
import type { Tone } from '@imhalawa/forge-sdk/work/tree-node'

import { vendorIcon } from './vendor-icon'

const ICONS: Record<string, FluentIcon> = {
  done: CheckmarkCircleFilled, approved: CheckmarkCircleRegular, fixed: CheckmarkCircleRegular,
  delivered: FlagRegular, merged: MergeRegular, fail: DismissCircleFilled, closed: DismissCircleFilled,
  changes: QuestionCircleRegular, you: PersonAlertRegular, eye: EyeRegular, call: PlayCircleRegular,
  stopped: StopRegular, progress: CircleHalfFillRegular, hammer: WrenchRegular, ci: ArrowSyncRegular,
  deploy: RocketRegular, 'pull-request': BranchRequestRegular, rebased: BranchForkRegular, queue: MoreCircleRegular,
  waits: ClockRegular, waiting: ClockRegular, pending: CircleRegular, cancelled: ProhibitedRegular,
  story: BookRegular, bug: BugRegular, task: TaskListSquareLtrRegular, ticket: TicketDiagonalRegular,
  open: OpenRegular, comment: CommentRegular, agent: BotRegular, branch: BranchForkRegular, tests: BeakerRegular,
  home: HomeRegular, chart: DataTrendingRegular, code: CodeRegular, globe: GlobeRegular, window: WindowRegular,
  'pull-request-draft': BranchRequestRegular,
  claude: vendorIcon(VENEER.claude), jira: vendorIcon(VENEER.jira), github: vendorIcon(VENEER.github),
  teamcity: vendorIcon(VENEER.teamcity), datadog: vendorIcon(VENEER.datadog),
}

export const iconOf = (name: string | undefined): FluentIcon | undefined => ICONS[name ?? '']

export const pluginIcon = (name: string | undefined): FluentIcon => iconOf(name) ?? PlugConnectedRegular

const ICON_NAMES: Record<string, string> = { ci: 'CI', you: 'Needs your action' }

export const iconName = (name = 'item'): string => {
  const words = name.replaceAll('-', ' ')
  return ICON_NAMES[name] ?? words.charAt(0).toUpperCase() + words.slice(1)
}

type Props = { name?: string; tone?: Tone; label: string }

export const NodeIcon = ({ name, tone = 'neutral', label }: Props) => {
  const Icon = iconOf(name) ?? CircleRegular
  return <Icon className={`node-icon ${tone}`} fontSize={20} aria-label={label} title={label} />
}
