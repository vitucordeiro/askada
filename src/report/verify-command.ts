export type FileOptions = {
  rules?: string
  setup?: string
  source?: string
  allowHost?: string[]
}

const DOUBLE_QUOTED = /^[\w\s/:.,@%+=~-]*$/

export function createVerifyCommand(route: string, options: FileOptions): string {
  const { rules, setup, source, allowHost = [] } = options
  const extra = [
    ["--rules", rules],
    ["--setup", setup],
    ["--source", source],
    ...allowHost.map((host) => ["--allow-host", host]),
  ].flatMap(([name, value]) => (value === undefined ? [] : [`${name} ${quote(value)}`]))
  return ["npx askada test", `--route ${quote(route)}`, ...extra].join(" ")
}

function quote(value: string): string {
  return DOUBLE_QUOTED.test(value) ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`
}
