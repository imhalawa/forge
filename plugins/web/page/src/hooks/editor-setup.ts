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

const syntaxOf = (keyword: string, string: string, constant: string, type: string, tag: string) => ({
  keyword, string, type, tag, number: constant, 'attribute.name': constant, 'attribute.value': string,
  'string.key.json': constant, 'string.value.json': string, 'string.sql': string, 'string.yaml': string,
})

// GitHub's high contrast colours.
monaco.editor.defineTheme('forge-light', themeOf('vs', {
  ...syntaxOf('a0111f', '032563', '023b95', '512598', '055d20'), comment: '4b535d',
}, {
  'editor.background': '#ffffff', 'editorBracketHighlight.foreground2': '#055d20',
  'diffEditor.diagonalFill': '#00000000', 'editorLineNumber.foreground': '#454c54',
  'diffEditor.insertedLineBackground': '#b5f7c380', 'diffEditor.removedLineBackground': '#ffd7d380',
  'diffEditor.insertedTextBackground': '#aceebbaa', 'diffEditor.removedTextBackground': '#ffcecbaa',
  'diffEditorGutter.insertedLineBackground': '#aceebb', 'diffEditorGutter.removedLineBackground': '#ffcecb',
}))
monaco.editor.defineTheme('forge-dark', themeOf('vs-dark', {
  ...syntaxOf('ff9492', 'addcff', '91cbff', 'dbb7ff', '72f088'), comment: 'bdc4cc',
}, {
  'editor.background': '#1e1f22', 'diffEditor.diagonalFill': '#00000000', 'editorLineNumber.foreground': '#c3c6cd',
  'diffEditor.insertedLineBackground': '#2c553280', 'diffEditor.removedLineBackground': '#6c333880',
  'diffEditor.insertedTextBackground': '#1f5130aa', 'diffEditor.removedTextBackground': '#6b2a30aa',
  'diffEditorGutter.insertedLineBackground': '#2b5a37', 'diffEditorGutter.removedLineBackground': '#73353c',
}))

void document.fonts.load('13px "JetBrains Mono"').then(() => monaco.editor.remeasureFonts())

export const languageOf = (path: string): string | undefined =>
  ALIASES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]

export { monaco }
