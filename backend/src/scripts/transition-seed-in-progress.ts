import { config } from "../config.js"
import { ISSUES } from "./seed-backlog.js"
import { transitionToInProgress } from "./jira-api.js"

const START_NUM = 55

type Filter = "Task" | "Story" | "all"

function issueKey(index: number): string {
  return `${config.jiraProjectKey}-${START_NUM + index}`
}

function parseFilter(): Filter {
  const arg = process.argv.find((a) => a.startsWith("--type="))?.split("=")[1]
  if (arg === "Task" || arg === "Story" || arg === "all") return arg
  return "all"
}

async function main() {
  const filter = parseFilter()
  const indices = ISSUES.map((issue, i) => {
    if (filter === "all") return i
    return issue.issueType === filter ? i : -1
  }).filter((i) => i >= 0)

  const label = filter === "all" ? "seed" : filter
  console.log(`Transitioning ${indices.length} ${label} issues to In Progress...\n`)

  let done = 0
  let skipped = 0
  let failed = 0
  const failedKeys: string[] = []

  for (let n = 0; n < indices.length; n++) {
    const i = indices[n]
    const key = issueKey(i)
    try {
      const result = await transitionToInProgress(key)
      if (result === "done") done++
      else if (result === "skipped") skipped++
      else {
        failed++
        failedKeys.push(key)
      }
      process.stdout.write(`\r[${n + 1}/${indices.length}] ${key} — ${result}`)
      await new Promise((r) => setTimeout(r, 120))
    } catch (e) {
      failed++
      failedKeys.push(key)
      console.error(`\n${key}: ${e instanceof Error ? e.message : e}`)
    }
  }

  console.log("\n\n--- Results ---")
  console.log(`In Progress: ${done} | Already: ${skipped} | Failed: ${failed}`)
  if (failedKeys.length) console.log(`Failed keys: ${failedKeys.join(", ")}`)
  console.log(`\nBoard: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
  if (indices.length) console.log(`Sample: ${config.jiraSiteUrl}/browse/${issueKey(indices[0])}`)

  if (failed) process.exit(1)
}

main().catch((e) => {
  console.error("Transition failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
