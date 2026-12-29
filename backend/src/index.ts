import cors from "cors"
import express from "express"
import { v4 as uuidv4 } from "uuid"
import { config } from "./config.js"
import { jiraRouter } from "./routes/jira.routes.js"
import { forceResetSession, getChatProvider, sendChatMessage } from "./sessions.js"

process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason)
})

process.on("uncaughtException", (error) => {
  console.error("[uncaughtException]", error)
})

const app = express()

app.use(cors({ origin: `http://localhost:${config.frontendPort}` }))
app.use(express.json())

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    chatProvider: getChatProvider(),
    provider: getChatProvider() === "local-mcp" ? "openai+local-mcp" : "cursor",
    model:
      getChatProvider() === "local-mcp"
        ? process.env.LLM_PROVIDER === "openai"
          ? process.env.OPENAI_MODEL || "gpt-4.1-mini"
          : process.env.GEMINI_MODEL || "gemini-2.5-flash"
        : config.cursorModel,
    agentRuntime: config.agentRuntime,
    jiraProject: config.jiraProjectKey,
    jiraSite: config.jiraSiteUrl,
    mcpServers:
      getChatProvider() === "local-mcp"
        ? ["jira-python (local)"]
        : ["atlassian", "jira-sprint", "jira-python"],
    mcpAuth: config.atlassianApiToken ? "api-token" : "oauth-mcp-remote",
  })
})

app.use("/api/jira", jiraRouter)

app.post("/api/chat/reset", async (req, res) => {
  const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : ""

  if (!sessionId) {
    res.status(400).json({ error: "sessionId is required" })
    return
  }

  try {
    const result = await forceResetSession(sessionId)
    res.json(result)
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error)
    res.status(500).json({ error: errMsg })
  }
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
      hint:
        getChatProvider() === "local-mcp"
          ? "Check OPENAI_API_KEY and ATLASSIAN_* in .env. Run mcp-jira-python/test-health.sh"
          : "Check CURSOR_API_KEY, ATLASSIAN_API_TOKEN (optional), and that Node 18+ is installed.",
    })
  }
})

app.listen(config.backendPort, () => {
  console.log(`Jira AI backend running on http://localhost:${config.backendPort}`)
  console.log(`AI provider: Cursor (${config.cursorModel}, ${config.agentRuntime})`)
  console.log(`Jira project: ${config.jiraProjectKey} @ ${config.jiraSiteUrl}`)
})
