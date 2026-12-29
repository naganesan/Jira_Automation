import { Agent } from "@cursor/sdk"
import type { McpServerConfig, SDKAgent, SettingSource } from "@cursor/sdk"
import { config, projectRoot, requireConfig } from "./config.js"

const ATLASSIAN_MCP_URL = "https://mcp.atlassian.com/v1/mcp/authv2"

const SYSTEM_PROMPT = `You are a Jira automation assistant connected to Atlassian MCP and jira-sprint MCP tools.

Default site: ${config.jiraSiteUrl}
Default cloud ID: ${config.jiraCloudId}
Default project key: ${config.jiraProjectKey}
Default board ID: ${config.jiraBoardId}

Rules:
- Use Atlassian MCP for official Rovo tools when available
- Use **jira-python** MCP for JQL search, create issue, sprint CRUD, project stats (Python Jira REST)
- Use **jira-sprint** MCP as alternative for sprint operations (Node)
- Prefer jira-python tools: jira_search_jql, jira_create_issue, jira_list_sprints, jira_move_issues_to_sprint
- For "create sprint X and assign issues": call ensureSprintWithIssues with name, issueKeys, and renameFrom if renaming an existing sprint (e.g. renameFrom "Demo Sprint" → name "Dinesh Demo")
- Before creating issues, ask for missing details: project key, issue type, summary, description, priority
- When planning stories, propose a structure first and ask for confirmation before bulk creation
- For sprint planning, search issues with JQL, then use jira-sprint tools to create/rename sprints and moveIssuesToSprint
- Always return created issue keys, sprint names/IDs, and links like ${config.jiraSiteUrl}/browse/KEY
- Confirm before creating more than 3 issues at once
- Be concise and helpful in chat responses`

export interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

export interface ChatResult {
  reply: string
  agentId: string
  runId: string
  history: ChatMessage[]
}

export function buildPrompt(userMessage: string, history: ChatMessage[]): string {
  const historyText = history
    .slice(-10)
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n\n")

  if (!historyText) return `${SYSTEM_PROMPT}\n\nUser message:\n${userMessage}`

  return `${SYSTEM_PROMPT}\n\nConversation so far:\n${historyText}\n\nUser message:\n${userMessage}`
}

export function getMcpServers(): Record<string, McpServerConfig> {
  const sprintEnv = {
    JIRA_SITE_URL: config.jiraSiteUrl,
    ATLASSIAN_EMAIL: config.atlassianEmail,
    ATLASSIAN_API_TOKEN: config.atlassianApiToken,
    JIRA_BOARD_ID: String(config.jiraBoardId),
  }

  const jiraPython: McpServerConfig = {
    type: "stdio",
    command: "bash",
    args: [`${projectRoot}/mcp-jira-python/run.sh`],
  }

  const jiraSprint: McpServerConfig = {
    type: "stdio",
    command: "npm",
    args: ["run", "sprint-mcp", "--prefix", "backend", "--silent"],
    env: sprintEnv,
  }

  if (config.atlassianEmail && config.atlassianApiToken) {
    const basicAuth = Buffer.from(
      `${config.atlassianEmail}:${config.atlassianApiToken}`
    ).toString("base64")

    return {
      atlassian: {
        type: "http",
        url: ATLASSIAN_MCP_URL,
        headers: {
          Authorization: `Basic ${basicAuth}`,
        },
      },
      "jira-sprint": jiraSprint,
      "jira-python": jiraPython,
    }
  }

  return {
    atlassian: {
      type: "stdio",
      command: "npx",
      args: ["-y", "mcp-remote@latest", ATLASSIAN_MCP_URL],
    },
    "jira-sprint": jiraSprint,
    "jira-python": jiraPython,
  }
}

export function getAgentOptions() {
  const cfg = requireConfig()
  const base = {
    apiKey: cfg.cursorApiKey,
    model: { id: cfg.cursorModel },
    mcpServers: getMcpServers(),
  }

  if (cfg.agentRuntime === "cloud") {
    return {
      ...base,
      cloud: {
        repos: [{ url: cfg.cloudRepoUrl }],
      },
    }
  }

  return {
    ...base,
    local: {
      cwd: projectRoot,
      settingSources: ["project"] as SettingSource[],
    },
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function isTransientAgentError(error: unknown): boolean {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase()
  return (
    message.includes("econnreset") ||
    message.includes("connecterror") ||
    message.includes("[aborted]") ||
    message.includes("socket hang up") ||
    message.includes("network") ||
    message.includes("already has active run")
  )
}

export async function runCursorChat(
  agent: SDKAgent,
  userMessage: string,
  history: ChatMessage[]
): Promise<ChatResult> {
  let run
  try {
    run = await agent.send(buildPrompt(userMessage, history))
  } catch (error) {
    throw error
  }

  let reply = ""

  try {
    for await (const event of run.stream()) {
      if (event.type === "assistant") {
        for (const block of event.message.content) {
          if (block.type === "text") reply += block.text
        }
      }
    }

    const result = await run.wait()

    if (result.status === "error") {
      throw new Error(`Cursor agent run failed: ${result.id}`)
    }

    const finalReply = reply.trim() || result.result?.trim() || "Done. Check Jira for updates."

    return {
      reply: finalReply,
      agentId: agent.agentId,
      runId: result.id,
      history: [
        ...history,
        { role: "user", content: userMessage },
        { role: "assistant", content: finalReply },
      ],
    }
  } catch (error) {
    throw error
  }
}

export async function createAgentWithRetry(maxAttempts = 3): Promise<SDKAgent> {
  let lastError: unknown

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await Agent.create(getAgentOptions())
    } catch (error) {
      lastError = error
      if (!isTransientAgentError(error) || attempt === maxAttempts) break
      await sleep(800 * attempt)
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to connect to Cursor agent after multiple attempts")
}
