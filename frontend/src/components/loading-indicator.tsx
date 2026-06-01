export function LoadingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/10">
        <div className="h-3 w-3 animate-spin rounded-full border-2 border-violet-400/30 border-t-violet-400" />
      </div>
      <div className="animate-shimmer rounded-2xl rounded-tl-md border border-cyan-500/10 px-4 py-3">
        <p className="font-mono text-xs text-cyan-300/80">Executing MCP toolchain</p>
        <div className="mt-2 flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse-dot" />
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse-dot [animation-delay:200ms]" />
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse-dot [animation-delay:400ms]" />
          <span className="ml-2 text-[11px] text-slate-500">searchJiraIssues · createJiraIssue · ensureSprint</span>
        </div>
      </div>
    </div>
  )
}
