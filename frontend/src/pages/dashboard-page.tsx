import { useCallback, useEffect, useState } from "react"
import {
  createJiraIssue,
  fetchDashboard,
  fetchJiraConfig,
  type DashboardData,
  type JiraConfig,
} from "../api"
import { BarChart } from "../components/bar-chart"
import { IssueTable } from "../components/issue-table"
import { LoadingIndicator } from "../components/loading-indicator"
import { StatCard } from "../components/stat-card"

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [config, setConfig] = useState<JiraConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const [createSummary, setCreateSummary] = useState("")
  const [createType, setCreateType] = useState("Story")
  const [isCreating, setIsCreating] = useState(false)
  const [createMessage, setCreateMessage] = useState<string | null>(null)

  const loadDashboard = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true)
    else setIsLoading(true)
    setError(null)
    setHint(null)

    try {
      const [dashboard, jiraConfig] = await Promise.all([
        fetchDashboard(),
        fetchJiraConfig(),
      ])
      setData(dashboard)
      setConfig(jiraConfig)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load dashboard"
      setError(message)
      setData(null)
      try {
        const jiraConfig = await fetchJiraConfig()
        setConfig(jiraConfig)
        if (!jiraConfig.hasCredentials) {
          setHint("Set ATLASSIAN_EMAIL and ATLASSIAN_API_TOKEN in .env")
        }
      } catch {
        setConfig(null)
      }
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  async function handleCreateIssue(e: React.FormEvent) {
    e.preventDefault()
    if (!createSummary.trim() || isCreating) return

    setIsCreating(true)
    setCreateMessage(null)

    try {
      const issue = await createJiraIssue({
        summary: createSummary.trim(),
        issueType: createType,
      })
      setCreateSummary("")
      setCreateMessage(`Created ${issue.key}`)
      loadDashboard(true)
    } catch (err) {
      setCreateMessage(err instanceof Error ? err.message : "Create failed")
    } finally {
      setIsCreating(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <LoadingIndicator />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 lg:p-8">
        <div className="card mx-auto max-w-lg p-6 text-center">
          <p className="font-medium text-white">Dashboard unavailable</p>
          <p className="mt-2 text-sm text-slate-400">{error}</p>
          {hint && <p className="mt-2 text-sm text-amber-400">{hint}</p>}
          {!config?.hasCredentials && !hint && (
            <p className="mt-2 text-sm text-amber-400">
              Set ATLASSIAN_EMAIL and ATLASSIAN_API_TOKEN in .env
            </p>
          )}
          <button
            type="button"
            onClick={() => loadDashboard(true)}
            className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-500"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!data) return null

  const sprintProgress =
    data.activeSprint && data.activeSprint.issueCount > 0
      ? Math.round((data.activeSprint.doneCount / data.activeSprint.issueCount) * 100)
      : 0

  return (
    <div className="space-y-6 p-4 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white">{data.projectKey}</h2>
          <p className="mt-1 text-sm text-slate-400">
            Updated {new Date(data.generatedAt).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={data.boardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
          >
            Open board
          </a>
          <button
            type="button"
            onClick={() => loadDashboard(true)}
            disabled={isRefreshing}
            className="rounded-md border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            {isRefreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total" value={data.stats.total} />
        <StatCard label="To Do" value={data.stats.todo} />
        <StatCard label="In Progress" value={data.stats.inProgress} />
        <StatCard label="Done" value={data.stats.done} />
        <StatCard label="Unassigned" value={data.stats.unassigned} />
        <StatCard label="Updated this week" value={data.stats.updatedThisWeek} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <BarChart title="By status" data={data.stats.byStatus} />
        <BarChart title="By priority" data={data.stats.byPriority} />
        <BarChart title="By type" data={data.stats.byType} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.activeSprint && (
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-400">Active sprint</p>
                <h3 className="mt-1 text-lg font-semibold text-white">{data.activeSprint.name}</h3>
              </div>
              <span className="rounded bg-green-900/40 px-2 py-0.5 text-xs text-green-300">
                {data.activeSprint.state}
              </span>
            </div>
            {data.activeSprint.goal && (
              <p className="mb-4 text-sm text-slate-400">{data.activeSprint.goal}</p>
            )}
            <div className="mb-2 flex items-center justify-between text-sm text-slate-400">
              <span>
                {data.activeSprint.doneCount} / {data.activeSprint.issueCount} done
              </span>
              <span>{sprintProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded bg-slate-700">
              <div
                className="h-full rounded bg-blue-500 transition-all duration-300"
                style={{ width: `${sprintProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="card p-5">
          <p className="mb-4 text-sm font-medium text-slate-300">Quick create</p>
          <form onSubmit={handleCreateIssue} className="space-y-3">
            <input
              type="text"
              value={createSummary}
              onChange={(e) => setCreateSummary(e.target.value)}
              placeholder="Issue summary"
              aria-label="Issue summary"
              className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500"
            />
            <select
              value={createType}
              onChange={(e) => setCreateType(e.target.value)}
              aria-label="Issue type"
              className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500"
            >
              <option value="Story">Story</option>
              <option value="Task">Task</option>
              <option value="Bug">Bug</option>
            </select>
            <button
              type="submit"
              disabled={isCreating || !createSummary.trim()}
              className="w-full rounded-md bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-40"
            >
              {isCreating ? "Creating…" : "Create issue"}
            </button>
            {createMessage && (
              <p className="text-center text-sm text-slate-400">{createMessage}</p>
            )}
          </form>
        </div>
      </div>

      {data.topLabels.length > 0 && (
        <div className="card p-5">
          <p className="mb-3 text-sm font-medium text-slate-300">Top labels</p>
          <div className="flex flex-wrap gap-2">
            {data.topLabels.map((label) => (
              <span
                key={label.name}
                className="rounded border border-slate-600 bg-slate-800 px-3 py-1 text-sm text-slate-300"
              >
                {label.name}
                <span className="ml-1.5 text-slate-500">{label.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="card p-5">
        <p className="mb-4 text-sm font-medium text-slate-300">Recent issues</p>
        <IssueTable issues={data.recentIssues} compact />
      </div>
    </div>
  )
}
