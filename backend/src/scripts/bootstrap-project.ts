/**
 * Full project bootstrap: seed issues, sprints, in-progress, team assign, subtasks, active sprints.
 * Usage: npx tsx src/scripts/bootstrap-project.ts --project=AIF --board=70
 */
import { config } from "../config.js"
import { jiraFetch, transitionToInProgress } from "./jira-api.js"
import { createJiraClient } from "../mcp-jira-sprint/jira-client.js"
import { ISSUES } from "./seed-ai-for.js"
import { TEAM, ownerLabel, summaryWithOwner } from "./assign-tasks-to-people.js"

const PRIORITY_ORDER = ["Highest", "High", "Medium", "Low", "Lowest"] as const

function parseArg(name: string, fallback: string): string {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] || fallback
}

function adf(text: string) {
  return {
    type: "doc",
    version: 1,
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  }
}

function sprintName(priority: string): string {
  return `Seed - ${priority}`
}

function addWeeks(date: Date, weeks: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + weeks * 7)
  return d
}

async function main() {
  const projectKey = parseArg("project", "AIF")
  const boardId = Number(parseArg("board", "70"))
  const siteUrl = config.jiraSiteUrl

  console.log(`\n=== Bootstrap ${projectKey} (board ${boardId}) ===\n`)

  // 1. Seed issues
  console.log(`[1/6] Creating ${ISSUES.length} issues...`)
  const keys: string[] = []
  for (let i = 0; i < ISSUES.length; i++) {
    const issue = ISSUES[i]
    const result = (await jiraFetch("/rest/api/3/issue", {
      method: "POST",
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          summary: issue.summary,
          description: adf(issue.description),
          issuetype: { name: issue.issueType },
          priority: { name: issue.priority },
          labels: [issue.label, "ai-for-seed", ...(issue.issueType === "Task" ? ["app-build"] : [])],
        },
      }),
    })) as { key: string }
    keys.push(result.key)
    await transitionToInProgress(result.key)
    process.stdout.write(`\r  ${i + 1}/${ISSUES.length} ${result.key}`)
    await new Promise((r) => setTimeout(r, 120))
  }
  console.log("\n")

  // 2. Priority sprints
  console.log("[2/6] Creating priority sprints...")
  const jira = createJiraClient({
    siteUrl,
    email: config.atlassianEmail,
    apiToken: config.atlassianApiToken,
    boardId,
  })
  const byPriority = new Map<string, string[]>()
  for (const p of PRIORITY_ORDER) byPriority.set(p, [])
  ISSUES.forEach((issue, i) => {
    byPriority.get(issue.priority)!.push(keys[i])
  })
  for (const priority of PRIORITY_ORDER) {
    const issueKeys = byPriority.get(priority)!
    if (!issueKeys.length) continue
    const r = await jira.ensureSprintWithIssues({
      name: sprintName(priority),
      issueKeys,
      goal: `${issueKeys.length} AI For issues — ${priority} priority`,
    })
    console.log(`  ${r.sprint.name} (ID ${r.sprint.id}) — ${issueKeys.length} issues`)
  }

  // 3. Team assignment
  console.log("[3/6] Assigning team owners...")
  let ownerIndex = 0
  for (let i = 0; i < ISSUES.length; i++) {
    const owner = TEAM[ownerIndex++ % TEAM.length]
    const issue = ISSUES[i]
    const labels = [
      issue.label,
      "ai-for-seed",
      ...(issue.issueType === "Task" ? ["app-build"] : []),
      ownerLabel(owner),
      "team-assigned",
    ]
    await jiraFetch(`/rest/api/3/issue/${keys[i]}`, {
      method: "PUT",
      body: JSON.stringify({
        fields: { summary: summaryWithOwner(issue.summary, owner), labels: [...new Set(labels)] },
      }),
    })
  }
  console.log(`  ${keys.length} issues tagged with ${TEAM.length} owners`)

  // 4. Subtasks on 3rd story
  const storyKeys = keys.filter((_, i) => ISSUES[i].issueType === "Story")
  const parentKey = storyKeys[2]
  console.log(`[4/6] Creating testing subtasks under ${parentKey}...`)
  const subDefs = [
    { summary: "Testing: AI flow step 1 — setup", description: "Verify initial config and model selection." },
    { summary: "Testing: AI flow step 2 — integration", description: "Verify API and RAG integration paths." },
    { summary: "Testing: AI flow step 3 — validation", description: "Verify output quality and safety checks." },
  ]
  const subKeys: string[] = []
  for (const sub of subDefs) {
    const owner = TEAM[ownerIndex++ % TEAM.length]
    const r = (await jiraFetch("/rest/api/3/issue", {
      method: "POST",
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          parent: { key: parentKey },
          summary: summaryWithOwner(sub.summary, owner),
          description: adf(sub.description),
          issuetype: { name: "Subtask" },
          labels: ["testing", "ai-for-seed", ownerLabel(owner)],
        },
      }),
    })) as { key: string }
    await transitionToInProgress(r.key)
    subKeys.push(r.key)
    console.log(`  ${r.key} → ${owner}`)
  }

  // 5. Start sprints with staggered dates
  console.log("[5/6] Starting sprints (staggered 2-week windows)...")
  const base = new Date()
  for (let i = 0; i < PRIORITY_ORDER.length; i++) {
    const name = sprintName(PRIORITY_ORDER[i])
    const sprint = await jira.findSprintByName(name)
    if (!sprint) continue
    const start = addWeeks(base, i * 2)
    const end = addWeeks(start, 2)
    await jira.updateSprint(sprint.id, {
      name: sprint.name,
      state: "active",
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    })
    console.log(`  ${name} (ID ${sprint.id}) active`)
  }

  // 6. Summary
  console.log("\n[6/6] Done!\n")
  console.log(`Project: ${siteUrl}/jira/software/projects/${projectKey}`)
  console.log(`Board:   ${siteUrl}/jira/software/projects/${projectKey}/boards/${boardId}`)
  console.log(`First:   ${siteUrl}/browse/${keys[0]}`)
  console.log(`Last:    ${siteUrl}/browse/${keys[keys.length - 1]}`)
  console.log(`Parent (3rd story): ${siteUrl}/browse/${parentKey}`)
  console.log(`Subtasks: ${subKeys.join(", ")}`)
  console.log(`\nKeys: ${keys[0]} → ${keys[keys.length - 1]} (${keys.length} issues)`)
}

main().catch((e) => {
  console.error("Bootstrap failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
