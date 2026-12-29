export const TOLD_EVENTS = [
  'change-updated',
  'deploy-updated',
  'ticket-updated',
  'run-updated',
  'question-asked',
  'tests-finished',
  'session-updated',
  'review-sent',
  'review-thread-changed',
  'review-approved',
  'notice-raised',
  'view-updated',
  'link-added',
  'link-removed',
  'plugin-updated',
]

type Announcing = { contributes?: { announce?: string[] } }

type Followed = { state: string; manifest?: Announcing }

export const followedNames = (plugins: Followed[]): string[] => {
  const running = plugins.filter(plugin => plugin.state === 'running')
  const announced = running.flatMap(plugin => plugin.manifest?.contributes?.announce ?? [])
  return [...new Set([...TOLD_EVENTS, ...announced])]
}
