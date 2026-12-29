import type { JiraIssueSummary } from "../api"

interface IssueTableProps {
  issues: JiraIssueSummary[]
  compact?: boolean
}

function statusStyle(category: string) {
  if (category === "done") return "bg-green-900/40 text-green-300"
  if (category === "indeterminate") return "bg-amber-900/40 text-amber-300"
  return "bg-slate-700 text-slate-300"
}

export function IssueTable({ issues, compact = false }: IssueTableProps) {
  if (!issues.length) {
    return <p className="py-8 text-center text-sm text-slate-500">No issues found</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-700 text-slate-400">
            <th className="px-3 py-2 font-medium">Key</th>
            <th className="px-3 py-2 font-medium">Summary</th>
            {!compact && <th className="px-3 py-2 font-medium">Type</th>}
            <th className="px-3 py-2 font-medium">Status</th>
            {!compact && <th className="px-3 py-2 font-medium">Priority</th>}
            {!compact && <th className="px-3 py-2 font-medium">Assignee</th>}
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.key} className="border-b border-slate-800 hover:bg-slate-800/50">
              <td className="px-3 py-3">
                <a
                  href={issue.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="issue-key"
                >
                  {issue.key}
                </a>
              </td>
              <td className="max-w-xs truncate px-3 py-3 text-slate-200">{issue.summary}</td>
              {!compact && <td className="px-3 py-3 text-slate-400">{issue.issueType}</td>}
              <td className="px-3 py-3">
                <span className={`rounded px-2 py-0.5 text-xs ${statusStyle(issue.statusCategory)}`}>
                  {issue.status}
                </span>
              </td>
              {!compact && <td className="px-3 py-3 text-slate-400">{issue.priority}</td>}
              {!compact && (
                <td className="px-3 py-3 text-slate-400">{issue.assignee ?? "—"}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
