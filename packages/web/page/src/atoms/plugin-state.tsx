import {
  ArrowSyncRegular, CheckmarkCircleFilled, ErrorCircleFilled, StopRegular, WindowRegular,
} from '@fluentui/react-icons'

export const PLUGIN_STATES = {
  running: { Icon: CheckmarkCircleFilled, words: 'Enabled', tone: 'good' },
  off: { Icon: StopRegular, words: 'Disabled', tone: 'neutral' },
  starting: { Icon: ArrowSyncRegular, words: 'Starting', tone: 'active' },
  restarting: { Icon: ArrowSyncRegular, words: 'Restarting', tone: 'attention' },
  stopped: { Icon: StopRegular, words: 'Stopped', tone: 'neutral' },
  failed: { Icon: ErrorCircleFilled, words: 'Failed', tone: 'bad' },
  elsewhere: { Icon: WindowRegular, words: 'Runs in', tone: 'neutral' },
} as const
