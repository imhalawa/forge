export const chosenTab = (tabs: string[], kept: string | undefined, usual: string): string =>
  kept !== undefined && tabs.includes(kept) ? kept : usual
