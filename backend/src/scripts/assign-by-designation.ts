import { config } from "../config.js"
import { jiraFetch } from "./jira-api.js"
import { stripOwnerPrefix } from "./assign-tasks-to-people.js"

type Designation =
  | "Engineering Manager"
  | "Product Manager"
  | "Backend Lead"
  | "Frontend Lead"
  | "Security Engineer"
  | "DevOps Engineer"
  | "QA Lead"
  | "Full Stack Engineer"

type OrgMember = { name: string; designation: Designation }

/** Real-org roster: one person per designation */
export const ORG: OrgMember[] = [
  { name: "Sanjay Iyer", designation: "Engineering Manager" },
  { name: "Lakshmi Nair", designation: "Product Manager" },
  { name: "Karthik Rao", designation: "Backend Lead" },
  { name: "Divya Menon", designation: "Frontend Lead" },
  { name: "Rohan Das", designation: "Security Engineer" },
  { name: "Neha Pillai", designation: "DevOps Engineer" },
  { name: "Aditya Verma", designation: "QA Lead" },
  { name: "Pooja Krishnan", designation: "Full Stack Engineer" },
]

const byDesignation = new Map(ORG.map((m) => [m.designation, m]))

function member(designation: Designation): OrgMember {
  return byDesignation.get(designation)!
}

function designationLabel(d: Designation): string {
  return `role-${d.toLowerCase().replace(/\s+/g, "-")}`
}

function ownerLabel(name: string): string {
  return `owner-${name.toLowerCase().replace(/\s+/g, "-")}`
}

export function summaryWithDesignation(summary: string, person: OrgMember): string {
  const base = stripOwnerPrefix(summary).replace(/^\[[^\]]+ · [^\]]+\]\s*/, "")
  return `[${person.designation} · ${person.name}] ${base}`
}

/** Route work to the right designation by epic label and issue type */
function pickAssignee(label: string, issueType: string, summary: string): OrgMember {
  const s = summary.toLowerCase()

  if (s.includes("testing:") || label === "testing" || s.includes("e2e test") || s.includes("unit test")) {
    return member("QA Lead")
  }
  if (label === "devops" || s.includes("ci pipeline") || s.includes("docker") || s.includes("deploy") || s.includes("monitoring")) {
    return member("DevOps Engineer")
  }
  if (label === "security" || s.includes("auth") || s.includes("sso") || s.includes("jwt") || s.includes("oauth") || s.includes("mfa")) {
    return member("Security Engineer")
  }
  if (label === "database" || s.includes("postgresql") || s.includes("migration") || s.includes("schema")) {
    return member("Backend Lead")
  }
  if (label === "api" || s.includes("rest api") || s.includes("webhook") || s.includes("background job")) {
    return member("Backend Lead")
  }
  if (label === "admin-ui" || label === "portal-ui" || s.includes(" ui") || s.includes("page") || s.includes("layout") || s.includes("dashboard")) {
    return issueType === "Task" ? member("Frontend Lead") : member("Frontend Lead")
  }
  if (label === "notifications") {
    return issueType === "Story" ? member("Full Stack Engineer") : member("Backend Lead")
  }
  if (label === "org-setup" || label === "users-rbac" || label === "projects") {
    if (issueType === "Story") return member("Product Manager")
    if (s.includes("api") || s.includes("schema") || s.includes("rbac") || s.includes("audit")) {
      return member("Backend Lead")
    }
    return member("Full Stack Engineer")
  }

  // Stories → PM; Tasks → Full Stack; fallback → Eng Manager
  if (issueType === "Story") return member("Product Manager")
  if (issueType === "Task") return member("Full Stack Engineer")
  return member("Engineering Manager")
}

async function assignIssue(
  key: string,
  person: OrgMember,
  summary: string,
  baseLabels: string[]
): Promise<void> {
  const labels = [
    ...new Set([
      ...baseLabels.filter((l) => !l.startsWith("owner-") && !l.startsWith("role-")),
      ownerLabel(person.name),
      designationLabel(person.designation),
      "org-assigned",
    ]),
  ]

  await jiraFetch(`/rest/api/3/issue/${key}`, {
    method: "PUT",
    body: JSON.stringify({
      fields: {
        summary: summaryWithDesignation(summary, person),
        labels,
      },
    }),
  })
}

async function main() {
  const jql = process.argv.find((a) => a.startsWith("--jql="))?.slice(6) ||
    "project = AAD AND (labels = backlog-seed OR labels = org-sprint OR key = AAD-159 OR labels = testing) ORDER BY key ASC"

  const search = (await jiraFetch("/rest/api/3/search/jql", {
    method: "POST",
    body: JSON.stringify({
      jql,
      maxResults: 200,
      fields: ["summary", "labels", "issuetype"],
    }),
  })) as {
    issues?: { key: string; fields: { summary: string; labels?: string[]; issuetype?: { name: string } } }[]
  }

  const issues = search.issues || []
  if (!issues.length) throw new Error(`No issues matched: ${jql}`)

  console.log(`Assigning ${issues.length} issues by designation...\n`)

  const byPerson = new Map<string, { designation: string; keys: string[] }>()

  for (const issue of issues) {
    const labels = issue.fields.labels || []
    const epicLabel =
      labels.find((l) =>
        ["org-setup", "users-rbac", "projects", "database", "security", "api", "admin-ui", "portal-ui", "notifications", "devops", "testing"].includes(l)
      ) || "general"
    const issueType = issue.fields.issuetype?.name || "Task"
    const baseSummary = stripOwnerPrefix(issue.fields.summary)
    const person = pickAssignee(epicLabel, issueType, baseSummary)

    await assignIssue(issue.key, person, baseSummary, labels)
    const bucket = byPerson.get(person.name) || { designation: person.designation, keys: [] }
    bucket.keys.push(issue.key)
    byPerson.set(person.name, bucket)
    process.stdout.write(`\r  ${issue.key} → ${person.designation} (${person.name})`)
    await new Promise((r) => setTimeout(r, 120))
  }

  console.log("\n\n--- Org assignment summary ---")
  for (const m of ORG) {
    const bucket = byPerson.get(m.name)
    if (!bucket) continue
    console.log(`\n${m.designation} — ${m.name} (${bucket.keys.length})`)
    console.log(`  ${bucket.keys.join(", ")}`)
  }
  console.log(`\nBoard: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
}

const isMain = process.argv[1]?.includes("assign-by-designation")
if (isMain) {
  main().catch((e) => {
    console.error("Assign failed:", e instanceof Error ? e.message : e)
    process.exit(1)
  })
}
