import { loadSetup } from "../../src/setup/load-setup.ts"

const [path = "", ...allowedHosts] = process.argv.slice(2)

try {
  const setup = await loadSetup(path, { allowedHosts })
  console.log(JSON.stringify({ baseUrl: setup.baseUrl, resources: Object.keys(setup.resources) }))
} catch (error) {
  console.log(JSON.stringify({ error: (error as Error).name, message: (error as Error).message }))
}
