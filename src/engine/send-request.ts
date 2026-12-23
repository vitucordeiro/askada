import type { Method } from "../route.ts"
import type { Credentials } from "../setup/setup.ts"

export type ProbeRequest = {
  method: Method
  url: string
  credentials: Credentials
  body?: unknown
}
export type Answer = { status: number; text: string } | { problem: string }

export async function sendRequest(request: ProbeRequest, timeoutMs: number): Promise<Answer> {
  try {
    const response = await fetch(request.url, {
      ...createOptions(request),
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    })
    return { status: response.status, text: await response.text() }
  } catch (error) {
    return { problem: isTimeout(error) ? "the request timed out" : "the request failed" }
  }
}

function createOptions({ method, credentials, body }: ProbeRequest): RequestInit {
  const headers = new Headers(credentials.headers)
  if (body === undefined) {
    return { method, headers }
  }
  if (!headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }
  return { method, headers, body: JSON.stringify(body) }
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError"
}
