const HEADING = 'The user wrote this while you were working. Answer it now, then go on:'

export const midTurnText = (messages: { id: number; text: string }[]): string | undefined => {
  if (messages.length === 0) return undefined
  return [HEADING, ...messages.map(message => message.text)].join('\n\n')
}
