import type { JiraRestClient } from "./rest-client.js"
import { searchJql, searchJqlAll, type JiraSearchIssueRaw } from "./search-service.js"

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

interface JiraSearchIssue extends JiraSearchIssueRaw {}

function mapIssue(client: JiraRestClient, issue: JiraSearchIssue): JiraIssueSummary {
  return {
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status?.name ?? "Unknown",
    statusCategory: issue.fields.status?.statusCategory?.key ?? "undefined",
    priority: issue.fields.priority?.name ?? "None",
    issueType: issue.fields.issuetype?.name ?? "Issue",
    assignee: issue.fields.assignee?.displayName ?? null,
    labels: issue.fields.labels ?? [],
    updated: issue.fields.updated,
    url: `${client.siteUrl}/browse/${issue.key}`,
  }
}

async function searchAllIssues(client: JiraRestClient, jql: string): Promise<JiraIssueSummary[]> {
  const raw = await searchJqlAll(client, jql)
  return raw.map((issue) => mapIssue(client, issue))
}

async function getSprintIssueCounts(client: JiraRestClient, sprintId: number) {
  const data = (await client.jiraFetch(
    `/rest/agile/1.0/sprint/${sprintId}/issue?maxResults=200&fields=status`
  )) as {
    issues?: Array<{ fields?: { status?: { statusCategory?: { key?: string } } } }>
  }

  const issues = data.issues ?? []
  const doneCount = issues.filter((i) => i.fields?.status?.statusCategory?.key === "done").length
  return { issueCount: issues.length, doneCount }
}

async function listSprints(client: JiraRestClient) {
  const data = (await client.jiraFetch(
    `/rest/agile/1.0/board/${client.boardId}/sprint?state=active,future,closed&maxResults=50`
  )) as {
    values?: Array<{
      id: number
      name: string
      state: string
      goal?: string
      startDate?: string
      endDate?: string
    }>
  }
  return data.values ?? []
}

function countBy<T>(items: T[], getKey: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const item of items) {
    const key = getKey(item) || "Unknown"
    counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}

function getWeekAgoIso() {
  const date = new Date()
  date.setDate(date.getDate() - 7)
  return date.toISOString().slice(0, 10)
}

export async function fetchDashboard(client: JiraRestClient): Promise<DashboardData> {
  const projectKey = client.projectKey
  const allIssues = await searchAllIssues(client, `project = ${projectKey} ORDER BY updated DESC`)

  const todo = allIssues.filter((i) => i.statusCategory === "new" || i.statusCategory === "undefined").length
  const inProgress = allIssues.filter((i) => i.statusCategory === "indeterminate").length
  const done = allIssues.filter((i) => i.statusCategory === "done").length
  const weekAgo = getWeekAgoIso()

  const labelCounts: Record<string, number> = {}
  for (const issue of allIssues) {
    for (const label of issue.labels) {
      labelCounts[label] = (labelCounts[label] ?? 0) + 1
    }
  }

  const topLabels = Object.entries(labelCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }))

  const sprintValues = await listSprints(client)
  const sprints: JiraSprintSummary[] = []

  for (const sprint of sprintValues.slice(0, 12)) {
    const counts = await getSprintIssueCounts(client, sprint.id)
    sprints.push({
      id: sprint.id,
      name: sprint.name,
      state: sprint.state,
      goal: sprint.goal,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
      issueCount: counts.issueCount,
      doneCount: counts.doneCount,
    })
  }

  const activeSprint = sprints.find((s) => s.state === "active") ?? null

  return {
    projectKey,
    siteUrl: client.siteUrl,
    boardId: client.boardId,
    boardUrl: `${client.siteUrl}/jira/software/projects/${projectKey}/boards/${client.boardId}`,
    generatedAt: new Date().toISOString(),
    stats: {
      total: allIssues.length,
      todo,
      inProgress,
      done,
      unassigned: allIssues.filter((i) => !i.assignee).length,
      updatedThisWeek: allIssues.filter((i) => i.updated.slice(0, 10) >= weekAgo).length,
      byStatus: countBy(allIssues, (i) => i.status),
      byPriority: countBy(allIssues, (i) => i.priority),
      byType: countBy(allIssues, (i) => i.issueType),
    },
    activeSprint,
    sprints,
    recentIssues: allIssues.slice(0, 12),
    topLabels,
  }
}

export async function fetchSprintDetails(client: JiraRestClient, sprintId: number) {
  const sprint = (await client.jiraFetch(`/rest/agile/1.0/sprint/${sprintId}`)) as {
    id: number
    name: string
    state: string
    goal?: string
    startDate?: string
    endDate?: string
  }

  const data = (await client.jiraFetch(
    `/rest/agile/1.0/sprint/${sprintId}/issue?maxResults=200&fields=summary,status,priority,assignee,issuetype,updated,labels`
  )) as { issues?: JiraSearchIssue[] }

  const issues = (data.issues ?? []).map((issue) => mapIssue(client, issue))

  return {
    sprint: {
      id: sprint.id,
      name: sprint.name,
      state: sprint.state,
      goal: sprint.goal,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
      issueCount: issues.length,
      doneCount: issues.filter((i) => i.statusCategory === "done").length,
    },
    issues,
  }
}

export { searchAllIssues, mapIssue }
