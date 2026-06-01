import { config } from "../config.js"
import { ISSUES } from "./seed-backlog.js"
import { jiraFetch } from "./jira-api.js"

const START_NUM = 55

/** Team roster — each issue gets a different owner (round-robin) */
export const TEAM = [
  "Sanjay Iyer",
  "Lakshmi Nair",
  "Karthik Rao",
  "Divya Menon",
  "Rohan Das",
  "Neha Pillai",
  "Aditya Verma",
  "Pooja Krishnan",
] as const

function issueKey(index: number): string {
  return `${config.jiraProjectKey}-${START_NUM + index}`
}

export function ownerLabel(name: string): string {
  return `owner-${name.toLowerCase().replace(/\s+/g, "-")}`
}

export function stripOwnerPrefix(summary: string): string {
  return summary.replace(/^\[[^\]]+\]\s*/, "")
}

export function summaryWithOwner(summary: string, owner: string): string {
  return `[${owner}] ${stripOwnerPrefix(summary)}`
}

async function assignIssue(
  key: string,
  owner: string,
  summary: string,
  baseLabels: string[]
): Promise<void> {
  const labels = [...new Set([...baseLabels, ownerLabel(owner), "team-assigned"])]

  await jiraFetch(`/rest/api/3/issue/${key}`, {
    method: "PUT",
    body: JSON.stringify({
      fields: {
        summary: summaryWithOwner(summary, owner),
        labels,
      },
    }),
  })
}

function parseFilter(): "Task" | "Story" | "all" {
  const arg = process.argv.find((a) => a.startsWith("--type="))?.split("=")[1]
  if (arg === "Task" || arg === "Story" || arg === "all") return arg
  if (process.argv.includes("--all")) return "all"
  return "Task"
}

async function main() {
  const filter = parseFilter()
  let ownerIndex = 0
  const results: { key: string; owner: string; summary: string }[] = []

  console.log(`Assigning ${filter} issues to team (${TEAM.length} people)...\n`)

  for (let i = 0; i < ISSUES.length; i++) {
    const issue = ISSUES[i]
    if (filter !== "all" && issue.issueType !== filter) continue

    const owner = TEAM[ownerIndex % TEAM.length]
    ownerIndex++

    const key = issueKey(i)
    const labels = [
      issue.label,
      "backlog-seed",
      ...(issue.issueType === "Task" ? ["app-build"] : []),
    ]

    await assignIssue(key, owner, issue.summary, labels)
    results.push({ key, owner, summary: issue.summary })
    process.stdout.write(`\r[${results.length}] ${key} → ${owner}`)
    await new Promise((r) => setTimeout(r, 150))
  }

  if (filter === "Task" || filter === "all") {
    const subtasks = [
      { key: "AAD-156", summary: "Testing: Onboarding step 1 — org profile" },
      { key: "AAD-157", summary: "Testing: Onboarding step 2 — invite team" },
      { key: "AAD-158", summary: "Testing: Onboarding step 3 — first project" },
    ]
    for (const sub of subtasks) {
      const owner = TEAM[ownerIndex % TEAM.length]
      ownerIndex++
      await assignIssue(sub.key, owner, sub.summary, ["testing", "onboarding-wizard"])
      results.push({ key: sub.key, owner, summary: sub.summary })
    }
  }

  console.log("\n\n--- Assignment summary ---")
  const byOwner = new Map<string, string[]>()
  for (const r of results) {
    const list = byOwner.get(r.owner) || []
    list.push(r.key)
    byOwner.set(r.owner, list)
  }
  for (const [owner, keys] of byOwner) {
    console.log(`\n${owner} (${keys.length}): ${keys.join(", ")}`)
  }
  console.log(`\nBoard: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
}

const isMain = process.argv[1]?.includes("assign-tasks-to-people")
if (isMain) {
  main().catch((e) => {
    console.error("Assign failed:", e instanceof Error ? e.message : e)
    process.exit(1)
  })
}
