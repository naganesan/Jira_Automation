const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080"

export interface HealthResponse {
  status: string
  provider: string
  model: string
  agentRuntime?: string
  jiraProject: string
  jiraSite: string
  mcpEndpoint: string
  mcpAuth: string
}

export interface ChatResponse {
  reply: string
  sessionId: string
  agentId: string
  runId: string
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`)
  if (!res.ok) throw new Error("Backend unavailable")
  return res.json()
}

export async function sendChatMessage(
  message: string,
  sessionId?: string
): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, sessionId }),
  })

  const data = await res.json()
  if (!res.ok) throw new Error(data.error || "Chat request failed")
  return data
}
