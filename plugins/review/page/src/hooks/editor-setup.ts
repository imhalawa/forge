import * as monaco from 'monaco-editor/editor.js'
import 'monaco-editor/features/register.all.js'
import 'monaco-editor/languages/definitions/cpp/register.js'
import 'monaco-editor/languages/definitions/csharp/register.js'
import 'monaco-editor/languages/definitions/css/register.js'
import 'monaco-editor/languages/definitions/dockerfile/register.js'
import 'monaco-editor/languages/definitions/go/register.js'
import 'monaco-editor/languages/definitions/graphql/register.js'
import 'monaco-editor/languages/definitions/hcl/register.js'
import 'monaco-editor/languages/definitions/html/register.js'
import 'monaco-editor/languages/definitions/ini/register.js'
import 'monaco-editor/languages/definitions/java/register.js'
import 'monaco-editor/languages/definitions/javascript/register.js'
import 'monaco-editor/languages/definitions/kotlin/register.js'
import 'monaco-editor/languages/definitions/less/register.js'
import 'monaco-editor/languages/definitions/markdown/register.js'
import 'monaco-editor/languages/definitions/php/register.js'
import 'monaco-editor/languages/definitions/powershell/register.js'
import 'monaco-editor/languages/definitions/protobuf/register.js'
import 'monaco-editor/languages/definitions/python/register.js'
import 'monaco-editor/languages/definitions/ruby/register.js'
import 'monaco-editor/languages/definitions/rust/register.js'
import 'monaco-editor/languages/definitions/scss/register.js'
import 'monaco-editor/languages/definitions/shell/register.js'
import 'monaco-editor/languages/definitions/sql/register.js'
import 'monaco-editor/languages/definitions/swift/register.js'
import 'monaco-editor/languages/definitions/typescript/register.js'
import 'monaco-editor/languages/definitions/xml/register.js'
import 'monaco-editor/languages/definitions/yaml/register.js'

const ALIASES: Record<string, string> = {
  json: 'javascript', jsonc: 'javascript', csproj: 'xml', props: 'xml', targets: 'xml', slnx: 'xml', sln: 'ini',
  zsh: 'shell',
}

let isSetUp = false

export const setUpEditor = (): void => {
  if (isSetUp) return
  isSetUp = true
  Object.assign(globalThis, {
    MonacoEnvironment: {
      getWorker: () => new Worker(new URL('./editor.worker.js', import.meta.url), { type: 'module' }),
    },
  })
}

let applied = ''

export const applyEditorTheme = (theme: monaco.editor.IStandaloneThemeData): void => {
  const next = JSON.stringify(theme)
  if (next === applied) return
  applied = next
  monaco.editor.defineTheme('forge', theme)
  monaco.editor.setTheme('forge')
}

export const languageOf = (path: string): string | undefined =>
  ALIASES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]

export { monaco }
