import type { TokenName } from '@imhalawa/forge-sdk/theme-tokens'

type Colors = Record<TokenName, string>

const syntaxOf = (colors: Colors): Record<string, string> => {
  const string = colors['code-string']
  const constant = colors['code-constant']
  return {
    '': colors['code-text'], 'delimiter': colors['code-text'], 'delimiter.html': colors['code-text'],
    'delimiter.xml': colors['code-text'], 'regexp': colors['code-regexp'],
    'keyword': colors['code-keyword'], string, 'type': colors['code-type'], 'tag': colors['code-tag'],
    'number': constant, 'attribute.name': constant, 'attribute.value': string,
    'string.key.json': constant, 'string.value.json': string, 'string.sql': string, 'string.yaml': string,
    'comment': colors['code-comment'],
  }
}

export const editorThemeOf = (mode: 'light' | 'dark', colors: Colors) => ({
  base: mode === 'dark' ? 'vs-dark' as const : 'vs' as const,
  inherit: true,
  rules: Object.entries(syntaxOf(colors)).map(([token, color]) => ({ token, foreground: color.slice(1) })),
  colors: {
    'editor.background': colors.sheet,
    'editor.foreground': colors['code-text'],
    ...(mode === 'light' ? { 'editorBracketHighlight.foreground2': colors['code-tag'] } : {}),
    'diffEditor.diagonalFill': '#00000000',
    'editorLineNumber.foreground': colors['code-line-number'],
    'diffEditor.insertedLineBackground': colors['diff-add-line'],
    'diffEditor.removedLineBackground': colors['diff-del-line'],
    'diffEditor.insertedTextBackground': colors['diff-add-word'],
    'diffEditor.removedTextBackground': colors['diff-del-word'],
    'diffEditorGutter.insertedLineBackground': colors['diff-add-gutter'],
    'diffEditorGutter.removedLineBackground': colors['diff-del-gutter'],
  },
})
