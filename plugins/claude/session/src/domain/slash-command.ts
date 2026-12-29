const SLASH_COMMAND = /^\/([\w:-]+)(?:\s+([\s\S]*))?$/u

export const slashCommandIn = (text: string): { command: string; args: string } | undefined => {
  const [, command, args = ''] = SLASH_COMMAND.exec(text.trim()) ?? []
  return command ? { command, args } : undefined
}
