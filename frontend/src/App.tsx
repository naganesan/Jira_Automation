import { useEffect, useRef, useState } from "react"
import { fetchHealth, sendChatMessage, type HealthResponse } from "./api"
import { ChatMessage } from "./components/chat-message"
import { LoadingIndicator } from "./components/loading-indicator"
import { StatusPanel } from "./components/status-panel"

interface Message {
  id: string
  role: "user" | "assistant"
  text: string
}

const SESSION_KEY = "jira-ai-session-id"

const EXAMPLE_PROMPTS = [
  { label: "create_story", text: "Create a Story in AAD for user login page" },
  { label: "plan_sprint", text: "Plan 3 stories for an e-commerce checkout flow" },
  { label: "search_jql", text: "Search all issues in project AAD" },
  { label: "sprint_move", text: 'Rename Demo Sprint to "Dinesh Demo" and move labeled issues' },
]

const WELCOME_MESSAGE =
  "Jira control plane online. I can create issues, run JQL searches, plan sprints, and manage board 34 via Atlassian MCP + jira-sprint extension.\n\nType a command or pick a quick action below."

export function App() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "welcome", role: "assistant", text: WELCOME_MESSAGE },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId, setSessionId] = useState<string | undefined>()
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [isOnline, setIsOnline] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const saved = localStorage.getItem(SESSION_KEY)
    if (saved) setSessionId(saved)
  }, [])

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h)
        setIsOnline(true)
      })
      .catch(() => {
        setHealth(null)
        setIsOnline(false)
      })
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
        { id: crypto.randomUUID(), role: "assistant", text: result.reply },
      ])
      setIsOnline(true)
    } catch (error) {
      const errText = error instanceof Error ? error.message : "Unknown error"
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: `⚠ Connection error: ${errText}\n\nEnsure backend is running on :8080 and CURSOR_API_KEY is set in .env`,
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

  function handleNewChat() {
    localStorage.removeItem(SESSION_KEY)
    setSessionId(undefined)
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        text: "Session reset. Ready for new Jira operations.",
      },
    ])
  }

  return (
    <div className="tech-grid relative flex h-screen flex-col lg:flex-row">
      <div className="scan-line" />

      <div className="relative z-10 hidden lg:flex">
        <StatusPanel
          health={health}
          isOnline={isOnline}
          sessionId={sessionId}
          messageCount={messages.length}
        />
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-cyan-500/10 bg-[#030712]/80 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-cyan-400">MCP Terminal</span>
              <span className="hidden rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline">
                v1.0
              </span>
            </div>
            <p className="truncate text-sm text-slate-400">
              {health
                ? `${health.jiraSite.replace("https://", "")} · ${health.jiraProject}`
                : "Waiting for backend..."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={health?.jiraSite ?? "https://naganesan09.atlassian.net"}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:border-cyan-500/30 hover:bg-cyan-500/5 hover:text-cyan-200 sm:inline-flex"
              aria-label="Open Jira in new tab"
            >
              Open Jira ↗
            </a>
            <button
              type="button"
              onClick={handleNewChat}
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:border-violet-500/30 hover:bg-violet-500/5 hover:text-violet-200"
              aria-label="Start new chat session"
            >
              New session
            </button>
          </div>
        </header>

        <main className="custom-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5 lg:px-6">
          {messages.map((message) => (
            <ChatMessage key={message.id} role={message.role} text={message.text} />
          ))}
          {isLoading && <LoadingIndicator />}
          <div ref={bottomRef} />
        </main>

        <section className="border-t border-cyan-500/10 bg-[#030712]/90 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="mb-3 flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt.label}
                type="button"
                onClick={() => handleSend(prompt.text)}
                disabled={isLoading}
                className="group flex items-center gap-2 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-1.5 text-left transition hover:border-cyan-500/25 hover:bg-cyan-500/5 disabled:opacity-40"
                aria-label={`Run command: ${prompt.text}`}
              >
                <span className="font-mono text-[10px] text-cyan-500/60 group-hover:text-cyan-400">
                  {prompt.label}
                </span>
                <span className="hidden max-w-[180px] truncate text-[11px] text-slate-500 sm:inline">
                  {prompt.text}
                </span>
              </button>
            ))}
          </div>

          <div className="glass-panel glow-border flex gap-2 rounded-2xl p-2">
            <div className="hidden shrink-0 items-start pt-3 pl-2 sm:flex">
              <span className="font-mono text-sm text-emerald-400/80">›</span>
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={2}
              placeholder="Enter Jira command — create stories, JQL search, sprint ops..."
              aria-label="Chat message input"
              className="min-h-[52px] flex-1 resize-none bg-transparent px-2 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-600"
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={isLoading || !input.trim()}
              className="self-end rounded-xl bg-gradient-to-r from-cyan-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_20px_rgba(34,211,238,0.25)] transition hover:from-cyan-500 hover:to-cyan-400 disabled:opacity-40 disabled:shadow-none"
              aria-label="Send message"
            >
              Execute
            </button>
          </div>

          <p className="mt-2 text-center font-mono text-[10px] text-slate-600">
            Enter to send · Shift+Enter for newline · Powered by Cursor SDK + Atlassian MCP
          </p>
        </section>
      </div>
    </div>
  )
}
