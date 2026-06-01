import { jiraFetch } from "./jira-api.js"

async function main() {
  const meta = (await jiraFetch(
    "/rest/api/3/issue/createmeta?projectKeys=AAD&expand=projects.issuetypes"
  )) as { projects: { issuetypes: { id: string; name: string; subtask: boolean }[] }[] }
  for (const t of meta.projects[0].issuetypes) {
    console.log(`${t.name}${t.subtask ? " (subtask)" : ""} — id ${t.id}`)
  }
}

main()
