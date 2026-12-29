import dotenv from "dotenv"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const projectRoot = path.resolve(__dirname, "../..")
dotenv.config({ path: path.resolve(projectRoot, ".env") })

export interface AppConfig {
  cursorApiKey: string
  cursorModel: string
  agentRuntime: "local" | "cloud"
  cloudRepoUrl: string
  atlassianEmail: string
  atlassianApiToken: string
  jiraCloudId: string
  jiraProjectKey: string
  jiraSiteUrl: string
  jiraBoardId: number
  backendPort: number
  frontendPort: number
}

function sanitizeApiToken(token: string): string {
  return token.replace(/=3D/gi, "=").trim()
}

export function loadConfig(): AppConfig {
  return {
    cursorApiKey: process.env.CURSOR_API_KEY?.trim() || "",
    cursorModel: process.env.CURSOR_MODEL?.trim() || "composer-2.5",
    agentRuntime: (process.env.AGENT_RUNTIME?.trim() === "cloud" ? "cloud" : "local") as "local" | "cloud",
    cloudRepoUrl: process.env.CLOUD_REPO_URL?.trim() || "https://github.com/user/jira-ai-automation",
    atlassianEmail: process.env.ATLASSIAN_EMAIL?.trim() || "",
    atlassianApiToken: sanitizeApiToken(process.env.ATLASSIAN_API_TOKEN?.trim() || ""),
    jiraCloudId: process.env.JIRA_CLOUD_ID?.trim() || "d1b6f1a7-aa7b-42a2-a5fe-49e8c8cab17e",
    jiraProjectKey: process.env.JIRA_PROJECT_KEY?.trim() || "AAD",
    jiraSiteUrl: process.env.JIRA_SITE_URL?.trim() || "https://naganesan09.atlassian.net",
    jiraBoardId: Number(process.env.JIRA_BOARD_ID || 34),
    backendPort: Number(process.env.BACKEND_PORT || 8080),
    frontendPort: Number(process.env.FRONTEND_PORT || 3000),
  }
}

export const config = loadConfig()

export function requireConfig(): AppConfig {
  if (!config.cursorApiKey) {
    throw new Error("Missing CURSOR_API_KEY — add it to .env (see .env.example)")
  }
  return config
}
