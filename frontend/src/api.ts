const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080"

export interface HealthResponse {
  status: string
  provider: string
  chatProvider?: string
  model: string
  agentRuntime?: string
  jiraProject: string
  jiraSite: string
  mcpServers?: string[]
  mcpEndpoint?: string
  mcpAuth: string
}

export interface ToolStep {
  tool: string
  args: Record<string, unknown>
  jsonResult: unknown
}

export interface ChatResponse {
  reply: string
  sessionId: string
  agentId: string
  runId: string
  provider?: string
  toolSteps?: ToolStep[]
}

export interface JiraIssueSummary {
  key: string
  summary: string
  status: string
  statusCategory: string
  priority: string
  issueType: string
  assignee: string | null
  labels: string[]
  updated: string
  url: string
}

export interface JiraSprintSummary {
  id: number
  name: string
  state: string
  goal?: string
  startDate?: string
  endDate?: string
  issueCount: number
  doneCount: number
}

export interface DashboardData {
  projectKey: string
  siteUrl: string
  boardId: number
  boardUrl: string
  generatedAt: string
  stats: {
    total: number
    todo: number
    inProgress: number
    done: number
    unassigned: number
    updatedThisWeek: number
    byStatus: Record<string, number>
    byPriority: Record<string, number>
    byType: Record<string, number>
  }
  activeSprint: JiraSprintSummary | null
  sprints: JiraSprintSummary[]
  recentIssues: JiraIssueSummary[]
  topLabels: Array<{ name: string; count: number }>
}

export interface JiraConfig {
  projectKey: string
  siteUrl: string
  boardId: number
  boardUrl: string
  hasCredentials: boolean
  mcpEndpoint: string
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || "Request failed")
  return data
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`)
  if (!res.ok) throw new Error("Backend unavailable")
  return res.json()
}

export async function fetchDashboard(): Promise<DashboardData> {
  return parseJson(await fetch(`${API_BASE}/api/jira/dashboard`))
}

export async function fetchJiraConfig(): Promise<JiraConfig> {
  return parseJson(await fetch(`${API_BASE}/api/jira/config`))
}

export async function searchJiraIssues(jql: string, maxResults = 50) {
  return parseJson<{ total: number; issues: JiraIssueSummary[] }>(
    await fetch(`${API_BASE}/api/jira/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jql, maxResults }),
    })
  )
}

export async function createJiraIssue(input: {
  summary: string
  description?: string
  issueType?: string
  priority?: string
  labels?: string[]
}) {
  return parseJson<{ key: string; url: string; summary: string }>(
    await fetch(`${API_BASE}/api/jira/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    })
  )
}

export async function fetchSprintDetails(sprintId: number) {
  return parseJson<{ sprint: JiraSprintSummary; issues: JiraIssueSummary[] }>(
    await fetch(`${API_BASE}/api/jira/sprints/${sprintId}`)
  )
}

export async function sendChatMessage(message: string, sessionId?: string): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, sessionId }),
  })
  return parseJson(res)
}

export async function resetChatSession(sessionId: string) {
  return parseJson<{ ok: boolean; sessionId: string }>(
    await fetch(`${API_BASE}/api/chat/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    })
  )
}
