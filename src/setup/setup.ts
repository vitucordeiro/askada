export type Tenant = "A" | "B"
export type Actor = { tenant: Tenant; role: string }
export type Credentials = { headers: Record<string, string> }
export type Fixture = { id: string }

export type Resource = {
  create(input: { tenant: Tenant; marker: string }): Promise<Fixture>
  read(input: { tenant: Tenant; id: string }): Promise<unknown | null>
  find?(input: { tenant: Tenant; marker: string }): Promise<Fixture | null>
}

export type RouteSetup = {
  resource: string
  params?(fixture: Fixture): Record<string, string>
  body?(input: { marker: string }): unknown
}

export type Setup = {
  baseUrl: string
  login(actor: Actor): Promise<Credentials>
  resources: Record<string, Resource>
  routes: Record<string, RouteSetup>
}
