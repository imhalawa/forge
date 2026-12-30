export const TOLD_EVENTS = ['view-updated', 'link-added', 'link-removed', 'plugin-updated', 'theme-updated']

type Events = { announce?: string[]; refreshOn?: string[] }

type Followed = { manifest?: { contributes?: Events } }

export const followedNames = (plugins: Followed[]): string[] => {
  const declared = plugins.map(plugin => plugin.manifest?.contributes ?? {})
  const theirs = declared.flatMap(({ announce = [], refreshOn = [] }) => [...announce, ...refreshOn])
  return [...new Set([...TOLD_EVENTS, ...theirs])]
}
