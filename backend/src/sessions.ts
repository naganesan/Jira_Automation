import { Agent } from "@cursor/sdk"
import type { SDKAgent } from "@cursor/sdk"
import { getAgentOptions, runCursorChat, type ChatResult } from "./agent.js"

interface SessionEntry {
  agent: SDKAgent
  createdAt: number
}

const sessions = new Map<string, SessionEntry & { history: ChatResult["history"] }>()
const SESSION_TTL_MS = 60 * 60 * 1000

function cleanupSessions() {
  const now = Date.now()
  for (const [id, entry] of sessions) {
    if (now - entry.createdAt > SESSION_TTL_MS) {
      entry.agent.close()
      sessions.delete(id)
    }
  }
}

async function getOrCreateSession(sessionId: string) {
  cleanupSessions()

  const existing = sessions.get(sessionId)
  if (existing) return existing

  const agent = await Agent.create(getAgentOptions())
  const entry = {
    agent,
    history: [] as ChatResult["history"],
    createdAt: Date.now(),
  }
  sessions.set(sessionId, entry)
  return entry
}

export async function sendChatMessage(
  sessionId: string,
  message: string
): Promise<ChatResult & { sessionId: string }> {
  const session = await getOrCreateSession(sessionId)
  const result = await runCursorChat(session.agent, message, session.history)

  session.history = result.history
  session.createdAt = Date.now()

  return { ...result, sessionId }
}

export function getSessionCount(): number {
  return sessions.size
}
