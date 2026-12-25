import type { Setup } from "askada"
import setup from "../askada.setup.ts"

export default {
  ...setup,
  routes: { ...setup.routes, "GET /reports/export": { resource: "customers" } },
} satisfies Setup
