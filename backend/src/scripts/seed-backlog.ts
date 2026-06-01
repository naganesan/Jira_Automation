import { config } from "../config.js"
import { jiraFetch, transitionToInProgress } from "./jira-api.js"

type IssueDef = {
  summary: string
  issueType: "Story" | "Task"
  priority: "Highest" | "High" | "Medium" | "Low" | "Lowest"
  label: string
  description: string
}

export const ISSUES: IssueDef[] = [
  // Epic 1 — Organization & Workspace
  { summary: "Create organization profile (name, logo, domain)", issueType: "Story", priority: "Highest", label: "org-setup", description: "Org admin can set name, upload logo, and verify custom domain." },
  { summary: "Configure org timezone and locale defaults", issueType: "Task", priority: "High", label: "org-setup", description: "Persist timezone/locale on org and apply to new users." },
  { summary: "Set up billing plan and subscription tier", issueType: "Story", priority: "Highest", label: "org-setup", description: "Select plan, payment method, and enforce tier limits." },
  { summary: "Define org-level settings schema", issueType: "Task", priority: "High", label: "org-setup", description: "JSON schema for org settings with validation." },
  { summary: "Implement org onboarding wizard (step 1–3)", issueType: "Story", priority: "High", label: "org-setup", description: "Guided setup: profile, invite team, create first project." },
  { summary: "Add org deletion and data retention policy", issueType: "Task", priority: "Medium", label: "org-setup", description: "Soft-delete org with configurable retention window." },
  { summary: "Support multi-org switching for users", issueType: "Story", priority: "Medium", label: "org-setup", description: "User belongs to multiple orgs; switch active org in UI." },
  { summary: "Org branding: colors, logo, email templates", issueType: "Task", priority: "Low", label: "org-setup", description: "Apply branding to app UI and transactional emails." },
  { summary: "Export org configuration as JSON", issueType: "Task", priority: "Low", label: "org-setup", description: "Download org settings for backup or migration." },
  { summary: "Org health dashboard (members, projects, usage)", issueType: "Story", priority: "Medium", label: "org-setup", description: "Dashboard showing member count, active projects, storage." },
  // Epic 2 — User, Roles & Teams
  { summary: "Invite users via email with expiry link", issueType: "Story", priority: "Highest", label: "users-rbac", description: "Send invite email; link expires after 7 days." },
  { summary: "Define roles: Owner, Admin, Member, Viewer", issueType: "Task", priority: "Highest", label: "users-rbac", description: "Seed default roles with documented permissions." },
  { summary: "RBAC permission matrix for org resources", issueType: "Task", priority: "High", label: "users-rbac", description: "Matrix covering org, team, project, and billing actions." },
  { summary: "Create and manage teams within org", issueType: "Story", priority: "High", label: "users-rbac", description: "CRUD teams; assign team lead." },
  { summary: "Assign users to teams and projects", issueType: "Task", priority: "High", label: "users-rbac", description: "Bulk assign users to team/project membership." },
  { summary: "Deactivate/reactivate user accounts", issueType: "Task", priority: "Medium", label: "users-rbac", description: "Deactivate blocks login; reactivate restores access." },
  { summary: "Bulk user import via CSV", issueType: "Story", priority: "Medium", label: "users-rbac", description: "Upload CSV with email, role, team columns." },
  { summary: "User profile: avatar, job title, department", issueType: "Task", priority: "Low", label: "users-rbac", description: "Editable profile fields on user settings page." },
  { summary: "Audit log for role and membership changes", issueType: "Task", priority: "High", label: "users-rbac", description: "Log who changed roles/memberships and when." },
  { summary: "SSO group → role mapping rules", issueType: "Story", priority: "Medium", label: "users-rbac", description: "Map IdP groups to org roles on login." },
  // Epic 3 — Project Lifecycle
  { summary: "Create new project with name, key, description", issueType: "Story", priority: "Highest", label: "projects", description: "Form validates unique project key within org." },
  { summary: "Project templates (Software, Marketing, Ops)", issueType: "Story", priority: "High", label: "projects", description: "Pre-configured templates with default settings." },
  { summary: "Clone existing project structure", issueType: "Story", priority: "Medium", label: "projects", description: "Duplicate project settings without member data." },
  { summary: "Archive and restore projects", issueType: "Task", priority: "Medium", label: "projects", description: "Archived projects read-only; restore reactivates." },
  { summary: "Project settings: visibility (public/private)", issueType: "Task", priority: "High", label: "projects", description: "Private = org members only; public = link share." },
  { summary: "Assign project owner and default team", issueType: "Task", priority: "High", label: "projects", description: "Owner receives notifications; team auto-added." },
  { summary: "Project status workflow (Draft → Active → Done)", issueType: "Story", priority: "Medium", label: "projects", description: "Status transitions with validation rules." },
  { summary: "Project tags and categorization", issueType: "Task", priority: "Low", label: "projects", description: "Tag projects for filtering and reporting." },
  { summary: "Soft-delete project with 30-day recovery", issueType: "Task", priority: "Medium", label: "projects", description: "Deleted projects recoverable within 30 days." },
  { summary: "Project dashboard with key metrics", issueType: "Story", priority: "Medium", label: "projects", description: "Show members, tasks, activity on project home." },
  // Epic 4 — Database & Data Model
  { summary: "Design org → team → project → member schema", issueType: "Task", priority: "Highest", label: "database", description: "ER diagram and table definitions for multi-tenant model." },
  { summary: "PostgreSQL migrations v001–v010", issueType: "Task", priority: "Highest", label: "database", description: "Incremental migrations with up/down scripts." },
  { summary: "Index strategy for org_id and project_key", issueType: "Task", priority: "High", label: "database", description: "Composite indexes for common query patterns." },
  { summary: "Row-level security for multi-tenant isolation", issueType: "Task", priority: "Highest", label: "database", description: "RLS policies enforce org_id on all tenant tables." },
  { summary: "Seed data script for demo org", issueType: "Task", priority: "Medium", label: "database", description: "Populate demo org with sample users and projects." },
  { summary: "Database backup and restore runbook", issueType: "Task", priority: "High", label: "database", description: "Document daily backup and point-in-time restore." },
  { summary: "Connection pooling and read replica config", issueType: "Task", priority: "Medium", label: "database", description: "PgBouncer setup and read replica routing." },
  { summary: "Data validation constraints and FK rules", issueType: "Task", priority: "High", label: "database", description: "NOT NULL, FK, CHECK constraints on core tables." },
  { summary: "Schema versioning and rollback strategy", issueType: "Task", priority: "Medium", label: "database", description: "Version table tracks applied migrations." },
  { summary: "Performance test: 10k projects per org", issueType: "Task", priority: "Low", label: "database", description: "Load test queries at 10k project scale." },
  // Epic 5 — Auth, SSO & Security
  { summary: "Email/password signup and login", issueType: "Story", priority: "Highest", label: "security", description: "Register, verify email, login with bcrypt hashing." },
  { summary: "JWT access + refresh token flow", issueType: "Task", priority: "Highest", label: "security", description: "Short-lived access token; refresh rotation." },
  { summary: "OAuth2 Google/Microsoft SSO", issueType: "Story", priority: "High", label: "security", description: "Social login with account linking." },
  { summary: "MFA (TOTP) for admin accounts", issueType: "Story", priority: "High", label: "security", description: "Enforce TOTP for Owner/Admin roles." },
  { summary: "Password reset and account lockout", issueType: "Task", priority: "High", label: "security", description: "Reset via email; lock after 5 failed attempts." },
  { summary: "API rate limiting per org", issueType: "Task", priority: "Medium", label: "security", description: "Token bucket limiter keyed by org_id." },
  { summary: "CORS and CSP security headers", issueType: "Task", priority: "Medium", label: "security", description: "Strict CORS origins and CSP policy." },
  { summary: "Encrypt sensitive fields at rest", issueType: "Task", priority: "High", label: "security", description: "AES-256 for PII and API keys in DB." },
  { summary: "Pen-test remediation backlog item", issueType: "Task", priority: "Low", label: "security", description: "Track and fix findings from security audit." },
  { summary: "Session management and forced logout", issueType: "Task", priority: "Medium", label: "security", description: "Admin can revoke all sessions for a user." },
  // Epic 6 — Backend API & Services
  { summary: "REST API: CRUD organizations", issueType: "Task", priority: "Highest", label: "api", description: "POST/GET/PUT/DELETE /api/v1/orgs endpoints." },
  { summary: "REST API: CRUD projects", issueType: "Task", priority: "Highest", label: "api", description: "Project CRUD scoped to org with RBAC checks." },
  { summary: "REST API: user and team management", issueType: "Task", priority: "High", label: "api", description: "Endpoints for users, teams, memberships." },
  { summary: "OpenAPI/Swagger documentation", issueType: "Task", priority: "Medium", label: "api", description: "Auto-generated spec at /api/docs." },
  { summary: "Webhook events (project.created, member.added)", issueType: "Story", priority: "Medium", label: "api", description: "Configurable webhooks with retry logic." },
  { summary: "Background job queue for email invites", issueType: "Task", priority: "High", label: "api", description: "Async queue processes invite emails." },
  { summary: "File upload service (avatars, attachments)", issueType: "Story", priority: "Medium", label: "api", description: "S3-compatible storage with signed URLs." },
  { summary: "Search API: projects and users", issueType: "Story", priority: "Medium", label: "api", description: "Full-text search across projects and users." },
  { summary: "Health check and readiness endpoints", issueType: "Task", priority: "High", label: "api", description: "/health and /ready for load balancer." },
  { summary: "API versioning (v1) strategy", issueType: "Task", priority: "Low", label: "api", description: "URL prefix versioning with deprecation policy." },
  // Epic 7 — Admin Dashboard UI
  { summary: "Admin layout: sidebar, header, breadcrumbs", issueType: "Story", priority: "High", label: "admin-ui", description: "Responsive admin shell with navigation." },
  { summary: "Org settings page", issueType: "Story", priority: "High", label: "admin-ui", description: "Edit org profile, timezone, branding." },
  { summary: "User management table with filters", issueType: "Story", priority: "High", label: "admin-ui", description: "Sortable/filterable user list with actions." },
  { summary: "Role assignment UI", issueType: "Story", priority: "Medium", label: "admin-ui", description: "Dropdown to change user role with confirmation." },
  { summary: "Team management UI", issueType: "Story", priority: "Medium", label: "admin-ui", description: "Create/edit teams and manage members." },
  { summary: "Project list with create/edit modals", issueType: "Story", priority: "High", label: "admin-ui", description: "Grid/list view with inline create modal." },
  { summary: "Billing and usage page", issueType: "Story", priority: "Medium", label: "admin-ui", description: "Show plan, usage meters, upgrade CTA." },
  { summary: "Audit log viewer", issueType: "Story", priority: "Medium", label: "admin-ui", description: "Filterable audit log table for admins." },
  { summary: "Responsive design for tablet", issueType: "Task", priority: "Low", label: "admin-ui", description: "Admin UI usable on iPad viewport." },
  { summary: "Dark mode for admin UI", issueType: "Task", priority: "Lowest", label: "admin-ui", description: "Toggle dark/light theme preference." },
  // Epic 8 — Member Portal UI
  { summary: "Member home: my projects and teams", issueType: "Story", priority: "High", label: "portal-ui", description: "Dashboard showing assigned projects and teams." },
  { summary: "Project detail page", issueType: "Story", priority: "High", label: "portal-ui", description: "Project overview with members and activity." },
  { summary: "Join project via invite link", issueType: "Story", priority: "High", label: "portal-ui", description: "Accept invite link and join project." },
  { summary: "User profile settings page", issueType: "Story", priority: "Medium", label: "portal-ui", description: "Edit name, avatar, notification prefs." },
  { summary: "Notification preferences UI", issueType: "Story", priority: "Medium", label: "portal-ui", description: "Toggle email/in-app notification types." },
  { summary: "Activity feed for project updates", issueType: "Story", priority: "Medium", label: "portal-ui", description: "Chronological feed of project events." },
  { summary: "Quick-create project shortcut", issueType: "Story", priority: "Low", label: "portal-ui", description: "Header shortcut to create project modal." },
  { summary: "Empty states and onboarding tips", issueType: "Task", priority: "Low", label: "portal-ui", description: "Helpful empty states for new users." },
  { summary: "Accessibility (WCAG 2.1 AA) pass", issueType: "Task", priority: "Medium", label: "portal-ui", description: "Keyboard nav, ARIA labels, contrast fixes." },
  { summary: "Mobile-friendly member views", issueType: "Story", priority: "Medium", label: "portal-ui", description: "Responsive layouts for phone screens." },
  // Epic 9 — Notifications, Audit & Reports
  { summary: "Email: welcome and org invite", issueType: "Task", priority: "High", label: "notifications", description: "Transactional templates for welcome and invite." },
  { summary: "Email: project created notification", issueType: "Task", priority: "Medium", label: "notifications", description: "Notify team when new project is created." },
  { summary: "In-app notification center", issueType: "Story", priority: "Medium", label: "notifications", description: "Bell icon with unread count and list." },
  { summary: "Slack integration for project events", issueType: "Story", priority: "Low", label: "notifications", description: "Post project events to Slack channel." },
  { summary: "Audit trail: who did what, when", issueType: "Task", priority: "High", label: "notifications", description: "Immutable audit log for compliance." },
  { summary: "Export audit log to CSV", issueType: "Task", priority: "Low", label: "notifications", description: "Download filtered audit log as CSV." },
  { summary: "Org usage report (users, projects, storage)", issueType: "Story", priority: "Medium", label: "notifications", description: "Monthly usage summary for admins." },
  { summary: "Weekly digest email for admins", issueType: "Story", priority: "Low", label: "notifications", description: "Weekly summary of org activity." },
  { summary: "Real-time websocket notifications", issueType: "Story", priority: "Medium", label: "notifications", description: "Push notifications via WebSocket." },
  { summary: "Notification delivery retry and dead-letter", issueType: "Task", priority: "Medium", label: "notifications", description: "Retry failed deliveries; DLQ for failures." },
  // Epic 10 — QA, DevOps & Launch
  { summary: "Unit tests for auth and RBAC", issueType: "Task", priority: "High", label: "devops", description: "80%+ coverage on auth and permission logic." },
  { summary: "Integration tests for project CRUD API", issueType: "Task", priority: "High", label: "devops", description: "API integration tests with test DB." },
  { summary: "E2E test: org signup → create project", issueType: "Task", priority: "High", label: "devops", description: "Playwright test for core happy path." },
  { summary: "CI pipeline: lint, test, build", issueType: "Task", priority: "High", label: "devops", description: "GitHub Actions on every PR." },
  { summary: "Docker compose for local dev", issueType: "Task", priority: "Medium", label: "devops", description: "One-command local stack with Postgres." },
  { summary: "Staging environment setup", issueType: "Task", priority: "High", label: "devops", description: "Staging mirrors prod with test data." },
  { summary: "Production deployment runbook", issueType: "Task", priority: "High", label: "devops", description: "Step-by-step deploy and rollback guide." },
  { summary: "Monitoring: logs, metrics, alerts", issueType: "Task", priority: "Medium", label: "devops", description: "Datadog/Grafana dashboards and alerts." },
  { summary: "Load test baseline report", issueType: "Task", priority: "Low", label: "devops", description: "k6 load test with p95 latency report." },
  { summary: "Launch checklist and rollback plan", issueType: "Task", priority: "Medium", label: "devops", description: "Pre-launch checklist and rollback steps." },
]

function adf(text: string) {
  return {
    type: "doc",
    version: 1,
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  }
}

async function verifyAuth() {
  await jiraFetch("/rest/api/3/myself")
}

async function verifyProject() {
  try {
    return (await jiraFetch(`/rest/api/3/project/${config.jiraProjectKey}`)) as { id: string; key: string }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (!msg.includes("404")) throw e
    console.log(`Project ${config.jiraProjectKey} not found — cannot auto-create without admin auth.`)
    throw new Error(`Project ${config.jiraProjectKey} does not exist. Create it in Jira first.`)
  }
}

async function createIssue(issue: IssueDef): Promise<string> {
  const result = (await jiraFetch("/rest/api/3/issue", {
    method: "POST",
    body: JSON.stringify({
      fields: {
        project: { key: config.jiraProjectKey },
        summary: issue.summary,
        description: adf(issue.description),
        issuetype: { name: issue.issueType },
        priority: { name: issue.priority },
        labels: [issue.label, "backlog-seed", ...(issue.issueType === "Task" ? ["app-build"] : [])],
      },
    }),
  })) as { key: string }
  return result.key
}

async function main() {
  console.log(`Seeding ${ISSUES.length} issues into ${config.jiraProjectKey} backlog...`)
  console.log(`Site: ${config.jiraSiteUrl}`)

  await verifyAuth()
  await verifyProject()

  const created: string[] = []
  const failed: { summary: string; error: string }[] = []

  for (let i = 0; i < ISSUES.length; i++) {
    const issue = ISSUES[i]
    try {
      const key = await createIssue(issue)
      await transitionToInProgress(key)
      created.push(key)
      process.stdout.write(`\r[${i + 1}/${ISSUES.length}] ${key} → In Progress`)
      await new Promise((r) => setTimeout(r, 150))
    } catch (e) {
      failed.push({ summary: issue.summary, error: e instanceof Error ? e.message : String(e) })
    }
  }

  console.log("\n\n--- Results ---")
  console.log(`Created: ${created.length}`)
  console.log(`Failed: ${failed.length}`)

  if (created.length) {
    console.log("\nIssue keys:")
    console.log(created.join(", "))
    console.log(`\nBoard: ${config.jiraSiteUrl}/jira/software/projects/${config.jiraProjectKey}/boards/${config.jiraBoardId}`)
    console.log(`Sample: ${config.jiraSiteUrl}/browse/${created[0]}`)
  }

  if (failed.length) {
    console.log("\nFailures (first 5):")
    for (const f of failed.slice(0, 5)) console.log(`- ${f.summary}: ${f.error}`)
    process.exit(1)
  }
}

const isMain = process.argv[1]?.includes("seed-backlog")
if (isMain) {
  main().catch((e) => {
    console.error("Seed failed:", e instanceof Error ? e.message : e)
    process.exit(1)
  })
}
