export const HEADING = 'This message was sent to you while you were working. Answer it now, then continue your task:'

export const midTurnText = (messages: { id: number; text: string }[]): string | undefined => {
  if (messages.length === 0) return undefined
  return [HEADING, ...messages.map(message => message.text)].join('\n\n')
}
