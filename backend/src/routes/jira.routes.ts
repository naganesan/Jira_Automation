import { Router, type Response } from "express"
import { config } from "../config.js"
import { fetchDashboard, fetchSprintDetails } from "../jira/dashboard-service.js"
import { createIssue, searchIssues } from "../jira/issue-service.js"
import { getAppJiraClient } from "../jira/rest-client.js"

export const jiraRouter = Router()

function handleJiraError(error: unknown, res: Response) {
  const message = error instanceof Error ? error.message : String(error)
  const isAuth = message.includes("401") || message.includes("Missing ATLASSIAN")
  res.status(isAuth ? 503 : 500).json({
    error: message,
    hint: isAuth
      ? "Set ATLASSIAN_EMAIL and ATLASSIAN_API_TOKEN in .env"
      : "Check Jira project key and board ID",
  })
}

jiraRouter.get("/dashboard", async (_req, res) => {
  try {
    const client = getAppJiraClient()
    const data = await fetchDashboard(client)
    res.json(data)
  } catch (error) {
    handleJiraError(error, res)
  }
})

jiraRouter.get("/sprints/:sprintId", async (req, res) => {
  const sprintId = Number(req.params.sprintId)
  if (!sprintId) {
    res.status(400).json({ error: "Invalid sprint ID" })
    return
  }

  try {
    const client = getAppJiraClient()
    const data = await fetchSprintDetails(client, sprintId)
    res.json(data)
  } catch (error) {
    handleJiraError(error, res)
  }
})

jiraRouter.post("/search", async (req, res) => {
  const jql = typeof req.body?.jql === "string" ? req.body.jql.trim() : ""
  const maxResults = Number(req.body?.maxResults ?? 50)

  if (!jql) {
    res.status(400).json({ error: "jql is required" })
    return
  }

  try {
    const client = getAppJiraClient()
    const data = await searchIssues(client, jql, Math.min(maxResults, 100))
    res.json(data)
  } catch (error) {
    handleJiraError(error, res)
  }
})

jiraRouter.post("/issues", async (req, res) => {
  const summary = typeof req.body?.summary === "string" ? req.body.summary : ""
  const description = typeof req.body?.description === "string" ? req.body.description : undefined
  const issueType = typeof req.body?.issueType === "string" ? req.body.issueType : "Story"
  const priority = typeof req.body?.priority === "string" ? req.body.priority : undefined
  const labels = Array.isArray(req.body?.labels)
    ? req.body.labels.filter((l: unknown) => typeof l === "string")
    : undefined

  if (!summary.trim()) {
    res.status(400).json({ error: "summary is required" })
    return
  }

  try {
    const client = getAppJiraClient()
    const issue = await createIssue(client, { summary, description, issueType, priority, labels })
    res.status(201).json(issue)
  } catch (error) {
    handleJiraError(error, res)
  }
})

jiraRouter.get("/config", (_req, res) => {
  res.json({
    projectKey: config.jiraProjectKey,
    siteUrl: config.jiraSiteUrl,
    boardId: config.jiraBoardId,
    boardUrl: `${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`,
    hasCredentials: Boolean(config.atlassianEmail && config.atlassianApiToken),
    mcpEndpoint: "https://mcp.atlassian.com/v1/mcp/authv2",
  })
})
