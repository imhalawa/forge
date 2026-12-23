export type ProblemDetail = {
  fix?: string
  url?: string
}

export type ProblemShape = ProblemDetail & {
  code: string
  message: string
}

const UNKNOWN_CODE = 'failed'
const UNKNOWN_MESSAGE = 'It failed without saying why.'

export class Problem extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly detail: ProblemDetail = {},
  ) {
    super(message)
  }

  toShape(): ProblemShape {
    return { code: this.code, message: this.message, ...this.detail }
  }
}

export const toProblem = (error: unknown): Problem => {
  if (error instanceof Problem) return error
  const message = error instanceof Error ? error.message : String(error)
  return new Problem(UNKNOWN_CODE, message)
}

export const fromShape = (shape: Partial<ProblemShape> = {}): Problem => {
  const { code = UNKNOWN_CODE, message = UNKNOWN_MESSAGE, fix, url } = shape
  return new Problem(code, message, { fix, url })
}
