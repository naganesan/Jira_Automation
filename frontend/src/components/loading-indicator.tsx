export function LoadingIndicator() {
  return (
    <div className="flex items-center gap-2 text-sm text-slate-400">
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-blue-500" />
      <span>Thinking…</span>
    </div>
  )
}
