import { config } from "../config.js"
import { jiraFetch, transitionIssue } from "./jira-api.js"

async function getDoneTransitionId(issueKey: string): Promise<string | null> {
  const data = (await jiraFetch(`/rest/api/3/issue/${issueKey}/transitions`)) as {
    transitions?: { id: string; name: string; to?: { name?: string } }[]
  }
  const match = data.transitions?.find(
    (t) => t.to?.name?.toLowerCase() === "done" || t.name.toLowerCase() === "done"
  )
  return match?.id ?? null
}

async function searchInProgress(project: string, label: string, maxResults: number) {
  const jql = encodeURIComponent(
    `project = ${project} AND status = "In Progress" AND labels = ${label} ORDER BY priority ASC`
  )
  const data = (await jiraFetch(
    `/rest/api/3/search/jql?jql=${jql}&maxResults=${maxResults}&fields=key,summary,priority`
  )) as { issues?: Array<{ key: string; fields?: { priority?: { name?: string } } }> }
  return data.issues || []
}

async function transitionToDone(issueKey: string): Promise<"done" | "skipped" | "failed"> {
  const issue = (await jiraFetch(`/rest/api/3/issue/${issueKey}?fields=status`)) as {
    fields?: { status?: { name?: string } }
  }
  if (issue.fields?.status?.name?.toLowerCase() === "done") return "skipped"

  const transitionId = await getDoneTransitionId(issueKey)
  if (!transitionId) return "failed"

  await transitionIssue(issueKey, transitionId)
  return "done"
}

/** Move Lowest + Low + first 5 Medium per project */
async function completeSome(project: string, label: string) {
  const issues = await searchInProgress(project, label, 100)
  const toComplete = issues.filter((i) => {
    const p = i.fields?.priority?.name
    return p === "Lowest" || p === "Low"
  })
  const medium = issues.filter((i) => i.fields?.priority?.name === "Medium").slice(0, 5)
  const keys = [...toComplete, ...medium].map((i) => i.key)

  console.log(`\n${project}: completing ${keys.length} issues...`)
  const done: string[] = []
  for (const key of keys) {
    const result = await transitionToDone(key)
    if (result === "done") done.push(key)
    process.stdout.write(`  ${key} — ${result}\n`)
    await new Promise((r) => setTimeout(r, 100))
  }
  return done
}

async function main() {
  const aad = await completeSome("AAD", "backlog-seed")
  const aif = await completeSome("AIF", "ai-for-seed")

  console.log("\n--- Summary ---")
  console.log(`AAD Done: ${aad.length} — ${aad.join(", ") || "none"}`)
  console.log(`AIF Done: ${aif.length} — ${aif.join(", ") || "none"}`)
  console.log(`\n${config.jiraSiteUrl}/jira/software/projects/AAD/boards/34`)
  console.log(`${config.jiraSiteUrl}/jira/software/projects/AIF/boards/70`)
}

main().catch((e) => {
  console.error("Failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
