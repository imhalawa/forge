import { type BrandVariants, createDarkTheme, createLightTheme } from '@fluentui/react-components'

export const CODE_FONT = "ui-monospace, Menlo, Consolas, 'DejaVu Sans Mono', monospace"
const UI_FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif"

const READABLE = {
  fontFamilyBase: UI_FONT,
  fontFamilyMonospace: CODE_FONT,
  fontSizeBase100: '13px',
  fontSizeBase200: '13px',
  lineHeightBase100: '16px',
  lineHeightBase200: '18px',
  fontWeightMedium: 400,
  fontWeightSemibold: 600,
  fontWeightBold: 600,
}
const BLUE: BrandVariants = {
  10: '#061224', 20: '#0c1f3f', 30: '#112c5c', 40: '#163a7a', 50: '#1c4794', 60: '#2453ad', 70: '#2b5fc9',
  80: '#2f68db', 90: '#4a7fe6', 100: '#6394ee', 110: '#7fb0ff', 120: '#92bbff', 130: '#a6c7ff', 140: '#bbd4ff',
  150: '#d0e1ff', 160: '#e1eafe',
}
const TOKENS = {
  colorNeutralForeground1: 'var(--text)',
  colorNeutralForeground2: 'var(--quiet)',
  colorNeutralBackground1: 'var(--sheet)',
  colorNeutralBackground2: 'var(--chrome)',
  colorNeutralBackground1Hover: 'var(--chosen)',
  colorNeutralBackground3: 'var(--chrome)',
  colorNeutralStroke1: 'var(--edge)',
  colorNeutralStroke2: 'var(--rule)',
  colorBrandBackground: 'var(--accent)',
  colorBrandForeground1: 'var(--link)',
  colorBrandForegroundLink: 'var(--link)',
  colorBrandBackground2: 'var(--chosen)',
  colorNeutralForeground4: 'var(--quiet)',
  colorBrandBackgroundHover: 'var(--accent-hover)',
  colorBrandBackgroundPressed: 'var(--accent-hover)',
  colorCompoundBrandBackground: 'var(--accent)',
  colorCompoundBrandBackgroundHover: 'var(--accent-hover)',
  colorCompoundBrandBackgroundPressed: 'var(--accent-hover)',
  colorCompoundBrandForeground1: 'var(--link)',
  colorCompoundBrandStroke: 'var(--link)',
}

export const THEMES = {
  light: { ...createLightTheme(BLUE), ...READABLE, ...TOKENS },
  dark: { ...createDarkTheme(BLUE), ...READABLE, ...TOKENS },
}
