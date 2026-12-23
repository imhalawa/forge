import { Problem, readOldConfig } from '../../../packages/sdk/src'
import { insideFolder } from './folder'
import { run } from './git'

const DEFAULT_EDITOR = 'vscode'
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

export const editorCommand = (path: string, editor: string, line = 1): string[] | undefined => {
  if (editor === NO_EDITOR) return undefined

  if (editor.includes(PATH_MARK)) {
    const words = editor.trim().split(WHITESPACE)
    return words.map(word => word.replaceAll(LINE_MARK, String(line)).replaceAll(PATH_MARK, path))
  }
  const app = EDITOR_APPS[editor]
  return app ? ['open', '-a', app, path] : undefined
}

const chosenEditor = (setting?: string): string => {
  const old = readOldConfig('settings.json') as { editor?: string } | undefined
  return setting || old?.editor || DEFAULT_EDITOR
}

export const openInEditor = async (folder: string, editor?: string, path?: string, line?: number) => {
  const target = path ? insideFolder(folder, path) : folder
  const command = editorCommand(target, chosenEditor(editor), line)
  if (!command) throw new Problem('refused', 'No editor is set that can open this.')

  const opened = await run(command)
  if (opened.exitCode !== 0) throw new Problem('failed', 'The editor could not be opened.')
  return {}
}
