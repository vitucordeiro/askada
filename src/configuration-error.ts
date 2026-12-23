export type Problem = { message: string; line?: number }
export type LocatedProblem = Required<Problem>

export class ConfigurationError extends Error {
  readonly file: string
  readonly problems: Problem[]

  constructor(file: string, problems: Problem[]) {
    super(problems.map((problem) => describe(file, problem)).join("\n"))
    this.name = "ConfigurationError"
    this.file = file
    this.problems = problems
  }
}

function describe(file: string, { line, message }: Problem): string {
  return line === undefined ? `${file}: ${message}` : `${file}:${line}: ${message}`
}
