import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, number, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { folderOf, insideFolder } from '../adapters/folder-address'
import { run } from '../adapters/git-program'
import type { Settings } from '../settings'

export const about = 'Opens a file or folder in the editor.'
export const input = fields({}, { path: text, line: number })
export const output = anything

type Input = ValueOf<typeof input>

const NO_EDITOR = 'none'
const PATH_MARK = '{path}'
const LINE_MARK = '{line}'
const WHITESPACE = /\s+/u

const EDITOR_APPS: Record<string, string> = {
  vscode: 'Visual Studio Code',
  cursor: 'Cursor',
  zed: 'Zed',
  idea: 'IntelliJ IDEA',
}

const editorCommand = (path: string, editor: string, line = 1): string[] | undefined => {
  if (editor === NO_EDITOR) return undefined

  if (editor.includes(PATH_MARK)) {
    const words = editor.trim().split(WHITESPACE)
    return words.map(word => word.replaceAll(LINE_MARK, String(line)).replaceAll(PATH_MARK, path))
  }
  const app = EDITOR_APPS[editor]
  return app ? ['open', '-a', app, path] : undefined
}

export const openFile = async (folder: string, editor: string, path?: string, line?: number) => {
  const target = path ? insideFolder(folder, path) : folder
  const command = editorCommand(target, editor, line)
  if (!command) throw new Problem('refused', 'Cannot open this: the "Editor" setting is "none" or an unknown '
    + 'editor. Change it in the Git settings.')

  const opened = await run(command)
  if (opened.exitCode !== 0) throw new Problem('failed', 'The editor could not be opened.')
  return {}
}

export default async (asked: Asked<Settings, Input>) => {
  const { address, input, settings } = asked
  const folder = await folderOf(address)
  return openFile(folder, settings.editor, input.path, input.line)
}
