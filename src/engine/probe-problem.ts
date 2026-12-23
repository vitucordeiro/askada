export class ProbeProblem extends Error {
  readonly isUncovered: boolean

  constructor(message: string, options: { isUncovered: boolean } = { isUncovered: false }) {
    super(message)
    this.name = "ProbeProblem"
    this.isUncovered = options.isUncovered
  }
}

export async function attempt<T>(
  description: string,
  timeoutMs: number,
  action: () => T | Promise<T>,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new ProbeProblem(`${description} did not finish in time`)),
      timeoutMs,
    )
  })
  try {
    return await Promise.race([invoke(action), timeout])
  } catch (error) {
    throw error instanceof ProbeProblem ? error : new ProbeProblem(`${description} failed`)
  } finally {
    clearTimeout(timer)
  }
}

async function invoke<T>(action: () => T | Promise<T>): Promise<T> {
  return action()
}
