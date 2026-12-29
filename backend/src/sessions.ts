import { runLocalMcpChat } from "./agent/local-mcp-chat.js"
import type { ChatResult } from "./agent.js"

interface SessionEntry {
  history: ChatResult["history"]
  createdAt: number
  busy: boolean
}

const sessions = new Map<string, SessionEntry>()
const SESSION_TTL_MS = 60 * 60 * 1000

export function getChatProvider(): string {
  const mode = process.env.CHAT_PROVIDER?.trim() || "local-mcp"
  return mode === "cursor" ? "cursor" : "local-mcp"
}

function useLocalMcpChat(): boolean {
  return getChatProvider() === "local-mcp"
}

function cleanupSessions() {
  const now = Date.now()
  for (const [id, entry] of sessions) {
    if (now - entry.createdAt > SESSION_TTL_MS && !entry.busy) {
      sessions.delete(id)
    }
  }
}

async function sendViaLocalMcp(sessionId: string, message: string) {
  cleanupSessions()

  let entry = sessions.get(sessionId)
  if (!entry) {
    entry = { history: [], createdAt: Date.now(), busy: false }
    sessions.set(sessionId, entry)
  }

  if (entry.busy) {
    entry.history = []
    entry.busy = false
  }

  entry.busy = true

  try {
    const result = await runLocalMcpChat(message, entry.history)
    entry.history = result.history
    entry.createdAt = Date.now()
    entry.busy = false
    return { ...result, sessionId }
  } catch (error) {
    entry.busy = false
    throw error
  }
}

export async function sendChatMessage(sessionId: string, message: string) {
  if (!useLocalMcpChat()) {
    const cursor = await import("./sessions-cursor.js")
    return cursor.sendChatMessage(sessionId, message)
  }
  return sendViaLocalMcp(sessionId, message)
}

export async function forceResetSession(sessionId: string) {
  sessions.delete(sessionId)
  if (!useLocalMcpChat()) {
    const cursor = await import("./sessions-cursor.js")
    return cursor.forceResetSession(sessionId)
  }
  return { ok: true, sessionId }
}

export function getSessionCount(): number {
  return sessions.size
}
