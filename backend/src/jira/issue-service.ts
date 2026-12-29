import type { JiraRestClient } from "./rest-client.js"
import { mapIssue, searchAllIssues, type JiraIssueSummary } from "./dashboard-service.js"
import { searchJql } from "./search-service.js"

export type { JiraIssueSummary }

export interface CreateIssueInput {
  summary: string
  description?: string
  issueType: string
  priority?: string
  labels?: string[]
}

export interface CreateIssueResult {
  key: string
  url: string
  summary: string
}

async function getIssueTypeId(client: JiraRestClient, issueTypeName: string): Promise<string> {
  const normalized = issueTypeName.trim().toLowerCase()

  const data = (await client.jiraFetch(
    `/rest/api/3/issue/createmeta?projectKeys=${client.projectKey}&expand=projects.issuetypes`
  )) as {
    projects?: Array<{ issuetypes?: Array<{ id: string; name: string }> }>
  }

  const types = data.projects?.[0]?.issuetypes ?? []
  const match = types.find((t) => t.name.toLowerCase() === normalized)
  if (!match) throw new Error(`Issue type "${issueTypeName}" not found in project ${client.projectKey}`)
  return match.id
}

export async function searchIssues(
  client: JiraRestClient,
  jql: string,
  maxResults = 50
): Promise<{ total: number; issues: JiraIssueSummary[] }> {
  const data = await searchJql(client, { jql, maxResults })

  return {
    total: data.total ?? data.issues?.length ?? 0,
    issues: (data.issues ?? []).map((issue) => mapIssue(client, issue)),
  }
}

export async function createIssue(
  client: JiraRestClient,
  input: CreateIssueInput
): Promise<CreateIssueResult> {
  if (!input.summary.trim()) throw new Error("summary is required")

  const issueTypeId = await getIssueTypeId(client, input.issueType || "Story")

  const fields: Record<string, unknown> = {
    project: { key: client.projectKey },
    summary: input.summary.trim(),
    issuetype: { id: issueTypeId },
  }

  if (input.description?.trim()) {
    fields.description = {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: input.description.trim() }],
        },
      ],
    }
  }

  if (input.labels?.length) fields.labels = input.labels
  if (input.priority) fields.priority = { name: input.priority }

  const result = (await client.jiraFetch("/rest/api/3/issue", {
    method: "POST",
    body: JSON.stringify({ fields }),
  })) as { key: string }

  return {
    key: result.key,
    url: `${client.siteUrl}/browse/${result.key}`,
    summary: input.summary.trim(),
  }
}

export async function searchProjectIssues(
  client: JiraRestClient,
  maxResults = 50
): Promise<JiraIssueSummary[]> {
  return searchAllIssues(client, `project = ${client.projectKey} ORDER BY updated DESC`).then((issues) =>
    issues.slice(0, maxResults)
  )
}
