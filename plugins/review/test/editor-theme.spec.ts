import { colorsOf } from '@imhalawa/forge-sdk/theme-checks'
import { expect, test } from 'bun:test'

import { editorThemeOf } from '../page/src/domain/editor-theme'

const rulesOf = (rules: { token: string; foreground: string }[]) =>
  Object.fromEntries(rules.map(({ token, foreground }) => [token, foreground]))

test('the Forge light tokens give the light editor colours', () => {
  const theme = editorThemeOf('light', colorsOf(undefined, 'light'))

  expect(theme.base).toBe('vs')
  expect(rulesOf(theme.rules)).toEqual({
    '': '000000', 'delimiter': '000000', 'delimiter.html': '000000', 'delimiter.xml': '000000',
    'regexp': '800000', 'keyword': 'a0111f', 'string': '032563', 'type': '512598', 'tag': '055d20', 'number': '023b95',
    'attribute.name': '023b95', 'attribute.value': '032563', 'string.key.json': '023b95',
    'string.value.json': '032563', 'string.sql': '032563', 'string.yaml': '032563', 'comment': '4b535d',
  })
  expect(theme.colors).toEqual({
    'editor.background': '#ffffff', 'editor.foreground': '#000000', 'editorBracketHighlight.foreground2': '#055d20',
    'diffEditor.diagonalFill': '#00000000', 'editorLineNumber.foreground': '#454c54',
    'diffEditor.insertedLineBackground': '#b5f7c380', 'diffEditor.removedLineBackground': '#ffd7d380',
    'diffEditor.insertedTextBackground': '#aceebbaa', 'diffEditor.removedTextBackground': '#ffcecbaa',
    'diffEditorGutter.insertedLineBackground': '#aceebb', 'diffEditorGutter.removedLineBackground': '#ffcecb',
  })
})

test('the Forge dark tokens give the dark editor colours', () => {
  const theme = editorThemeOf('dark', colorsOf(undefined, 'dark'))

  expect(theme.base).toBe('vs-dark')
  expect(rulesOf(theme.rules).comment).toBe('bdc4cc')
  expect(theme.colors).toEqual({
    'editor.background': '#1e1f22', 'editor.foreground': '#d4d4d4', 'diffEditor.diagonalFill': '#00000000',
    'editorLineNumber.foreground': '#c3c6cd',
    'diffEditor.insertedLineBackground': '#2c553280', 'diffEditor.removedLineBackground': '#6c333880',
    'diffEditor.insertedTextBackground': '#1f5130aa', 'diffEditor.removedTextBackground': '#6b2a30aa',
    'diffEditorGutter.insertedLineBackground': '#2b5a37', 'diffEditorGutter.removedLineBackground': '#73353c',
  })
})
