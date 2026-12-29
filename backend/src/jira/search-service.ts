import type { JiraRestClient } from "./rest-client.js"

const DEFAULT_FIELDS = [
  "summary",
  "status",
  "priority",
  "assignee",
  "issuetype",
  "updated",
  "labels",
]

export interface JiraSearchIssueRaw {
  key: string
  fields: {
    summary: string
    updated: string
    labels?: string[]
    assignee?: { displayName?: string } | null
    priority?: { name?: string } | null
    issuetype?: { name?: string } | null
    status?: { name?: string; statusCategory?: { key?: string } } | null
  }
}

interface JqlSearchResponse {
  issues?: JiraSearchIssueRaw[]
  total?: number
  nextPageToken?: string
  isLast?: boolean
}

export async function searchJql(
  client: JiraRestClient,
  input: {
    jql: string
    maxResults?: number
    fields?: string[]
    nextPageToken?: string
  }
): Promise<JqlSearchResponse> {
  const body: Record<string, unknown> = {
    jql: input.jql,
    maxResults: input.maxResults ?? 100,
    fields: input.fields ?? DEFAULT_FIELDS,
  }

  if (input.nextPageToken) body.nextPageToken = input.nextPageToken

  return (await client.jiraFetch("/rest/api/3/search/jql", {
    method: "POST",
    body: JSON.stringify(body),
  })) as JqlSearchResponse
}

export async function searchJqlAll(
  client: JiraRestClient,
  jql: string,
  pageSize = 100
): Promise<JiraSearchIssueRaw[]> {
  const issues: JiraSearchIssueRaw[] = []
  let nextPageToken: string | undefined

  while (true) {
    const data = await searchJql(client, { jql, maxResults: pageSize, nextPageToken })
    issues.push(...(data.issues ?? []))

    if (data.isLast || !data.nextPageToken || !data.issues?.length) break
    nextPageToken = data.nextPageToken
  }

  return issues
}
