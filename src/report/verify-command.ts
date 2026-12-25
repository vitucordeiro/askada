export type FileOptions = {
  rules?: string
  setup?: string
  source?: string
  allowHost?: string[]
}

const DOUBLE_QUOTED = /^[\w\s/:.,@%+=~-]*$/

export function createVerifyCommand(
  command: "test" | "diff",
  options: FileOptions & { route?: string },
): string {
  const { route, rules, setup, source, allowHost = [] } = options
  const values = [
    ["--route", route],
    ["--rules", rules],
    ["--setup", setup],
    ["--source", source],
    ...allowHost.map((host) => ["--allow-host", host]),
  ].flatMap(([name, value]) => (value === undefined ? [] : [`${name} ${quote(value)}`]))
  return [`npx askada ${command}`, ...values].join(" ")
}

function quote(value: string): string {
  return DOUBLE_QUOTED.test(value) ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`
}
