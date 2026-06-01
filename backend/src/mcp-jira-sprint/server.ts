import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import dotenv from "dotenv"
import path from "path"
import { fileURLToPath } from "url"
import * as z from "zod"
import { createJiraClient } from "./jira-client.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, "../../../.env") })

function requireEnv(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Missing ${name} — add it to .env`)
  return value
}

function sanitizeApiToken(token: string): string {
  return token.replace(/=3D/gi, "=").trim()
}

const siteUrl = process.env.JIRA_SITE_URL?.trim() || "https://naganesan09.atlassian.net"
const email = requireEnv("ATLASSIAN_EMAIL")
const apiToken = sanitizeApiToken(requireEnv("ATLASSIAN_API_TOKEN"))
const boardId = Number(process.env.JIRA_BOARD_ID || 34)

const jira = createJiraClient({ siteUrl, email, apiToken, boardId })

function jsonResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  }
}

const mcpServer = new McpServer({
  name: "jira-sprint",
  version: "1.0.0",
})

mcpServer.registerTool(
  "listBoardSprints",
  {
    description: "List all sprints on the Jira board (active, future, and closed).",
    inputSchema: {
      boardId: z.number().optional().describe("Board ID (default: 34 for project AAD)"),
      state: z
        .string()
        .optional()
        .describe("Comma-separated states: active, future, closed (default: all three)"),
    },
  },
  async ({ state }) => {
    const sprints = await jira.listBoardSprints(state || "active,future,closed")
    return jsonResult({ boardId: jira.boardId, count: sprints.length, sprints })
  }
)

mcpServer.registerTool(
  "findSprintByName",
  {
    description: "Find a sprint by exact name on the board.",
    inputSchema: {
      name: z.string().describe("Sprint name to search for"),
    },
  },
  async ({ name }) => {
    const sprint = await jira.findSprintByName(name)
    return jsonResult({ found: Boolean(sprint), sprint })
  }
)

mcpServer.registerTool(
  "createSprint",
  {
    description: "Create a new sprint on the Jira board.",
    inputSchema: {
      name: z.string().describe("Sprint name"),
      goal: z.string().optional().describe("Sprint goal"),
      startDate: z.string().optional().describe("ISO start date"),
      endDate: z.string().optional().describe("ISO end date"),
    },
  },
  async (input) => {
    const sprint = await jira.createSprint(input)
    return jsonResult({ created: true, sprint })
  }
)

mcpServer.registerTool(
  "updateSprint",
  {
    description: "Rename or update an existing sprint (use this to rename Demo Sprint to Dinesh Demo).",
    inputSchema: {
      sprintId: z.number().describe("Sprint ID"),
      name: z.string().optional().describe("New sprint name"),
      goal: z.string().optional().describe("Sprint goal"),
      state: z.enum(["future", "active", "closed"]).optional().describe("Sprint state"),
    },
  },
  async ({ sprintId, ...updates }) => {
    const sprint = await jira.updateSprint(sprintId, updates)
    return jsonResult({ updated: true, sprint })
  }
)

mcpServer.registerTool(
  "moveIssuesToSprint",
  {
    description: "Move Jira issue keys into a sprint.",
    inputSchema: {
      sprintId: z.number().describe("Target sprint ID"),
      issueKeys: z.array(z.string()).describe("Issue keys, e.g. AAD-43"),
    },
  },
  async ({ sprintId, issueKeys }) => {
    await jira.moveIssuesToSprint(sprintId, issueKeys)
    return jsonResult({ sprintId, moved: issueKeys })
  }
)

mcpServer.registerTool(
  "ensureSprintWithIssues",
  {
    description:
      "Find or create a sprint by name and assign issues. Optionally rename an existing sprint (e.g. Demo Sprint → Dinesh Demo).",
    inputSchema: {
      name: z.string().describe("Target sprint name"),
      issueKeys: z.array(z.string()).describe("Issue keys to assign"),
      renameFrom: z
        .string()
        .optional()
        .describe('If target sprint missing, rename this sprint instead (e.g. "Demo Sprint")'),
      goal: z.string().optional().describe("Sprint goal when creating or renaming"),
    },
  },
  async (input) => {
    const result = await jira.ensureSprintWithIssues(input)
    return jsonResult(result)
  }
)

async function main() {
  const transport = new StdioServerTransport()
  await mcpServer.connect(transport)
}

main().catch((error) => {
  console.error("jira-sprint MCP error:", error)
  process.exit(1)
})
