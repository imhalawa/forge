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
  json: 'javascript', jsonc: 'javascript', csproj: 'xml', props: 'xml', targets: 'xml', slnx: 'xml', sln: 'ini', zsh: 'shell',
}

// Line backgrounds stay half transparent: Monaco draws them over the selection.
const themeOf = (base: 'vs' | 'vs-dark', tokens: Record<string, string>, colors: Record<string, string>) =>
  ({ base, inherit: true, rules: Object.entries(tokens).map(([token, foreground]) => ({ token, foreground })), colors })

Object.assign(globalThis, {
  MonacoEnvironment: { getWorker: () => new Worker('/editor.worker.js', { type: 'module' }) },
})

monaco.editor.defineTheme('forge-light', themeOf('vs', { comment: '0f5c0f', type: '005a5a', number: '05603f' }, {
  'editorBracketHighlight.foreground2': '#1d5e1d',
  'editor.background': '#ffffff', 'diffEditor.diagonalFill': '#00000000', 'editorLineNumber.foreground': '#5a5d6b',
  'diffEditor.insertedLineBackground': '#c9e9cd80', 'diffEditor.removedLineBackground': '#f7cdd180',
  'diffEditor.insertedTextBackground': '#b9e6c3aa', 'diffEditor.removedTextBackground': '#f8c9cdaa',
}))
monaco.editor.defineTheme('forge-dark', themeOf('vs-dark', { keyword: '9ccdf5', string: 'e8b49d' }, {
  'editorBracketHighlight.foreground2': '#f0aaee', 'editorBracketHighlight.foreground3': '#8accff',
  'editor.background': '#1e1f22', 'diffEditor.diagonalFill': '#00000000', 'editorLineNumber.foreground': '#a8abb3',
  'diffEditor.insertedLineBackground': '#2c553280', 'diffEditor.removedLineBackground': '#6c333880',
  'diffEditor.insertedTextBackground': '#1f5130aa', 'diffEditor.removedTextBackground': '#6b2a30aa',
}))

void document.fonts.load('13px "JetBrains Mono"').then(() => monaco.editor.remeasureFonts())

export const languageOf = (path: string): string | undefined =>
  ALIASES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]

export { monaco }
