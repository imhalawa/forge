import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const EDITOR_FILES = [
  { from: 'esm/vs/base/browser/ui/codicons/codicon/codicon.ttf', to: 'codicon.ttf' },
  { from: 'LICENSE', to: 'monaco-license.txt' },
  { from: 'ThirdPartyNotices.txt', to: 'monaco-notices.txt' },
]

export const build = async (outputFolder: string): Promise<void> => {
  const output = join(outputFolder, 'page')
  mkdirSync(output, { recursive: true })

  const worker = await Bun.build({
    entrypoints: [Bun.resolveSync('monaco-editor/editor/editor.worker.js', import.meta.dir)],
    outdir: output,
    target: 'browser',
    minify: true,
    naming: 'editor.worker.js',
  })
  if (!worker.success) throw new AggregateError(worker.logs, 'The editor worker did not build.')

  const editor = join(dirname(Bun.resolveSync('monaco-editor', import.meta.dir)), '../..')
  for (const { from, to } of EDITOR_FILES) copyFileSync(join(editor, from), join(output, to))
}
