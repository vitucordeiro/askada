import { stringify } from "yaml"

export type WorkflowOptions = { start: string; health: string; port: number }

const BASE_BRANCH = `\${{ github.base_ref }}`
const API_LOG = `"$RUNNER_TEMP/api.log"`

export function createWorkflow({ start, health, port }: WorkflowOptions): string {
  const workflow = {
    name: "askada",
    on: "pull_request",
    permissions: { contents: "read" },
    jobs: {
      askada: {
        "runs-on": "ubuntu-latest",
        "timeout-minutes": 15,
        steps: [
          {
            uses: "actions/checkout@v7",
            with: { "fetch-depth": 0, "persist-credentials": false },
          },
          { uses: "actions/setup-node@v7", with: { "node-version": 24, cache: "npm" } },
          { run: "npm ci" },
          {
            name: "Start the API",
            run: `sh -c "$START_COMMAND" > ${API_LOG} 2>&1 &`,
            env: { START_COMMAND: start },
          },
          {
            name: "Wait for the API",
            "timeout-minutes": 1,
            run: 'until curl --silent --fail --output /dev/null "$HEALTH_URL"; do sleep 1; done',
            env: { HEALTH_URL: `http://127.0.0.1:${port}${health}` },
          },
          {
            name: "Check access",
            run: 'npx --no-install askada ci --base "origin/$BASE_BRANCH" --mode warn',
            env: { BASE_BRANCH: BASE_BRANCH },
          },
          { name: "Show the API output", if: "failure()", run: `cat ${API_LOG}` },
        ],
      },
    },
  }
  return stringify(workflow, { lineWidth: 0 })
}
