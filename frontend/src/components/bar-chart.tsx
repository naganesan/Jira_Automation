interface BarChartProps {
  title: string
  data: Record<string, number>
  color?: string
}

export function BarChart({ title, data, color = "bg-cyan-400" }: BarChartProps) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const max = Math.max(...entries.map(([, v]) => v), 1)

  return (
    <div className="glass-panel rounded-2xl p-4">
      <p className="mb-4 font-mono text-[10px] uppercase tracking-widest text-slate-500">{title}</p>
      <div className="space-y-3">
        {entries.length === 0 && <p className="text-sm text-slate-500">No data</p>}
        {entries.map(([label, value]) => (
          <div key={label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="truncate text-slate-300">{label}</span>
              <span className="font-mono text-slate-500">{value}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/5">
              <div
                className={`h-full rounded-full ${color} transition-all duration-500`}
                style={{ width: `${(value / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
