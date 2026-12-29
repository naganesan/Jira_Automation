import type { SDKAgent } from "@cursor/sdk"
import {
  createAgentWithRetry,
  isTransientAgentError,
  runCursorChat,
  type ChatResult,
} from "./agent.js"

interface SessionEntry {
  agent: SDKAgent
  createdAt: number
  history: ChatResult["history"]
  busy: boolean
}

const sessions = new Map<string, SessionEntry>()
const SESSION_TTL_MS = 60 * 60 * 1000

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function cleanupSessions() {
  const now = Date.now()
  for (const [id, entry] of sessions) {
    if (now - entry.createdAt > SESSION_TTL_MS && !entry.busy) {
      try {
        entry.agent.close()
      } catch {
        // ignore
      }
      sessions.delete(id)
    }
  }
}

async function createSessionEntry(sessionId: string, history: ChatResult["history"] = []) {
  const agent = await createAgentWithRetry()
  const entry: SessionEntry = {
    agent,
    history,
    createdAt: Date.now(),
    busy: false,
  }
  sessions.set(sessionId, entry)
  return entry
}

async function getOrCreateSession(sessionId: string) {
  cleanupSessions()
  const existing = sessions.get(sessionId)
  if (existing) return existing
  return createSessionEntry(sessionId)
}

async function resetSession(sessionId: string, keepHistory = true) {
  const existing = sessions.get(sessionId)
  const history = keepHistory && existing ? existing.history : []
  if (existing) {
    try {
      existing.agent.close()
    } catch {
      // ignore
    }
    sessions.delete(sessionId)
  }
  return createSessionEntry(sessionId, history)
}

async function runWithAgent(
  sessionId: string,
  message: string,
  entry: SessionEntry,
  attempt = 1
): Promise<ChatResult> {
  try {
    return await runCursorChat(entry.agent, message, entry.history)
  } catch (error) {
    if (!isTransientAgentError(error) || attempt >= 3) throw error
    await sleep(600 * attempt)
    const fresh = await resetSession(sessionId, true)
    return runWithAgent(sessionId, message, fresh, attempt + 1)
  }
}

export async function sendChatMessage(
  sessionId: string,
  message: string
): Promise<ChatResult & { sessionId: string }> {
  let session = await getOrCreateSession(sessionId)

  if (session.busy) {
    session = await resetSession(sessionId, true)
  }

  session.busy = true

  try {
    const result = await runWithAgent(sessionId, message, session)
    const active = sessions.get(sessionId)
    if (active) {
      active.history = result.history
      active.createdAt = Date.now()
      active.busy = false
    }
    return { ...result, sessionId }
  } catch (error) {
    const active = sessions.get(sessionId)
    if (active) active.busy = false

    if (isTransientAgentError(error)) {
      await resetSession(sessionId, true)
      throw new Error(
        "Cursor connection dropped (ECONNRESET). Session was reset — please send your message again."
      )
    }
    throw error
  }
}

export async function forceResetSession(sessionId: string) {
  await resetSession(sessionId, false)
  return { ok: true, sessionId }
}
