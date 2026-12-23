const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"]
const PROTOCOLS = ["http:", "https:"]

export function findBaseUrlProblem(value: string, allowedHosts: string[]): string | undefined {
  if (!URL.canParse(value)) {
    return "expected an address, such as http://localhost:3000"
  }
  const { protocol, hostname } = new URL(value)
  if (!PROTOCOLS.includes(protocol)) {
    return "expected an address that starts with http:// or https://"
  }
  const accepted = [...LOOPBACK_HOSTS, ...allowedHosts.map((host) => host.toLowerCase())]
  if (!accepted.includes(hostname)) {
    return `the host ${hostname} is not this machine. askada creates and deletes records, so other hosts need --allow-host ${hostname}`
  }
  return undefined
}
