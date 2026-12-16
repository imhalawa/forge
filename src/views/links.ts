const GITHUB_REMOTE = /^(?:git@github\.com:|ssh:\/\/git@github\.com\/|https:\/\/(?:[^@/]+@)?github\.com\/)([^/]+\/[^/]+?)(?:\.git)?\/?$/u
const HTTPS_URL = /^https:\/\//u
const TRAILING_SLASHES = /\/+$/u
const BROWSE_SUFFIX = /\/browse$/u

export const githubRepo = (remote: string | null | undefined): string | null => {
  if (!remote) return null
  const match = GITHUB_REMOTE.exec(remote.trim())
  return match?.[1] ?? null
}

export const prUrl = (remote: string | null | undefined, number: number): string | null => {
  const repo = githubRepo(remote)
  return repo ? `https://github.com/${repo}/pull/${number}` : null
}

export const ticketUrl = (trackerUrl: string | undefined, key: string): string | null =>
  trackerUrl && HTTPS_URL.test(trackerUrl) ? `${trackerUrl.replace(TRAILING_SLASHES, '').replace(BROWSE_SUFFIX, '')}/browse/${key}` : null
