import { Problem } from '@imhalawa/forge-sdk'
import { existsSync, lstatSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

import { tryGit } from './git-program'

const ADDRESS_PREFIX = 'git:'

const isInside = (folder: string, path: string): boolean => {
  const fromFolder = relative(folder, path)
  const isOutside = fromFolder === '..' || fromFolder.startsWith(`..${sep}`) || isAbsolute(fromFolder)
  return fromFolder !== '' && !isOutside
}

export const insideFolder = (folder: string, path: string): string => {
  const full = resolve(folder, path)
  if (!isInside(resolve(folder), full)) throw new Problem('refused', `${path} is outside ${folder}.`)

  if (existsSync(full) && !isInside(realpathSync(folder), realpathSync(full))) {
    throw new Problem('refused', `${path} is a link to a location outside ${folder}.`)
  }
  return full
}

export const checkedName = (name: string): string => {
  if (name && !name.startsWith('-')) return name
  throw new Problem('refused', `"${name}" cannot be used as a branch or commit name.`)
}

export const findFolder = async (address: string): Promise<string | undefined> => {
  const folder = address.slice(ADDRESS_PREFIX.length)
  if (!address.startsWith(ADDRESS_PREFIX) || !isAbsolute(folder)) return undefined
  if (!existsSync(folder) || !statSync(folder).isDirectory()) return undefined

  const top = await tryGit(folder, ['rev-parse', '--show-toplevel'])
  if (top.exitCode !== 0) return undefined

  const isTop = realpathSync(top.stdout.trim()) === realpathSync(folder)
  return isTop ? resolve(folder) : undefined
}

export const folderOf = async (address: string): Promise<string> => {
  const folder = await findFolder(address)
  if (folder) return folder
  throw new Problem('refused', `${address} is not the root of a Git working folder.`)
}

export const addressOf = (folder: string): string => `${ADDRESS_PREFIX}${folder}`

export const realFile = (folder: string, path: string): string => {
  const full = insideFolder(folder, path)
  const parts = relative(resolve(folder), full).split(sep)

  parts.forEach((_, at) => {
    const found = lstatSync(join(folder, ...parts.slice(0, at + 1)), { throwIfNoEntry: false })
    if (!found) return
    if (found.isSymbolicLink()) throw new Problem('refused', `${path} is, or is under, a link. Revert it yourself.`)

    const isFile = at === parts.length - 1
    if (isFile !== found.isFile()) throw new Problem('refused', `A folder or file is in the way of ${path}.`)
  })
  return full
}
