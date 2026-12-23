export const logProblem = (error: unknown): void => {
  const text = error instanceof Error ? (error.stack ?? error.message) : String(error)
  const time = new Date().toISOString()
  process.stderr.write(`${time} ${text}\n`)
}

export const runSafely = async (work: () => unknown): Promise<void> => {
  try {
    await work()
  } catch (error) {
    logProblem(error)
  }
}
