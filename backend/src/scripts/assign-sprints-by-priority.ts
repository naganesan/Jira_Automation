import { config } from "../config.js"
import { createJiraClient } from "../mcp-jira-sprint/jira-client.js"
import { ISSUES } from "./seed-backlog.js"

/** First issue key from last seed run */
const START_NUM = 55

const PRIORITY_ORDER = ["Highest", "High", "Medium", "Low", "Lowest"] as const

function issueKey(index: number): string {
  return `${config.jiraProjectKey}-${START_NUM + index}`
}

function sprintName(priority: string): string {
  return `Seed - ${priority}`
}

async function main() {
  const jira = createJiraClient({
    siteUrl: config.jiraSiteUrl,
    email: config.atlassianEmail,
    apiToken: config.atlassianApiToken,
    boardId: config.jiraBoardId,
  })

  const byPriority = new Map<string, string[]>()
  for (const p of PRIORITY_ORDER) byPriority.set(p, [])

  ISSUES.forEach((issue, i) => {
    const list = byPriority.get(issue.priority)
    if (list) list.push(issueKey(i))
  })

  const endNum = START_NUM + ISSUES.length - 1
  console.log(`Assigning ${ISSUES.length} issues (AAD-${START_NUM}–${endNum}) into priority sprints...\n`)

  const results: {
    priority: string
    sprintId: number
    sprintName: string
    issueCount: number
    sampleKey: string
    action: string
  }[] = []

  for (const priority of PRIORITY_ORDER) {
    const keys = byPriority.get(priority)!
    if (!keys.length) continue

    const name = sprintName(priority)
    const result = await jira.ensureSprintWithIssues({
      name,
      issueKeys: keys,
      goal: `${keys.length} backlog-seed issues at ${priority} priority`,
    })

    results.push({
      priority,
      sprintId: result.sprint.id,
      sprintName: result.sprint.name,
      issueCount: keys.length,
      sampleKey: keys[0],
      action: result.action,
    })

    console.log(`✓ ${priority}: sprint ID ${result.sprint.id} — ${keys.length} issues`)
    await new Promise((r) => setTimeout(r, 300))
  }

  console.log("\n--- Summary ---")
  for (const r of results) {
    console.log(
      `${r.priority} (${r.issueCount}): "${r.sprintName}" [ID ${r.sprintId}] → ${config.jiraSiteUrl}/browse/${r.sampleKey}`
    )
  }
  console.log(`\nBoard: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
}

main().catch((e) => {
  console.error("Assign failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
