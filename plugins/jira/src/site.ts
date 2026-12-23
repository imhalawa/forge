const SECURE = 'https://'
const TRAILING_SLASHES = /\/+$/u

export const siteUrl = (site: string): string | undefined => {
  if (!site) return undefined
  const url = site.startsWith(SECURE) ? site : `${SECURE}${site}`
  return url.replace(TRAILING_SLASHES, '')
}

export const ticketUrl = (site: string, key: string): string | undefined => {
  const base = siteUrl(site)
  return base ? `${base}/browse/${key}` : undefined
}
