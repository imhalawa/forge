const isMac = navigator.platform.startsWith('Mac')

export const withCommandKey = (key: string): string => `${isMac ? '⌘' : 'Ctrl'} ${key}`
