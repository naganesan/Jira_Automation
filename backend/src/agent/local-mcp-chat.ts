import { config } from "../config.js"
import { invokePythonTool, OPENAI_TOOL_DEFINITIONS } from "../mcp/python-tools.js"
import type { ChatMessage, ChatResult } from "../agent.js"

export interface ToolStep {
  tool: string
  args: Record<string, unknown>
  jsonResult: unknown
}

export interface LocalMcpChatResult extends ChatResult {
  provider: "local-mcp"
  toolSteps: ToolStep[]
  llm?: "openai" | "gemini"
}

const SYSTEM = `You are a Jira assistant for project ${config.jiraProjectKey} on ${config.jiraSiteUrl}.

You have tools backed by a LOCAL Python MCP server (Jira REST API). When you call a tool, you receive JSON results — use them to answer the user clearly.

Rules:
- Use jira_search_jql for searches
- Use jira_create_issue to create tickets (confirm before bulk)
- Use jira_list_sprints, jira_create_sprint, jira_update_sprint, jira_move_issues_to_sprint for sprint work
- Always include issue keys and links like ${config.jiraSiteUrl}/browse/KEY
- Be concise`

interface OpenAIMessage {
  role: "system" | "user" | "assistant" | "tool"
  content?: string | null
  tool_calls?: Array<{
    id: string
    type: "function"
    function: { name: string; arguments: string }
  }>
  tool_call_id?: string
}

function getLlmProvider(): "openai" | "gemini" {
  const p = process.env.LLM_PROVIDER?.trim().toLowerCase()
  if (p === "openai" || p === "gemini") return p
  if (process.env.GEMINI_API_KEY?.trim()) return "gemini"
  return "openai"
}

function requireOpenAiKey(): string {
  const key = process.env.OPENAI_API_KEY?.trim()
  if (!key) throw new Error("Missing OPENAI_API_KEY in .env for local-mcp chat")
  return key
}

async function openaiChat(body: Record<string, unknown>) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireOpenAiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })

  const data = (await response.json()) as {
    error?: { message?: string }
    choices?: Array<{ message: OpenAIMessage }>
  }

  if (!response.ok) {
    throw new Error(data.error?.message || `OpenAI API ${response.status}`)
  }

  return data
}

function geminiDeclarations() {
  return OPENAI_TOOL_DEFINITIONS.map((t) => ({
    name: t.function.name,
    description: t.function.description,
    parameters: t.function.parameters,
  }))
}

async function geminiGenerate(contents: unknown[]) {
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) throw new Error("Missing GEMINI_API_KEY in .env")
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash"

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents,
        tools: [{ functionDeclarations: geminiDeclarations() }],
      }),
    }
  )

  const data = (await response.json()) as {
    error?: { message?: string }
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string
          functionCall?: { name: string; args: Record<string, unknown> }
        }>
      }
    }>
  }

  if (!response.ok) {
    throw new Error(data.error?.message || `Gemini API ${response.status}`)
  }

  return data
}

async function runGeminiLoop(
  userMessage: string,
  history: ChatMessage[],
  toolSteps: ToolStep[]
): Promise<LocalMcpChatResult> {
  const contents: Array<Record<string, unknown>> = [
    ...history.map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts: [{ text: userMessage }] },
  ]

  for (let round = 0; round < 8; round++) {
    const data = await geminiGenerate(contents)
    const parts = data.candidates?.[0]?.content?.parts || []
    const functionCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall!)
    const textParts = parts
      .filter((p) => p.text)
      .map((p) => p.text)
      .join("")

    if (functionCalls.length) {
      contents.push({ role: "model", parts })

      for (const fc of functionCalls) {
        const pyResult = await invokePythonTool(fc.name, fc.args || {})
        const jsonPayload = pyResult.ok ? pyResult.result : { error: pyResult.error }
        toolSteps.push({ tool: fc.name, args: fc.args || {}, jsonResult: jsonPayload })

        contents.push({
          role: "user",
          parts: [
            {
              functionResponse: {
                name: fc.name,
                response: { result: jsonPayload },
              },
            },
          ],
        })
      }
      continue
    }

    const reply = textParts.trim() || "Done. Check Jira for updates."
    return {
      reply,
      agentId: "local-mcp-python",
      runId: `gemini-${Date.now()}`,
      history: [
        ...history,
        { role: "user", content: userMessage },
        { role: "assistant", content: reply },
      ],
      provider: "local-mcp",
      toolSteps,
      llm: "gemini",
    }
  }

  throw new Error("Too many tool call rounds")
}

async function runOpenaiLoop(
  userMessage: string,
  history: ChatMessage[],
  toolSteps: ToolStep[]
): Promise<LocalMcpChatResult> {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini"

  const messages: OpenAIMessage[] = [
    { role: "system", content: SYSTEM },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    { role: "user", content: userMessage },
  ]

  for (let round = 0; round < 8; round++) {
    const data = await openaiChat({
      model,
      messages,
      tools: OPENAI_TOOL_DEFINITIONS,
      tool_choice: "auto",
    })

    const choice = data.choices?.[0]
    if (!choice) throw new Error("No response from OpenAI")

    const assistantMsg = choice.message
    messages.push(assistantMsg)

    if (assistantMsg.tool_calls?.length) {
      for (const call of assistantMsg.tool_calls) {
        const toolName = call.function.name
        let args: Record<string, unknown> = {}
        try {
          args = JSON.parse(call.function.arguments || "{}")
        } catch {
          args = {}
        }

        const pyResult = await invokePythonTool(toolName, args)
        const jsonPayload = pyResult.ok ? pyResult.result : { error: pyResult.error }
        toolSteps.push({ tool: toolName, args, jsonResult: jsonPayload })

        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(jsonPayload, null, 2),
        })
      }
      continue
    }

    const reply = assistantMsg.content?.trim() || "Done. Check Jira for updates."
    return {
      reply,
      agentId: "local-mcp-python",
      runId: `openai-${Date.now()}`,
      history: [
        ...history,
        { role: "user", content: userMessage },
        { role: "assistant", content: reply },
      ],
      provider: "local-mcp",
      toolSteps,
      llm: "openai",
    }
  }

  throw new Error("Too many tool call rounds")
}

export async function runLocalMcpChat(
  userMessage: string,
  history: ChatMessage[]
): Promise<LocalMcpChatResult> {
  const toolSteps: ToolStep[] = []

  if (getLlmProvider() === "gemini") {
    return runGeminiLoop(userMessage, history, toolSteps)
  }

  try {
    return await runOpenaiLoop(userMessage, history, toolSteps)
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    if (msg.includes("quota") && process.env.GEMINI_API_KEY?.trim()) {
      return runGeminiLoop(userMessage, history, toolSteps)
    }
    throw error
  }
}
