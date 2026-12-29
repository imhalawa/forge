export const PANE_LEAST = 200
export const PANE_MOST = 1200
export const PANE_SHARE = 0.45

export const widestPane = (windowWidth: number): number =>
  Math.max(PANE_LEAST, Math.min(PANE_MOST, Math.round(windowWidth * PANE_SHARE)))

export const paneWidth = (wanted: number, windowWidth: number): number =>
  Math.round(Math.min(widestPane(windowWidth), Math.max(PANE_LEAST, wanted)))
