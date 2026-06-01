interface ChatMessageProps {
  role: "user" | "assistant"
  text: string
}

function formatMessageText(text: string) {
  const parts = text.split(/(\b[A-Z][A-Z0-9]+-\d+\b)/g)
  return parts.map((part, index) => {
    if (/^[A-Z][A-Z0-9]+-\d+$/.test(part)) {
      return (
        <span key={index} className="issue-key">
          {part}
        </span>
      )
    }
    return part
  })
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  )
}

function AgentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  )
}

export function ChatMessage({ role, text }: ChatMessageProps) {
  const isUser = role === "user"

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
          isUser
            ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
            : "border-violet-500/30 bg-violet-500/10 text-violet-300"
        }`}
      >
        {isUser ? <UserIcon /> : <AgentIcon />}
      </div>

      <div className={`max-w-[min(100%,640px)] ${isUser ? "text-right" : "text-left"}`}>
        <p className={`mb-1 font-mono text-[10px] uppercase tracking-wider ${isUser ? "text-cyan-500/70" : "text-violet-400/70"}`}>
          {isUser ? "operator" : "jira-agent"}
        </p>
        <div
          className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? "rounded-tr-md border border-cyan-500/20 bg-gradient-to-br from-cyan-600/20 to-cyan-900/20 text-slate-100"
              : "rounded-tl-md border border-white/8 bg-white/[0.04] text-slate-200"
          }`}
        >
          {formatMessageText(text)}
        </div>
      </div>
    </div>
  )
}
