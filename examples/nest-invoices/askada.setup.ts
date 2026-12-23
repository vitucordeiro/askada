import type { Actor, Credentials, Fixture, Resource, Setup, Tenant } from "askada"

type Item = Fixture & Record<string, unknown>

const baseUrl = `http://127.0.0.1:${process.env.PORT ?? 3000}`

async function login({ tenant, role }: Actor): Promise<Credentials> {
  const email = `${role}@${tenant.toLowerCase()}.example`
  const response = await send("POST", "/auth/login", {}, { email })
  const { token } = (await response.json()) as { token: string }
  return { headers: { authorization: `Bearer ${token}` } }
}

async function send(
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: unknown,
): Promise<Response> {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...headers, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (!response.ok && response.status !== 404) {
    throw new Error(`${method} ${path} returned ${response.status}`)
  }
  return response
}

async function sendAsAdmin(tenant: Tenant, method: string, path: string, body?: unknown) {
  const { headers } = await login({ tenant, role: "admin" })
  return send(method, path, headers, body)
}

function createResource(
  path: string,
  markerField: string,
  createBody: (marker: string) => unknown,
): Resource {
  return {
    async create({ tenant, marker }) {
      const response = await sendAsAdmin(tenant, "POST", path, createBody(marker))
      return (await response.json()) as Item
    },
    async read({ tenant, id }) {
      const response = await sendAsAdmin(tenant, "GET", `${path}/${encodeURIComponent(id)}`)
      return response.status === 404 ? null : response.json()
    },
    async find({ tenant, marker }) {
      const response = await sendAsAdmin(tenant, "GET", path)
      const items = (await response.json()) as Item[]
      return items.find((item) => item[markerField] === marker) ?? null
    },
  }
}

const invoiceBody = (marker: string) => ({ description: marker, amount: 10 })
const customerBody = (marker: string) => ({ name: marker })

export default {
  baseUrl,
  login,
  resources: {
    invoices: createResource("/invoices", "description", invoiceBody),
    customers: createResource("/customers", "name", customerBody),
  },
  routes: {
    "GET /invoices": { resource: "invoices" },
    "GET /invoices/:id": { resource: "invoices" },
    "GET /invoices/:id/summary": { resource: "invoices" },
    "POST /invoices": { resource: "invoices", body: ({ marker }) => invoiceBody(marker) },
    "PATCH /invoices/:id": { resource: "invoices", body: ({ marker }) => invoiceBody(marker) },
    "POST /invoices/:id/pay": { resource: "invoices" },
    "DELETE /invoices/:id": { resource: "invoices" },
    "GET /customers": { resource: "customers" },
    "GET /customers/:id": { resource: "customers" },
    "POST /customers": { resource: "customers", body: ({ marker }) => customerBody(marker) },
    "PATCH /customers/:id": { resource: "customers", body: ({ marker }) => customerBody(marker) },
    "DELETE /customers/:id": { resource: "customers" },
  },
} satisfies Setup
