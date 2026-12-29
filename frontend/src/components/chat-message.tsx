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

export function ChatMessage({ role, text }: ChatMessageProps) {
  const isUser = role === "user"

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[min(100%,640px)] whitespace-pre-wrap rounded-lg px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-blue-600 text-white"
            : "border border-slate-700 bg-slate-800 text-slate-200"
        }`}
      >
        {formatMessageText(text)}
      </div>
    </div>
  )
}
