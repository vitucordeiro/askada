export const RULES_TEMPLATE = `roles: [admin, member]

routes: {}
`

export const SETUP_TEMPLATE = `import type { Actor, Credentials, Setup } from "askada"

async function login({ tenant, role }: Actor): Promise<Credentials> {
  throw new Error(\`Return the request headers of a \${role} from tenant \${tenant}\`)
}

export default {
  baseUrl: "http://127.0.0.1:3000",
  login,
  resources: {},
  routes: {},
} satisfies Setup
`
