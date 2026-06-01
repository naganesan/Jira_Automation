import cors from "cors"
import express from "express"
import { v4 as uuidv4 } from "uuid"
import { config } from "./config.js"
import { sendChatMessage } from "./sessions.js"

const app = express()

app.use(cors({ origin: `http://localhost:${config.frontendPort}` }))
app.use(express.json())

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    provider: "cursor",
    model: config.cursorModel,
    agentRuntime: config.agentRuntime,
    jiraProject: config.jiraProjectKey,
    jiraSite: config.jiraSiteUrl,
    mcpEndpoint: "https://mcp.atlassian.com/v1/mcp/authv2",
    mcpAuth: config.atlassianApiToken ? "api-token" : "oauth-mcp-remote",
  })
})

app.post("/api/chat", async (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : ""
  const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : uuidv4()

  if (!message) {
    res.status(400).json({ error: "message is required" })
    return
  }

  try {
    const result = await sendChatMessage(sessionId, message)
    res.json(result)
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error)
    console.error("[chat error]", errMsg)
    res.status(500).json({
      error: errMsg,
      hint: "Check CURSOR_API_KEY, ATLASSIAN_API_TOKEN (optional), and that Node 18+ is installed.",
    })
  }
})

app.listen(config.backendPort, () => {
  console.log(`Jira AI backend running on http://localhost:${config.backendPort}`)
  console.log(`AI provider: Cursor (${config.cursorModel}, ${config.agentRuntime})`)
  console.log(`Jira project: ${config.jiraProjectKey} @ ${config.jiraSiteUrl}`)
})
