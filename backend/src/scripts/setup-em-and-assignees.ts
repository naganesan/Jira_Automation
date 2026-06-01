import { config } from "../config.js"
import { jiraFetch } from "./jira-api.js"
import { ORG, summaryWithDesignation } from "./assign-by-designation.js"

function adf(text: string) {
  return {
    type: "doc",
    version: 1,
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  }
}

const EM_TASKS = [
  {
    summary: "Architecture review: org → team → project data model",
    description: "Review ER diagram, API contracts, and multi-tenant isolation approach before implementation sign-off.",
    priority: "High" as const,
    labels: ["architecture", "org-assigned", "em-oversight"],
  },
  {
    summary: "Sprint planning and capacity review — Org Setup",
    description: "Review Org Setup sprint backlog, validate ownership by designation, and confirm cross-team dependencies.",
    priority: "Medium" as const,
    labels: ["planning", "org-assigned", "em-oversight"],
  },
  {
    summary: "Engineering standards: auth, RBAC, and API conventions",
    description: "Document and review coding standards for authentication flows, RBAC checks, and REST API patterns across teams.",
    priority: "Medium" as const,
    labels: ["standards", "org-assigned", "em-oversight"],
  },
]

async function findAssignableUsers(): Promise<{ displayName: string; accountId: string; emailAddress?: string }[]> {
  const data = (await jiraFetch(
    `/rest/api/3/user/assignable/search?project=${config.jiraProjectKey}&maxResults=50`
  )) as { displayName: string; accountId: string; emailAddress?: string }[]
  return data
}

async function findUserByEmail(email: string) {
  const users = (await jiraFetch(`/rest/api/3/user/search?query=${encodeURIComponent(email)}&maxResults=5`)) as {
    accountId: string
    displayName: string
    emailAddress?: string
  }[]
  return users.find((u) => u.emailAddress?.toLowerCase() === email.toLowerCase()) || users[0] || null
}

async function main() {
  const assignOnly = process.argv.includes("--assign-only")
  const em = ORG.find((m) => m.designation === "Engineering Manager")!
  const created: string[] = []

  if (!assignOnly) {
    console.log("=== Step 1: Create Engineering Manager tasks ===\n")

    for (const task of EM_TASKS) {
      const result = (await jiraFetch("/rest/api/3/issue", {
        method: "POST",
        body: JSON.stringify({
          fields: {
            project: { key: config.jiraProjectKey },
            summary: summaryWithDesignation(task.summary, em),
            description: adf(task.description),
            issuetype: { name: "Task" },
            priority: { name: task.priority },
            labels: [...task.labels, "owner-sanjay-iyer", "role-engineering-manager"],
          },
        }),
      })) as { key: string }
      created.push(result.key)
      console.log(`  Created ${result.key}: ${task.summary}`)
      await new Promise((r) => setTimeout(r, 150))
    }

    const { createJiraClient } = await import("../mcp-jira-sprint/jira-client.js")
    const jira = createJiraClient({
      siteUrl: config.jiraSiteUrl,
      email: config.atlassianEmail,
      apiToken: config.atlassianApiToken,
      boardId: config.jiraBoardId,
    })
    const sprint = await jira.findSprintByName("Org Setup")
    if (sprint && created.length) {
      await jira.moveIssuesToSprint(sprint.id, created)
      console.log(`\n  Moved to sprint "Org Setup" (ID ${sprint.id})`)
    }
  }

  console.log("\n=== Step 2: Set Jira assignee fields ===\n")

  const assignable = await findAssignableUsers()
  console.log(`Assignable users in AAD (${assignable.length}):`)
  for (const u of assignable.slice(0, 10)) {
    console.log(`  - ${u.displayName}${u.emailAddress ? ` <${u.emailAddress}>` : ""} (${u.accountId})`)
  }

  // Map org roster to real Jira accounts where possible; fallback to site owner
  const ownerAccount = (await findUserByEmail(config.atlassianEmail)) || assignable[0]
  if (!ownerAccount) throw new Error("No assignable Jira user found")

  const rosterToAccount = new Map<string, string>()
  for (const person of ORG) {
    const match =
      assignable.find((u) => u.displayName.toLowerCase() === person.name.toLowerCase()) ||
      assignable.find((u) => u.displayName.toLowerCase().includes(person.name.split(" ")[0].toLowerCase()))
    rosterToAccount.set(person.name, match?.accountId || ownerAccount.accountId)
    console.log(`  ${person.designation} · ${person.name} → ${match?.displayName || ownerAccount.displayName} (Jira assignee)`)
  }

  const search = (await jiraFetch("/rest/api/3/search/jql", {
    method: "POST",
    body: JSON.stringify({
      jql: "project = AAD AND (labels = org-assigned OR labels = em-oversight) ORDER BY key ASC",
      maxResults: 200,
      fields: ["summary", "labels"],
    }),
  })) as { issues?: { key: string; fields: { labels?: string[] } }[] }

  const issues = search.issues || []
  let assigned = 0
  for (const issue of issues) {
    const ownerLabel = issue.fields.labels?.find((l) => l.startsWith("owner-"))
    if (!ownerLabel) continue
    const slug = ownerLabel.replace("owner-", "")
    const person = ORG.find((p) => p.name.toLowerCase().replace(/\s+/g, "-") === slug)
    if (!person) continue

    const accountId = rosterToAccount.get(person.name)!
    await jiraFetch(`/rest/api/3/issue/${issue.key}/assignee`, {
      method: "PUT",
      body: JSON.stringify({ accountId }),
    })
    assigned++
    if (assigned % 20 === 0) process.stdout.write(`\r  Assigned ${assigned}/${issues.length}...`)
    await new Promise((r) => setTimeout(r, 80))
  }

  console.log(`\n\n=== Done ===`)
  if (created.length) {
    console.log(`EM tasks: ${created.map((k) => `${config.jiraSiteUrl}/browse/${k}`).join(", ")}`)
  }
  console.log(`Jira assignee set on ${assigned} issues (roster names mapped to available site users)`)
  console.log(`Primary assignee account: ${ownerAccount.displayName}`)
  console.log(`Board: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
}

main().catch((e) => {
  console.error("Failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
