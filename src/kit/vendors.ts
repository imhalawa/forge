import type { Tone } from './tokens'

/** The tools a tech team lives in. Each has an icon (`src/icons.ts`) and the tone of every state it reports. */
export const VENDORS = {
  jira: { name: 'Jira', states: { todo: 'muted', 'in progress': 'info', 'in review': 'warning', blocked: 'danger', done: 'success' } },
  github: { name: 'GitHub', states: { draft: 'muted', open: 'success', merged: 'info', closed: 'danger', passing: 'success', failing: 'danger', pending: 'warning' } },
  gitlab: { name: 'GitLab', states: { draft: 'muted', open: 'success', merged: 'info', closed: 'danger', passed: 'success', failed: 'danger', running: 'warning' } },
  teamcity: { name: 'TeamCity', states: { queued: 'muted', running: 'info', success: 'success', failed: 'danger', canceled: 'muted' } },
  jenkins: { name: 'Jenkins', states: { queued: 'muted', running: 'info', success: 'success', unstable: 'warning', failed: 'danger', aborted: 'muted' } },
  datadog: { name: 'Datadog', states: { ok: 'success', warn: 'warning', alert: 'danger', 'no data': 'muted' } },
  sentry: { name: 'Sentry', states: { unresolved: 'danger', ignored: 'muted', resolved: 'success' } },
  pagerduty: { name: 'PagerDuty', states: { triggered: 'danger', acknowledged: 'warning', resolved: 'success' } },
  slack: { name: 'Slack', states: {} },
} as const satisfies Record<string, { name: string; states: Record<string, Tone> }>

export type VendorId = keyof typeof VENDORS

/** The tone of a vendor's state; a state the table doesn't know is `muted`. */
export const toneOf = (vendor: VendorId, state?: string): Tone => (VENDORS[vendor].states as Record<string, Tone>)[state ?? ''] ?? 'muted'
