import { Problem } from '@imhalawa/forge-sdk/problem'
import { INVALID_THEME, THEME_FILE } from './read-theme'

const LIMIT = 100_000
const AT_TOP = /^(?:[^/]+\/)?theme\.json$/u

const unzip = async (parameters: string[]): Promise<string> => {
  const program = Bun.spawn(['unzip', ...parameters], { stdout: 'pipe', stderr: 'pipe' })
  const chunks: Uint8Array[] = []
  let size = 0

  for await (const chunk of program.stdout) {
    size += chunk.length
    if (size > LIMIT) {
      program.kill()
      throw new Problem(INVALID_THEME, `The zip holds too much: ${THEME_FILE} is limited to 100 KB.`)
    }
    chunks.push(chunk)
  }

  if (await program.exited !== 0) throw new Problem(INVALID_THEME, 'The zip could not be read.')
  return Buffer.concat(chunks).toString('utf8')
}

const entryIn = (listing: string): string => {
  const found = listing.split('\n').filter(name => AT_TOP.test(name) && !name.startsWith('__MACOSX/'))
  if (found.includes(THEME_FILE)) return THEME_FILE
  if (found.length === 1) return found[0]!
  const count = found.length === 0 ? 'no' : 'more than one'
  throw new Problem(INVALID_THEME, `There is ${count} ${THEME_FILE} in the zip.`)
}

const literally = (name: string): string => name.replace(/[\\[\]*?]/gu, '\\$&').replace(/^-/u, '[-]')

export const themeTextIn = async (zipPath: string): Promise<string> => {
  const entry = entryIn(await unzip(['-Z1', zipPath]))
  return unzip(['-p', zipPath, literally(entry)])
}
