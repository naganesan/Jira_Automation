import { useEffect, useState } from "react"
import { fetchJiraConfig, searchJiraIssues } from "../api"
import { IssueTable } from "../components/issue-table"
import { LoadingIndicator } from "../components/loading-indicator"

const PRESET_QUERIES = [
  { label: "All project issues", jql: "project = {project} ORDER BY updated DESC" },
  { label: "Open issues", jql: "project = {project} AND status != Done ORDER BY priority DESC" },
  { label: "My open issues", jql: "assignee = currentUser() AND status != Done" },
]

export function IssuesPage() {
  const [jql, setJql] = useState("")
  const [projectKey, setProjectKey] = useState("")
  const [issues, setIssues] = useState<Awaited<ReturnType<typeof searchJiraIssues>> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [isLoadingConfig, setIsLoadingConfig] = useState(true)

  useEffect(() => {
    fetchJiraConfig()
      .then((config) => {
        setProjectKey(config.projectKey)
        setJql(`project = ${config.projectKey} ORDER BY updated DESC`)
      })
      .catch(() => setError("Could not load Jira config"))
      .finally(() => setIsLoadingConfig(false))
  }, [])

  async function handleSearch(e?: React.FormEvent) {
    e?.preventDefault()
    if (!jql.trim() || isSearching) return

    setIsSearching(true)
    setError(null)

    try {
      const result = await searchJiraIssues(jql.trim())
      setIssues(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed")
      setIssues(null)
    } finally {
      setIsSearching(false)
    }
  }

  function handlePreset(template: string) {
    const query = template.replace("{project}", projectKey || "AAD")
    setJql(query)
  }

  if (isLoadingConfig) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <LoadingIndicator />
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 lg:p-8">
      <div>
        <h2 className="text-2xl font-semibold text-white">Issues</h2>
        <p className="mt-1 text-sm text-slate-400">Search issues with JQL</p>
      </div>

      <div className="card p-5">
        <form onSubmit={handleSearch} className="space-y-4">
          <div>
            <label htmlFor="jql" className="mb-1 block text-sm text-slate-400">
              JQL query
            </label>
            <textarea
              id="jql"
              value={jql}
              onChange={(e) => setJql(e.target.value)}
              rows={2}
              placeholder="project = AAD ORDER BY updated DESC"
              aria-label="JQL query"
              className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESET_QUERIES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePreset(preset.jql)}
                className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={isSearching || !jql.trim()}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-40"
          >
            {isSearching ? "Searching…" : "Search"}
          </button>
        </form>
      </div>

      {error && (
        <div className="card p-4 text-sm text-red-400">{error}</div>
      )}

      {isSearching && (
        <div className="flex justify-center py-8">
          <LoadingIndicator />
        </div>
      )}

      {issues && !isSearching && (
        <div className="card p-5">
          <p className="mb-4 text-sm text-slate-400">
            {issues.total} result{issues.total !== 1 ? "s" : ""}
          </p>
          <IssueTable issues={issues.issues} />
        </div>
      )}
    </div>
  )
}
