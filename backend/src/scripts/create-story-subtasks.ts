import { config } from "../config.js"
import { jiraFetch } from "./jira-api.js"

function adf(text: string) {
  return {
    type: "doc",
    version: 1,
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  }
}

type SubtaskDef = { summary: string; description: string }

const SUBTASKS: SubtaskDef[] = [
  {
    summary: "Testing: Onboarding step 1 — org profile",
    description: "Verify profile form validation, logo upload, and save flow for step 1.",
  },
  {
    summary: "Testing: Onboarding step 2 — invite team",
    description: "Verify invite email send, expiry link, and member join flow for step 2.",
  },
  {
    summary: "Testing: Onboarding step 3 — first project",
    description: "Verify first project creation, key uniqueness, and wizard completion for step 3.",
  },
]

async function main() {
  const parentKey = process.argv[2] || "AAD-59"
  const issueType = "Subtask" // AAD has no separate "Testing" type; label testing instead

  console.log(`Creating ${SUBTASKS.length} testing subtasks under ${parentKey}...\n`)

  const created: { key: string; summary: string }[] = []

  for (const sub of SUBTASKS) {
    const result = (await jiraFetch("/rest/api/3/issue", {
      method: "POST",
      body: JSON.stringify({
        fields: {
          project: { key: config.jiraProjectKey },
          parent: { key: parentKey },
          summary: sub.summary,
          description: adf(sub.description),
          issuetype: { name: issueType },
          labels: ["testing", "onboarding-wizard"],
        },
      }),
    })) as { key: string }

    created.push({ key: result.key, summary: sub.summary })
    console.log(`✓ ${result.key} — ${sub.summary}`)
    await new Promise((r) => setTimeout(r, 200))
  }

  console.log("\n--- Created ---")
  for (const c of created) {
    console.log(`${c.key}: ${config.jiraSiteUrl}/browse/${c.key}`)
  }
  console.log(`Parent: ${config.jiraSiteUrl}/browse/${parentKey}`)
}

main().catch((e) => {
  console.error("Failed:", e instanceof Error ? e.message : e)
  process.exit(1)
})
