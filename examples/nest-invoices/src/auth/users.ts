export const TENANTS = ["A", "B"] as const
export const ROLES = ["admin", "editor", "viewer"] as const

export type Tenant = (typeof TENANTS)[number]
export type Role = (typeof ROLES)[number]
export type User = { tenant: Tenant; role: Role }

const users = new Map<string, User>(
  TENANTS.flatMap((tenant) =>
    ROLES.map((role) => [`${role}@${tenant.toLowerCase()}.example`, { tenant, role }] as const),
  ),
)

export function findUser(email: unknown): User | undefined {
  return typeof email === "string" ? users.get(email) : undefined
}
