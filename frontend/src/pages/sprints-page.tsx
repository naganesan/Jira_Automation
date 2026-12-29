import { useCallback, useEffect, useState } from "react"
import {
  fetchDashboard,
  fetchSprintDetails,
  type JiraIssueSummary,
  type JiraSprintSummary,
} from "../api"
import { IssueTable } from "../components/issue-table"
import { LoadingIndicator } from "../components/loading-indicator"

export function SprintsPage() {
  const [sprints, setSprints] = useState<JiraSprintSummary[]>([])
  const [selectedSprint, setSelectedSprint] = useState<JiraSprintSummary | null>(null)
  const [sprintIssues, setSprintIssues] = useState<JiraIssueSummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingDetails, setIsLoadingDetails] = useState(false)

  const loadSprints = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const data = await fetchDashboard()
      setSprints(data.sprints)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sprints")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSprints()
  }, [loadSprints])

  async function handleSelectSprint(sprint: JiraSprintSummary) {
    setSelectedSprint(sprint)
    setIsLoadingDetails(true)
    setSprintIssues([])

    try {
      const details = await fetchSprintDetails(sprint.id)
      setSprintIssues(details.issues)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sprint details")
    } finally {
      setIsLoadingDetails(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <LoadingIndicator />
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 lg:p-8">
      <div>
        <h2 className="text-2xl font-semibold text-white">Sprints</h2>
        <p className="mt-1 text-sm text-slate-400">View sprint progress and issues</p>
      </div>

      {error && (
        <div className="card p-4 text-sm text-red-400">{error}</div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 lg:col-span-1">
          {sprints.length === 0 && (
            <p className="text-sm text-slate-500">No sprints found</p>
          )}
          {sprints.map((sprint) => {
            const progress =
              sprint.issueCount > 0
                ? Math.round((sprint.doneCount / sprint.issueCount) * 100)
                : 0
            const isSelected = selectedSprint?.id === sprint.id

            return (
              <button
                key={sprint.id}
                type="button"
                onClick={() => handleSelectSprint(sprint)}
                className={`card w-full p-4 text-left transition ${
                  isSelected ? "border-blue-500 ring-1 ring-blue-500" : "hover:border-slate-500"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-white">{sprint.name}</p>
                  <span className="shrink-0 rounded bg-slate-700 px-2 py-0.5 text-xs text-slate-300">
                    {sprint.state}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  {sprint.doneCount} / {sprint.issueCount} done ({progress}%)
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded bg-slate-700">
                  <div
                    className="h-full rounded bg-blue-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </button>
            )
          })}
        </div>

        <div className="lg:col-span-2">
          {!selectedSprint && (
            <div className="card flex h-48 items-center justify-center p-5">
              <p className="text-sm text-slate-500">Select a sprint to view issues</p>
            </div>
          )}

          {selectedSprint && (
            <div className="card p-5">
              <h3 className="text-lg font-semibold text-white">{selectedSprint.name}</h3>
              {selectedSprint.goal && (
                <p className="mt-2 text-sm text-slate-400">{selectedSprint.goal}</p>
              )}

              {isLoadingDetails ? (
                <div className="flex justify-center py-12">
                  <LoadingIndicator />
                </div>
              ) : (
                <div className="mt-4">
                  <IssueTable issues={sprintIssues} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
