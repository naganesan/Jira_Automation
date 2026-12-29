import { NavLink, Outlet } from "react-router-dom"
import { useEffect, useState } from "react"
import { fetchHealth, type HealthResponse } from "../api"

const NAV_ITEMS = [
  { to: "/", label: "Dashboard" },
  { to: "/issues", label: "Issues" },
  { to: "/sprints", label: "Sprints" },
  { to: "/agent", label: "AI Agent" },
]

export function AppShell() {
  const [health, setHealth] = useState<HealthResponse | null>(null)

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null))
  }, [])

  return (
    <div className="flex h-screen bg-slate-900">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-700 bg-slate-900 lg:flex">
        <div className="border-b border-slate-700 p-5">
          <h1 className="text-lg font-semibold text-white">Jira Automation</h1>
          <p className="mt-1 text-sm text-slate-400">
            {health ? health.jiraProject : "Connecting…"}
          </p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm transition ${
                  isActive
                    ? "bg-slate-800 font-medium text-white"
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-700 p-4">
          <a
            href={health?.jiraSite ?? "https://naganesan09.atlassian.net"}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-md px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            Open Jira
          </a>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-700 bg-slate-900 px-4 py-3 lg:hidden">
          <div>
            <p className="text-sm font-medium text-white">Jira Automation</p>
            <p className="text-xs text-slate-400">{health?.jiraProject ?? "…"}</p>
          </div>
          <nav className="flex gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `rounded-md px-2 py-1 text-xs ${
                    isActive ? "bg-slate-800 text-white" : "text-slate-500"
                  }`
                }
              >
                {item.label.split(" ")[0]}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
