export type Look = {
  state: string
  icon: string
  tone: 'neutral' | 'active' | 'good' | 'bad' | 'attention'
}

const PENDING: Look = { state: 'Not started', icon: 'pending', tone: 'neutral' }

const LOOKS: Record<string, Look> = {
  pending: PENDING,
  waits: { state: 'Waiting for another part', icon: 'waiting', tone: 'neutral' },
  queue: { state: 'Ready to build', icon: 'queue', tone: 'neutral' },
  building: { state: 'Being built', icon: 'progress', tone: 'active' },
  stopped: { state: 'Stopped, needs your answer', icon: 'you', tone: 'attention' },
  review: { state: 'Ready for your review', icon: 'eye', tone: 'attention' },
  call: { state: 'Ready to merge', icon: 'you', tone: 'attention' },
  open: { state: 'Open', icon: 'pull-request', tone: 'active' },
  ci: { state: 'Checks running', icon: 'ci', tone: 'active' },
  passed: { state: 'Checks passed', icon: 'done', tone: 'good' },
  failed: { state: 'Checks failed', icon: 'fail', tone: 'bad' },
  changes: { state: 'Changes requested', icon: 'fail', tone: 'bad' },
  fixed: { state: 'Fix pushed', icon: 'progress', tone: 'active' },
  approved: { state: 'Approved', icon: 'done', tone: 'good' },
  merged: { state: 'Merged', icon: 'merged', tone: 'active' },
  rebased: { state: 'Rebased', icon: 'progress', tone: 'active' },
  done: { state: 'Done', icon: 'done', tone: 'good' },
  confirmed: { state: 'Confirmed', icon: 'done', tone: 'good' },
}

export const lookOf = (state: string): Look => LOOKS[state] ?? PENDING
