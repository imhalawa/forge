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
const LIGHT = {
  colorNeutralForeground1: '#1e1f22',
  colorNeutralForeground2: '#5a5d6b',
  colorNeutralBackground2: '#f2f3f6',
  colorNeutralBackground1Hover: '#e1eafe',
  colorNeutralBackground3: '#f2f3f6',
  colorNeutralStroke1: '#7a7e8d',
  colorNeutralStroke2: '#dcdee5',
  colorBrandForeground1: BLUE[70],
  colorBrandForegroundLink: BLUE[70],
  colorBrandBackground2: '#e1eafe',
}
const DARK = {
  colorNeutralForeground1: '#dfe1e5',
  colorNeutralForeground2: '#a8abb3',
  colorNeutralBackground1: '#1e1f22',
  colorNeutralBackground2: '#2b2d30',
  colorNeutralBackground1Hover: '#27395d',
  colorNeutralBackground3: '#2b2d30',
  colorNeutralStroke1: '#8f939c',
  colorNeutralStroke2: '#43454a',
  colorBrandBackground: BLUE[80],
  colorBrandForeground1: BLUE[110],
  colorBrandForegroundLink: BLUE[110],
  colorBrandBackground2: '#27395d',
}

export const THEMES = {
  light: { ...createLightTheme(BLUE), ...READABLE, ...LIGHT },
  dark: { ...createDarkTheme(BLUE), ...READABLE, ...DARK },
}
