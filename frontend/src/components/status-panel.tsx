import type { HealthResponse } from "../api"

interface StatusPanelProps {
  health: HealthResponse | null
  isOnline: boolean
  sessionId?: string
  messageCount: number
}

const PIPELINE = [
  { label: "React UI", port: ":3000", color: "bg-cyan-400" },
  { label: "Express API", port: ":8080", color: "bg-violet-400" },
  { label: "Cursor Agent", port: "SDK", color: "bg-emerald-400" },
  { label: "Atlassian MCP", port: "HTTPS", color: "bg-amber-400" },
  { label: "Jira Cloud", port: "REST", color: "bg-sky-400" },
]

function StatusRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-[11px] uppercase tracking-wider text-slate-500">{label}</span>
      <span className={`truncate text-right text-xs text-slate-300 ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  )
}

export function StatusPanel({ health, isOnline, sessionId, messageCount }: StatusPanelProps) {
  return (
    <aside className="flex h-full w-full flex-col gap-4 p-5 lg:w-72 lg:shrink-0 lg:border-r lg:border-cyan-500/10">
      <div className="flex items-center gap-3">
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-cyan-300" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#030712] bg-emerald-400 animate-pulse-dot" />
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-400/80">Control Plane</p>
          <h1 className="text-lg font-semibold tracking-tight text-white">Jira AI</h1>
        </div>
      </div>

      <div className="glass-panel glow-border rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">System Status</span>
          <span className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${isOnline ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${isOnline ? "bg-emerald-400 animate-pulse-dot" : "bg-red-400"}`} />
            {isOnline ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        {health ? (
          <div className="divide-y divide-white/5">
            <StatusRow label="Provider" value={health.provider} />
            <StatusRow label="Model" value={health.model} mono />
            <StatusRow label="Runtime" value={health.agentRuntime ?? "local"} />
            <StatusRow label="Project" value={health.jiraProject} mono />
            <StatusRow label="MCP Auth" value={health.mcpAuth} />
          </div>
        ) : (
          <p className="font-mono text-xs text-slate-500">Connecting to backend...</p>
        )}
      </div>

      <div className="glass-panel rounded-2xl p-4">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-slate-500">Pipeline</p>
        <div className="space-y-2">
          {PIPELINE.map((node, index) => (
            <div key={node.label} className="relative">
              <div className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                <span className={`h-2 w-2 rounded-full ${node.color} shadow-[0_0_8px_currentColor]`} style={{ color: "inherit" }} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-200">{node.label}</p>
                  <p className="font-mono text-[10px] text-slate-500">{node.port}</p>
                </div>
              </div>
              {index < PIPELINE.length - 1 && (
                <div className="ml-[18px] h-2 border-l border-dashed border-cyan-500/20" />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="glass-panel mt-auto rounded-2xl p-4">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500">Session</p>
        <p className="font-mono text-[10px] leading-relaxed text-slate-400 break-all">
          {sessionId ? sessionId.slice(0, 8) + "…" + sessionId.slice(-4) : "— new session —"}
        </p>
        <p className="mt-2 text-xs text-slate-500">{messageCount} messages in thread</p>
      </div>
    </aside>
  )
}
