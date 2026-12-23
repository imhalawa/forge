import type { Window } from '../domain/metric-check'

const SITE_PARTS = 2

const appUrl = (site: string): string => {
  const isBareSite = site.split('.').length === SITE_PARTS
  return isBareSite ? `https://app.${site}` : `https://${site}`
}

export const explorerUrl = (site: string, query: string, { from, to }: Window): string => {
  const parameters = new URLSearchParams({
    exp_query: query,
    start: String(from * 1000),
    end: String(to * 1000),
    paused: 'true',
  })
  return `${appUrl(site)}/metric/explorer?${parameters}`
}
