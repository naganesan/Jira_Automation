import { useEffect, useRef, useState } from "react"
import { resetChatSession, sendChatMessage } from "../api"
import { ChatMessage } from "../components/chat-message"
import { LoadingIndicator } from "../components/loading-indicator"

interface Message {
  id: string
  role: "user" | "assistant"
  text: string
}

const SESSION_KEY = "jira-ai-session-id"

const EXAMPLE_PROMPTS = [
  "Create a Story in AAD for user login page",
  "Plan 3 stories for an e-commerce checkout flow",
  "Search all issues in project AAD",
  'Rename Demo Sprint to "Dinesh Demo" and move labeled issues',
]

const WELCOME_MESSAGE =
  "Local MCP mode: Python Jira tools return JSON → OpenAI formats your answer.\n\nAsk me to search Jira, create issues, or manage sprints."

function formatAssistantReply(result: { reply: string; toolSteps?: Array<{ tool: string; jsonResult: unknown }> }) {
  if (!result.toolSteps?.length) return result.reply

  const steps = result.toolSteps
    .map((s) => `• ${s.tool}: ${JSON.stringify(s.jsonResult).slice(0, 120)}…`)
    .join("\n")

  return `${result.reply}\n\n---\n_Tools used (JSON → LLM):_\n${steps}`
}

export function AgentPage() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "welcome", role: "assistant", text: WELCOME_MESSAGE },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId, setSessionId] = useState<string | undefined>()
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const saved = localStorage.getItem(SESSION_KEY)
    if (saved) setSessionId(saved)
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading])

  async function handleSend(text?: string) {
    const userText = (text ?? input).trim()
    if (!userText || isLoading) return

    setInput("")
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text: userText },
    ])
    setIsLoading(true)

    try {
      const result = await sendChatMessage(userText, sessionId)
      setSessionId(result.sessionId)
      localStorage.setItem(SESSION_KEY, result.sessionId)
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", text: formatAssistantReply(result) },
      ])
    } catch (error) {
      const errText = error instanceof Error ? error.message : "Unknown error"
      const isStuckAgent =
        errText.toLowerCase().includes("active run") ||
        errText.toLowerCase().includes("session reset")

      if (isStuckAgent && sessionId) {
        try {
          await resetChatSession(sessionId)
          const retry = await sendChatMessage(userText, sessionId)
          setSessionId(retry.sessionId)
          localStorage.setItem(SESSION_KEY, retry.sessionId)
          setMessages((prev) => [
            ...prev,
            { id: crypto.randomUUID(), role: "assistant", text: formatAssistantReply(retry) },
          ])
          return
        } catch {
          // fall through to error message
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: `Error: ${errText}\n\nTry "New chat" or ensure backend is running on port 8080.`,
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  async function handleNewChat() {
    if (sessionId) {
      try {
        await resetChatSession(sessionId)
      } catch {
        // ignore reset failures for stale sessions
      }
    }
    localStorage.removeItem(SESSION_KEY)
    setSessionId(undefined)
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        text: "New conversation started. How can I help with Jira?",
      },
    ])
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3 lg:px-8">
        <div>
          <h2 className="text-lg font-semibold text-white">AI Agent</h2>
          <p className="text-sm text-slate-400">Local Python MCP → OpenAI → Jira</p>
        </div>
        <button
          type="button"
          onClick={handleNewChat}
          className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
          aria-label="Start new chat"
        >
          New chat
        </button>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-6 lg:px-8">
        {messages.map((message) => (
          <ChatMessage key={message.id} role={message.role} text={message.text} />
        ))}
        {isLoading && <LoadingIndicator />}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-slate-700 px-4 py-4 lg:px-8">
        <div className="mb-3 flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSend(prompt)}
              disabled={isLoading}
              className="rounded-md border border-slate-600 px-3 py-1.5 text-left text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-40"
              aria-label={`Send: ${prompt}`}
            >
              {prompt.length > 50 ? `${prompt.slice(0, 50)}…` : prompt}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Ask about Jira…"
            aria-label="Message input"
            className="min-h-[52px] flex-1 resize-none rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
            className="self-end rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-40"
            aria-label="Send message"
          >
            Send
          </button>
        </div>

        <p className="mt-2 text-center text-xs text-slate-500">
          Enter to send · Shift+Enter for new line
        </p>
      </div>
    </div>
  )
}
