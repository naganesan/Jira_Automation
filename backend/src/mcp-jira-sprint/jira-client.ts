export interface JiraSprint {
  id: number
  name: string
  state: string
  goal?: string
  startDate?: string
  endDate?: string
}

interface JiraClientConfig {
  siteUrl: string
  email: string
  apiToken: string
  boardId: number
}

function getAuthHeader(email: string, apiToken: string): string {
  return `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`
}

export function createJiraClient(config: JiraClientConfig) {
  const baseUrl = config.siteUrl.replace(/\/$/, "")
  const headers = {
    Authorization: getAuthHeader(config.email, config.apiToken),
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
      const errors =
        typeof body === "object" && body && "errors" in body
          ? JSON.stringify((body as { errors?: unknown }).errors)
          : ""
      const message =
        typeof body === "object" && body && "errorMessages" in body
          ? (body as { errorMessages?: string[] }).errorMessages?.join(", ")
          : text || response.statusText
      throw new Error(`Jira API ${response.status}: ${message}${errors ? ` | ${errors}` : ""}`)
    }

    return body
  }

  async function listBoardSprints(states = "active,future,closed"): Promise<JiraSprint[]> {
    const sprints: JiraSprint[] = []
    let startAt = 0
    const maxResults = 50

    while (true) {
      const data = (await jiraFetch(
        `/rest/agile/1.0/board/${config.boardId}/sprint?startAt=${startAt}&maxResults=${maxResults}&state=${states}`
      )) as { values?: JiraSprint[]; isLast?: boolean }

      sprints.push(...(data.values || []))
      if (data.isLast || !data.values?.length) break
      startAt += maxResults
    }

    return sprints
  }

  async function findSprintByName(name: string): Promise<JiraSprint | null> {
    const normalized = name.trim().toLowerCase()
    const sprints = await listBoardSprints()
    return sprints.find((s) => s.name.trim().toLowerCase() === normalized) || null
  }

  async function createSprint(input: {
    name: string
    goal?: string
    startDate?: string
    endDate?: string
  }): Promise<JiraSprint> {
    return (await jiraFetch("/rest/agile/1.0/sprint", {
      method: "POST",
      body: JSON.stringify({
        name: input.name,
        originBoardId: config.boardId,
        goal: input.goal,
        startDate: input.startDate,
        endDate: input.endDate,
      }),
    })) as JiraSprint
  }

  async function updateSprint(
    sprintId: number,
    input: { name?: string; goal?: string; state?: string; startDate?: string; endDate?: string }
  ): Promise<JiraSprint> {
    return (await jiraFetch(`/rest/agile/1.0/sprint/${sprintId}`, {
      method: "PUT",
      body: JSON.stringify(input),
    })) as JiraSprint
  }

  async function moveIssuesToSprint(sprintId: number, issueKeys: string[]): Promise<void> {
    if (!issueKeys.length) return

    await jiraFetch(`/rest/agile/1.0/sprint/${sprintId}/issue`, {
      method: "POST",
      body: JSON.stringify({ issues: issueKeys }),
    })
  }

  async function ensureSprintWithIssues(input: {
    name: string
    issueKeys: string[]
    renameFrom?: string
    goal?: string
  }): Promise<{ sprint: JiraSprint; movedIssueKeys: string[]; action: string }> {
    const issueKeys = [...new Set(input.issueKeys.map((k) => k.trim()).filter(Boolean))]
    let sprint = await findSprintByName(input.name)

    if (!sprint && input.renameFrom) {
      const source = await findSprintByName(input.renameFrom)
      if (source) {
        sprint = await updateSprint(source.id, { name: input.name, goal: input.goal })
        await moveIssuesToSprint(sprint.id, issueKeys)
        return {
          sprint,
          movedIssueKeys: issueKeys,
          action: `Renamed sprint ${source.id} from "${input.renameFrom}" to "${input.name}" and assigned issues`,
        }
      }
    }

    if (sprint) {
      await moveIssuesToSprint(sprint.id, issueKeys)
      return {
        sprint,
        movedIssueKeys: issueKeys,
        action: `Found existing sprint "${sprint.name}" (ID ${sprint.id}) and assigned issues`,
      }
    }

    sprint = await createSprint({ name: input.name, goal: input.goal })
    await moveIssuesToSprint(sprint.id, issueKeys)
    return {
      sprint,
      movedIssueKeys: issueKeys,
      action: `Created sprint "${sprint.name}" (ID ${sprint.id}) and assigned issues`,
    }
  }

  return {
    listBoardSprints,
    findSprintByName,
    createSprint,
    updateSprint,
    moveIssuesToSprint,
    ensureSprintWithIssues,
    boardId: config.boardId,
  }
}
