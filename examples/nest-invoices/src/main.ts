import { parseMode } from "./mode.ts"
import { parsePort } from "./port.ts"
import { startServer } from "./server.ts"

const mode = parseMode(process.env.SAMPLE_MODE)
const app = await startServer(mode, parsePort(process.env.PORT))

console.log(`Sample API in ${mode} mode at ${await app.getUrl()}`)
