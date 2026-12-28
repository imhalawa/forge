const START_TOOL = /^mcp__.*forge.*__start-session$/u
const SESSION_ADDRESS = /claude:[A-Za-z0-9_-]+/u

export const startedSession = (tool: string, output: string | undefined): string | undefined =>
  START_TOOL.test(tool) ? output?.match(SESSION_ADDRESS)?.[0] : undefined
