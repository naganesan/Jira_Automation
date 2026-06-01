import { config } from "../config.js"
import { createJiraClient } from "../mcp-jira-sprint/jira-client.js"

const SPRINT_NAMES = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["Seed - Highest", "Seed - High"]

function sprintDates(weeks = 2) {
  const start = new Date()
  const end = new Date(start)
  end.setDate(end.getDate() + weeks * 7)
  return {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  }
}

async function main() {
  const jira = createJiraClient({
    siteUrl: config.jiraSiteUrl,
    email: config.atlassianEmail,
    apiToken: config.atlassianApiToken,
    boardId: config.jiraBoardId,
  })

  const dates = sprintDates(2)
  const started: { id: number; name: string; state: string }[] = []

  for (const name of SPRINT_NAMES) {
    const sprint = await jira.findSprintByName(name)
    if (!sprint) {
      console.error(`Sprint not found: ${name}`)
      continue
    }

    const updated = await jira.updateSprint(sprint.id, {
      name: sprint.name,
      state: "active",
      startDate: dates.startDate,
      endDate: dates.endDate,
    })
    started.push({ id: updated.id, name: updated.name, state: updated.state })
    console.log(`✓ Started: ${updated.name} (ID ${updated.id}) — ${updated.state}`)
  }

  if (!started.length) process.exit(1)

  console.log(`\nBoard: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
}

main().catch((e) => {
  console.error("Failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
