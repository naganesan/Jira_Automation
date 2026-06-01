import { config } from "../config.js"
import { createJiraClient } from "../mcp-jira-sprint/jira-client.js"

const SPRINTS = [
  "Seed - Highest",
  "Seed - High",
  "Seed - Medium",
  "Seed - Low",
  "Seed - Lowest",
] as const

const WEEKS_PER_SPRINT = 2

function addWeeks(date: Date, weeks: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + weeks * 7)
  return d
}

function toIso(d: Date): string {
  return d.toISOString()
}

async function main() {
  const jira = createJiraClient({
    siteUrl: config.jiraSiteUrl,
    email: config.atlassianEmail,
    apiToken: config.atlassianApiToken,
    boardId: config.jiraBoardId,
  })

  const base = new Date()
  console.log("Setting staggered 2-week sprint windows...\n")

  for (let i = 0; i < SPRINTS.length; i++) {
    const name = SPRINTS[i]
    const sprint = await jira.findSprintByName(name)
    if (!sprint) {
      console.error(`Not found: ${name}`)
      continue
    }

    const start = addWeeks(base, i * WEEKS_PER_SPRINT)
    const end = addWeeks(start, WEEKS_PER_SPRINT)

    const updated = await jira.updateSprint(sprint.id, {
      name: sprint.name,
      state: sprint.state === "closed" ? "active" : sprint.state || "active",
      startDate: toIso(start),
      endDate: toIso(end),
    })

    const startStr = start.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    const endStr = end.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    console.log(`${updated.name} (ID ${updated.id}): ${startStr} → ${endStr}`)
  }

  console.log(`\nBoard: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
}

main().catch((e) => {
  console.error("Failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
