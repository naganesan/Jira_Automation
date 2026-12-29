import { spawn } from "child_process"
import path from "path"
import { projectRoot } from "../config.js"

export interface PythonToolCallResult {
  ok: boolean
  tool: string
  result?: unknown
  error?: string
}

const PYTHON_DIR = path.join(projectRoot, "mcp-jira-python")
const PYTHON_BIN = path.join(PYTHON_DIR, ".venv/bin/python")
const INVOKE_SCRIPT = path.join(PYTHON_DIR, "invoke_tool.py")

export const PYTHON_TOOL_NAMES = [
  "jira_health",
  "jira_search_jql",
  "jira_get_issue",
  "jira_create_issue",
  "jira_list_sprints",
  "jira_create_sprint",
  "jira_update_sprint",
  "jira_move_issues_to_sprint",
  "jira_project_stats",
] as const

export const OPENAI_TOOL_DEFINITIONS = [
  {
    type: "function" as const,
    function: {
      name: "jira_health",
      description: "Verify Jira API credentials and connectivity",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_search_jql",
      description: "Search Jira issues with JQL",
      parameters: {
        type: "object",
        properties: {
          jql: { type: "string", description: "JQL query" },
          max_results: { type: "number", description: "Max issues to return" },
        },
        required: ["jql"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_get_issue",
      description: "Get one issue by key e.g. AAD-1",
      parameters: {
        type: "object",
        properties: { issue_key: { type: "string" } },
        required: ["issue_key"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_create_issue",
      description: "Create a Jira issue in the default project",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string" },
          issue_type: { type: "string", description: "Story, Task, Bug, Epic" },
          description: { type: "string" },
          labels: { type: "string", description: "Comma-separated labels" },
          priority: { type: "string" },
        },
        required: ["summary"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_list_sprints",
      description: "List sprints on the configured board",
      parameters: {
        type: "object",
        properties: {
          states: { type: "string", description: "e.g. active,future,closed" },
        },
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_create_sprint",
      description: "Create a new sprint",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          goal: { type: "string" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_update_sprint",
      description: "Rename or update a sprint",
      parameters: {
        type: "object",
        properties: {
          sprint_id: { type: "number" },
          name: { type: "string" },
          goal: { type: "string" },
        },
        required: ["sprint_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_move_issues_to_sprint",
      description: "Move comma-separated issue keys into a sprint",
      parameters: {
        type: "object",
        properties: {
          sprint_id: { type: "number" },
          issue_keys: { type: "string", description: "AAD-1,AAD-2" },
        },
        required: ["sprint_id", "issue_keys"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "jira_project_stats",
      description: "Project stats by status and priority",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
]

export async function invokePythonTool(
  toolName: string,
  args: Record<string, unknown> = {}
): Promise<PythonToolCallResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      PYTHON_BIN,
      [INVOKE_SCRIPT, toolName, JSON.stringify(args)],
      { cwd: PYTHON_DIR, env: process.env }
    )

    let stdout = ""
    let stderr = ""

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString()
    })
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString()
    })

    child.on("error", reject)
    child.on("close", (code) => {
      const line = stdout.trim().split("\n").pop() || stdout.trim()
      if (!line) {
        reject(new Error(stderr || `Python tool ${toolName} failed (code ${code})`))
        return
      }
      try {
        resolve(JSON.parse(line) as PythonToolCallResult)
      } catch {
        reject(new Error(`Invalid JSON from python tool: ${line.slice(0, 200)}`))
      }
    })
  })
}
