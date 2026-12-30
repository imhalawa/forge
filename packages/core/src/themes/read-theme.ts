import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { Problem } from '@imhalawa/forge-sdk/problem'
import { type ListedTheme, themeProblems } from '@imhalawa/forge-sdk/theme-checks'
import { NAME, onlyFields, TEXT } from '../plugins/schema-parts'
import { check } from '../schema-checks'

export type ThemeFile = Omit<ListedTheme, 'isBuiltIn'>

export const INVALID_THEME = 'invalid-theme'
export const THEME_FILE = 'theme.json'
const COLORS: Schema = { type: 'object', additionalProperties: TEXT }
const AUTHOR = onlyFields({ name: TEXT }, { url: TEXT })
const SCHEMA = onlyFields({ id: NAME, name: TEXT, version: TEXT, author: AUTHOR }, { light: COLORS, dark: COLORS })

export const parseTheme = (text: string): ThemeFile => {
  let given: unknown
  try {
    given = JSON.parse(text)
  } catch {
    throw new Problem(INVALID_THEME, `${THEME_FILE} is not valid JSON.`)
  }
  const { value, problems } = check(given, SCHEMA)
  if (problems.length > 0) throw new Problem(INVALID_THEME, `${THEME_FILE}: ${problems.join(', ')}`)

  const theme = value as ThemeFile
  const colorProblems = themeProblems(theme)
  if (colorProblems.length > 0) throw new Problem(INVALID_THEME, `${colorProblems.join('; ')}.`)
  return theme
}

export const readTheme = (folder: string): ThemeFile => {
  const path = join(folder, THEME_FILE)
  if (!existsSync(path)) throw new Problem(INVALID_THEME, `There is no ${THEME_FILE} in the theme.`)
  return parseTheme(readFileSync(path, 'utf8'))
}
