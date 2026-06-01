import { config } from "../config.js"

export async function jiraFetch(path: string, init?: RequestInit) {
  const auth = Buffer.from(`${config.atlassianEmail}:${config.atlassianApiToken}`).toString("base64")
  const baseUrl = config.jiraSiteUrl.replace(/\/$/, "")
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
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
    const errors =
      typeof body === "object" && body && "errors" in body
        ? JSON.stringify((body as { errors?: unknown }).errors)
        : ""
    const msg =
      typeof body === "object" && body && "errorMessages" in body
        ? (body as { errorMessages?: string[] }).errorMessages?.join(", ")
        : text || response.statusText
    throw new Error(`Jira API ${response.status}: ${msg}${errors ? ` | ${errors}` : ""}`)
  }
  return body
}

export async function getInProgressTransitionId(issueKey: string): Promise<string | null> {
  const data = (await jiraFetch(`/rest/api/3/issue/${issueKey}/transitions`)) as {
    transitions?: { id: string; name: string; to?: { name?: string } }[]
  }
  const match = data.transitions?.find(
    (t) =>
      t.to?.name?.toLowerCase() === "in progress" ||
      t.name.toLowerCase() === "in progress" ||
      t.name.toLowerCase() === "start progress"
  )
  return match?.id ?? null
}

export async function transitionIssue(issueKey: string, transitionId: string): Promise<void> {
  await jiraFetch(`/rest/api/3/issue/${issueKey}/transitions`, {
    method: "POST",
    body: JSON.stringify({ transition: { id: transitionId } }),
  })
}

export async function transitionToInProgress(issueKey: string): Promise<"done" | "skipped" | "failed"> {
  const issue = (await jiraFetch(`/rest/api/3/issue/${issueKey}?fields=status,issuetype`)) as {
    fields?: { status?: { name?: string }; issuetype?: { name?: string } }
  }
  if (issue.fields?.status?.name?.toLowerCase() === "in progress") return "skipped"

  const transitionId = await getInProgressTransitionId(issueKey)
  if (!transitionId) return "failed"

  await transitionIssue(issueKey, transitionId)
  return "done"
}
