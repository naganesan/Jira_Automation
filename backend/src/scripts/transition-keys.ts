import { config } from "../config.js"
import { transitionToInProgress } from "./jira-api.js"

const keys = process.argv.slice(2)
if (!keys.length) {
  console.error("Usage: tsx transition-keys.ts AAD-156 AAD-157 ...")
  process.exit(1)
}

async function main() {
  for (const key of keys) {
    const result = await transitionToInProgress(key)
    console.log(`${key}: ${result} — ${config.jiraSiteUrl}/browse/${key}`)
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
