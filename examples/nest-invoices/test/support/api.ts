import { afterAll, beforeAll } from "vitest"
import type { Role, Tenant } from "../../src/auth/users.ts"
import type { SampleMode } from "../../src/mode.ts"
import { startServer } from "../../src/server.ts"

export type Reply = { status: number; body: unknown }
export type Client = (method: string, path: string, body?: unknown) => Promise<Reply>

export async function send(
  url: string,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<Reply> {
  const headers: Record<string, string> = { "content-type": "application/json" }
  if (options.token !== undefined) {
    headers.authorization = `Bearer ${options.token}`
  }
  const response = await fetch(`${url}${path}`, {
    method,
    headers,
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  })
  const text = await response.text()
  return { status: response.status, body: text === "" ? undefined : JSON.parse(text) }
}

export function useApi(mode: SampleMode) {
  let app: Awaited<ReturnType<typeof startServer>>
  let url: string

  beforeAll(async () => {
    app = await startServer(mode, 0)
    url = await app.getUrl()
  })
  afterAll(() => app.close())

  const anonymous: Client = (method, path, body) => send(url, method, path, { body })

  async function login(tenant: Tenant, role: Role): Promise<Client> {
    const email = `${role}@${tenant.toLowerCase()}.example`
    const reply = await anonymous("POST", "/auth/login", { email })
    const { token } = reply.body as { token: string }
    return (method, path, body) => send(url, method, path, { token, body })
  }

  return { anonymous, login }
}
