interface StatCardProps {
  label: string
  value: number | string
  hint?: string
  accent?: "cyan" | "emerald" | "violet" | "amber" | "rose"
}

const ACCENTS = {
  cyan: "border-cyan-500/20 bg-cyan-500/5 text-cyan-300",
  emerald: "border-emerald-500/20 bg-emerald-500/5 text-emerald-300",
  violet: "border-violet-500/20 bg-violet-500/5 text-violet-300",
  amber: "border-amber-500/20 bg-amber-500/5 text-amber-300",
  rose: "border-rose-500/20 bg-rose-500/5 text-rose-300",
}

export function StatCard({ label, value, hint, accent = "cyan" }: StatCardProps) {
  return (
    <div className={`glass-panel rounded-2xl border p-4 ${ACCENTS[accent]}`}>
      <p className="font-mono text-[10px] uppercase tracking-widest opacity-70">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}
