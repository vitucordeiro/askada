import { createServer, type IncomingMessage } from "node:http"
import type { AddressInfo } from "node:net"
import { json } from "node:stream/consumers"
import { onTestFinished } from "vitest"
import type { Resource, Setup, Tenant } from "../../src/setup/setup.ts"

export type Note = { id: string; tenant: Tenant; text: string }
export type NotesRequest = {
  method: string
  path: string
  id: string
  role: string
  body: { text?: string } | undefined
  headers: IncomingMessage["headers"]
}
export type Reply = { status: number; body?: unknown; headers?: Record<string, string> }
export type Handler = (
  request: NotesRequest,
  notes: Map<string, Note>,
) => Reply | undefined | Promise<Reply | undefined>

export async function startNotesApi(handler: Handler) {
  const notes = new Map<string, Note>()
  const requests: NotesRequest[] = []
  const server = createServer(async (incoming, outgoing) => {
    const request = await readRequest(incoming)
    if (request.path !== "/") {
      requests.push(request)
    }
    const reply = await handler(request, notes)
    if (reply !== undefined) {
      outgoing.writeHead(reply.status, reply.headers).end(JSON.stringify(reply.body))
    }
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  onTestFinished(() => {
    server.closeAllConnections()
    server.close()
  })
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return { baseUrl, notes, requests, resource: createResource(notes) }
}

export function createNotesSetup(
  { baseUrl, resource }: { baseUrl: string; resource: Resource },
  routes: Setup["routes"],
): Setup {
  return {
    baseUrl,
    login: async ({ role }) => ({ headers: { "x-role": role } }),
    resources: { notes: resource },
    routes,
  }
}

function createResource(notes: Map<string, Note>): Required<Resource> {
  return {
    async create({ tenant, marker }) {
      const id = String(notes.size + 1)
      notes.set(id, { id, tenant, text: marker })
      return { id }
    },
    read: async ({ id }) => notes.get(id) ?? null,
    find: async ({ marker }) => [...notes.values()].find(({ text }) => text === marker) ?? null,
  }
}

async function readRequest(incoming: IncomingMessage): Promise<NotesRequest> {
  const { method = "", url = "", headers } = incoming
  const hasBody = headers["content-type"] === "application/json"
  return {
    method,
    path: url,
    id: decodeURIComponent(url.split("/")[2] ?? ""),
    role: String(headers["x-role"]),
    body: hasBody ? ((await json(incoming)) as { text?: string }) : undefined,
    headers,
  }
}
