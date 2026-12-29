import { config, type AppConfig } from "../config.js"

export interface JiraRestClient {
  jiraFetch: (path: string, init?: RequestInit) => Promise<unknown>
  siteUrl: string
  boardId: number
  projectKey: string
}

function getAuthHeader(email: string, apiToken: string): string {
  return `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`
}

export function createJiraRestClient(cfg: Pick<AppConfig, "jiraSiteUrl" | "atlassianEmail" | "atlassianApiToken" | "jiraBoardId" | "jiraProjectKey">): JiraRestClient {
  const baseUrl = cfg.jiraSiteUrl.replace(/\/$/, "")
  const headers = {
    Authorization: getAuthHeader(cfg.atlassianEmail, cfg.atlassianApiToken),
    Accept: "application/json",
    "Content-Type": "application/json",
  }

  async function jiraFetch(path: string, init?: RequestInit) {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { ...headers, ...(init?.headers || {}) },
    })

    const text = await response.text()
    let body: unknown = null
    if (text) {
      try {
        body = JSON.parse(text)
      } catch {
        body = text
      }
    }

    if (!response.ok) {
      const message =
        typeof body === "object" && body && "errorMessages" in body
          ? (body as { errorMessages?: string[] }).errorMessages?.join(", ")
          : text || response.statusText
      throw new Error(`Jira API ${response.status}: ${message}`)
    }

    return body
  }

  return {
    jiraFetch,
    siteUrl: baseUrl,
    boardId: cfg.jiraBoardId,
    projectKey: cfg.jiraProjectKey,
  }
}

export function getAppJiraClient(): JiraRestClient {
  if (!config.atlassianEmail || !config.atlassianApiToken) {
    throw new Error("Missing ATLASSIAN_EMAIL or ATLASSIAN_API_TOKEN in .env")
  }
  return createJiraRestClient(config)
}
