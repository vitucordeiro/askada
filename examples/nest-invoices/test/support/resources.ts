import type { Client } from "./api.ts"

export type Item = { id: string; tenant: string; [field: string]: unknown }

export const RESOURCES = {
  invoices: {
    path: "/invoices",
    textField: "description",
    fields: (marker: string) => ({ description: marker, amount: 10 }),
  },
  customers: {
    path: "/customers",
    textField: "name",
    fields: (marker: string) => ({ name: marker }),
  },
}

export type ResourceName = keyof typeof RESOURCES

export async function createItem(client: Client, name: ResourceName, marker: string) {
  const { path, fields } = RESOURCES[name]
  const reply = await client("POST", path, fields(marker))
  if (reply.status !== 201) {
    throw new Error(`Creating a record in ${name} returned ${reply.status}`)
  }
  return reply.body as Item
}
