/**
 * Create "Org Setup" sprint and assign org-setup labeled issues.
 * Usage: npx tsx src/scripts/setup-org-sprint.ts
 */
import { config } from "../config.js"
import { jiraFetch } from "./jira-api.js"
import { createJiraClient } from "../mcp-jira-sprint/jira-client.js"
import { TEAM, ownerLabel, summaryWithOwner } from "./assign-tasks-to-people.js"

const SPRINT_NAME = "Org Setup"

async function main() {
  const search = (await jiraFetch("/rest/api/3/search/jql", {
    method: "POST",
    body: JSON.stringify({
      jql: "project = AAD AND labels = org-setup ORDER BY key ASC",
      maxResults: 50,
      fields: ["summary", "status", "issuetype", "priority", "labels"],
    }),
  })) as { issues?: { key: string; fields: { summary: string } }[] }

  const issues = search.issues || []
  if (!issues.length) {
    throw new Error("No org-setup issues found in AAD")
  }

  const issueKeys = issues.map((i) => i.key)
  console.log(`Found ${issueKeys.length} org-setup issues: ${issueKeys.join(", ")}\n`)

  const jira = createJiraClient({
    siteUrl: config.jiraSiteUrl,
    email: config.atlassianEmail,
    apiToken: config.atlassianApiToken,
    boardId: config.jiraBoardId,
  })

  const sprintResult = await jira.ensureSprintWithIssues({
    name: SPRINT_NAME,
    issueKeys,
    goal: "Organization & workspace setup — profile, billing, onboarding, multi-org",
  })

  console.log(`Sprint: "${sprintResult.sprint.name}" (ID ${sprintResult.sprint.id})`)
  console.log(`Action: ${sprintResult.action}\n`)

  console.log("Assigning team owners to org issues...")
  let ownerIndex = 0
  for (const issue of issues) {
    const owner = TEAM[ownerIndex++ % TEAM.length]
    const labels = ["org-setup", "backlog-seed", ownerLabel(owner), "org-sprint"]
    await jiraFetch(`/rest/api/3/issue/${issue.key}`, {
      method: "PUT",
      body: JSON.stringify({
        fields: {
          summary: summaryWithOwner(issue.fields.summary, owner),
          labels: [...new Set(labels)],
        },
      }),
    })
    console.log(`  ${issue.key} → ${owner}`)
    await new Promise((r) => setTimeout(r, 120))
  }

  console.log("\n--- Done ---")
  console.log(`Sprint: ${config.jiraSiteUrl}/jira/software/projects/AAD/boards/${config.jiraBoardId}`)
  console.log(`First issue: ${config.jiraSiteUrl}/browse/${issueKeys[0]}`)
  console.log(`Last issue: ${config.jiraSiteUrl}/browse/${issueKeys[issueKeys.length - 1]}`)
}

main().catch((e) => {
  console.error("Setup failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
