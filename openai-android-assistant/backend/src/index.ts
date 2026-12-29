import cors from "cors"
import dotenv from "dotenv"
import express from "express"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, "../../.env") })

const app = express()
const PORT = Number(process.env.OPENAI_BACKEND_PORT || 8090)
const OPENAI_API_KEY = process.env.OPENAI_API_KEY?.trim() || ""
const OPENAI_MODEL = process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini"

app.use(cors())
app.use(express.json())

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    model: OPENAI_MODEL,
    hasApiKey: Boolean(OPENAI_API_KEY),
  })
})

app.post("/api/chat", async (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : ""

  if (!message) {
    res.status(400).json({ error: "message is required" })
    return
  }

  if (!OPENAI_API_KEY) {
    res.status(503).json({
      error: "Missing OPENAI_API_KEY",
      hint: "Add OPENAI_API_KEY to openai-android-assistant/.env",
    })
    return
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        messages: [
          {
            role: "system",
            content: "You are a helpful assistant inside an Android app. Keep answers concise.",
          },
          { role: "user", content: message },
        ],
        max_tokens: 800,
      }),
    })

    const data = (await response.json()) as {
      error?: { message?: string }
      choices?: Array<{ message?: { content?: string } }>
    }

    if (!response.ok) {
      res.status(response.status).json({
        error: data.error?.message || "OpenAI request failed",
      })
      return
    }

    const reply = data.choices?.[0]?.message?.content?.trim() || "No response from OpenAI."
    res.json({ reply })
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error)
    res.status(500).json({ error: errMsg })
  }
})

app.listen(PORT, "0.0.0.0", () => {
  console.log(`OpenAI backend running on http://localhost:${PORT}`)
  console.log(`Health: http://localhost:${PORT}/api/health`)
  console.log(`Model: ${OPENAI_MODEL}`)
  console.log(`API key: ${OPENAI_API_KEY ? "configured" : "MISSING — set OPENAI_API_KEY in .env"}`)
})
