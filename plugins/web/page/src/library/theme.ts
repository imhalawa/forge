import { type BrandVariants, createDarkTheme, createLightTheme } from '@fluentui/react-components'

const READABLE = {
  fontFamilyBase: 'Geist, system-ui, sans-serif',
  fontFamilyMonospace: "'Geist Mono', ui-monospace, monospace",
  fontSizeBase100: '13px',
  fontSizeBase200: '13px',
  lineHeightBase100: '16px',
  lineHeightBase200: '18px',
  fontWeightMedium: 400,
  fontWeightSemibold: 400,
  fontWeightBold: 400,
}
const VIOLET: BrandVariants = {
  10: '#0d0620', 20: '#1a0f3c', 30: '#291660', 40: '#361d80', 50: '#43259c', 60: '#512fb5', 70: '#5f3bc9',
  80: '#6844d4', 90: '#7c5ce3', 100: '#8b6eea', 110: '#9a81ef', 120: '#a994f3', 130: '#b8a7f6', 140: '#c7baf9',
  150: '#d7cdfb', 160: '#eeeafd',
}
const LIGHT = {
  colorNeutralBackground2: '#faf9fc',
  colorNeutralBackground1Hover: '#f6f4fb',
  colorNeutralBackground3: '#f2f0f7',
  colorNeutralStroke2: '#e3e0eb',
}
const DARK = {
  colorNeutralBackground1: '#1a1821',
  colorNeutralBackground2: '#121017',
  colorNeutralBackground1Hover: '#24212e',
  colorNeutralBackground3: '#282433',
  colorNeutralStroke2: '#35303f',
  colorNeutralStroke1: '#625b70',
  colorBrandForeground1: VIOLET[120],
  colorBrandForegroundLink: VIOLET[120],
  colorBrandBackground2: '#2a2147',
}

export const THEMES = {
  light: { ...createLightTheme(VIOLET), ...READABLE, ...LIGHT },
  dark: { ...createDarkTheme(VIOLET), ...READABLE, ...DARK },
}
