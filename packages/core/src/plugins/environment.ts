const PASSED_ON = [
  'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LC_ALL', 'TMPDIR', 'XDG_CONFIG_HOME', 'SSH_AUTH_SOCK',
]
const FORGE_PREFIX = 'FORGE_'

export const pluginEnvironment = (forgeFolder: string, socket: string): Record<string, string> => {
  const isPassedOn = (name: string) => PASSED_ON.includes(name) || name.startsWith(FORGE_PREFIX)
  const passedOn = Object.entries(process.env).filter(([name, value]) => isPassedOn(name) && value !== undefined)
  const environment = Object.fromEntries(passedOn) as Record<string, string>
  return { ...environment, FORGE_HOME: forgeFolder, FORGE_SOCKET: socket }
}
