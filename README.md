# Jira AI Automation

Localhost chat UI that talks to a **Cursor AI Agent** connected to **Atlassian Rovo MCP** for Jira Cloud automation.

Create stories, plan sprints, and manage issues from a browser chat at `http://localhost:3000`.

---

## Architecture

```mermaid
flowchart LR
    subgraph Local["Your Mac (localhost)"]
        UI["React Chat UI\n:3000"]
        API["Express Backend\n:8080"]
        Agent["Cursor Agent\n(Cursor SDK)"]
    end

    subgraph Cloud["Atlassian Cloud"]
        MCP["Rovo MCP Server\nmcp.atlassian.com"]
        Jira["Jira Cloud\nnaganesan09.atlassian.net"]
    end

    UI -->|"POST /api/chat"| API
    API -->|"Agent.send()"| Agent
    Agent -->|"MCP tools"| MCP
    MCP -->|"REST API"| Jira
    Agent -->|"reply"| API
    API -->|"JSON response"| UI
```

### Component roles

| Layer | Technology | Port | Role |
|-------|------------|------|------|
| **Frontend** | React + Vite + Tailwind | 3000 | Chat UI — you type commands here |
| **Backend** | Node.js + Express | 8080 | API bridge to Cursor agent |
| **AI Agent** | Cursor SDK (`@cursor/sdk`) | — | Understands natural language, calls tools |
| **MCP** | Atlassian Rovo MCP | HTTPS | Official Jira read/write tools |
| **Jira** | Jira Cloud | — | Stores issues, sprints, boards |

---

## Prerequisites

- **Node.js 18+** (`node -v`)
- **Cursor account** with API key → [cursor.com/dashboard/integrations](https://cursor.com/dashboard/integrations)
- **Jira Cloud site** with project **AAD** (already set up)
- **Atlassian MCP OAuth** completed (you already did this in Cursor)

---

## Quick start

### 1. Clone / open project

```bash
cd "/Users/naga/Desktop/Jira Automation"
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set:

```env
CURSOR_API_KEY=cursor_your_actual_key_here
AGENT_RUNTIME=local
JIRA_PROJECT_KEY=AAD
JIRA_CLOUD_ID=d1b6f1a7-aa7b-42a2-a5fe-49e8c8cab17e
JIRA_SITE_URL=https://naganesan09.atlassian.net
```

Optional (for headless MCP without browser OAuth):

```env
ATLASSIAN_EMAIL=naganesan09@gmail.com
ATLASSIAN_API_TOKEN=your_api_token
```

### 3. Install dependencies

```bash
npm run install:all
```

### 4. Start both servers

```bash
npm run dev
```

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend: [http://localhost:8080/api/health](http://localhost:8080/api/health)

### 5. Try the demo

In the chat UI, type:

```
Create a Story in AAD titled "Login page UI" with description "As a user I want to log in"
```

Or click a suggested prompt chip.

---

## Full workflow (end to end)

### Step 1 — User types in localhost UI

You open `http://localhost:3000` and send a message like:

> "Plan 3 stories for user authentication and create them in Jira"

### Step 2 — Frontend calls backend

```
POST http://localhost:8080/api/chat
{
  "message": "Plan 3 stories...",
  "sessionId": "optional-uuid-for-multi-turn"
}
```

The frontend keeps `sessionId` in `localStorage` so follow-up messages stay in the same conversation.

### Step 3 — Backend runs Cursor agent

The backend uses **Cursor SDK**:

```typescript
const agent = await Agent.create({
  apiKey: CURSOR_API_KEY,
  model: { id: "composer-2.5" },
  local: { cwd: "..." },           // or cloud: { repos: [...] }
  mcpServers: [atlassian MCP config]
})

const run = await agent.send(systemPrompt + userMessage)
```

Agent rules (`.cursor/rules/jira-agent.mdc`) tell the agent to:
- Ask for missing details before creating issues
- Use MCP tools for all Jira actions
- Confirm before bulk creation
- Return issue keys and links

### Step 4 — Agent calls Atlassian MCP tools

The agent automatically discovers and calls tools like:

| MCP Tool | Purpose |
|----------|---------|
| `getAccessibleAtlassianResources` | Get cloud ID |
| `getVisibleJiraProjects` | List projects |
| `createJiraIssue` | Create Story/Task/Bug/Epic |
| `searchJiraIssuesUsingJql` | Search issues |
| `editJiraIssue` | Update fields / sprint |
| `addCommentToJiraIssue` | Add comments |

MCP endpoint: `https://mcp.atlassian.com/v1/mcp/authv2`

### Step 5 — MCP writes to Jira Cloud

Atlassian MCP calls Jira REST API on your site using your OAuth/token permissions.

### Step 6 — Response back to UI

Backend streams agent output, returns:

```json
{
  "reply": "Created AAD-2, AAD-3, AAD-4 ...",
  "sessionId": "...",
  "agentId": "...",
  "runId": "..."
}
```

Frontend displays the reply in the chat.

---

## Connecting to a Cloud Agent (vs Local)

### Local agent (default — recommended for development)

```env
AGENT_RUNTIME=local
```

- Runs on your Mac via Cursor SDK
- Uses `mcp-remote` proxy for Atlassian OAuth (browser login on first run)
- Fast iteration, uses your local `.cursor/` rules and MCP config

### Cloud agent (runs on Cursor's VM)

```env
AGENT_RUNTIME=cloud
CLOUD_REPO_URL=https://github.com/YOUR_USER/jira-ai-automation
```

Requirements:
1. Push this project to GitHub
2. Cursor account with cloud agent access
3. MCP auth via **API token** (recommended for cloud):

```env
ATLASSIAN_EMAIL=your@email.com
ATLASSIAN_API_TOKEN=your_token
```

Enable API token auth in **Atlassian Admin → Rovo → Rovo MCP server → Authentication**.

Cloud agents run even when your laptop sleeps and can open PRs — useful for CI/automation.

---

## MCP connection options

### Option A — OAuth via mcp-remote (local agent, default)

Backend config (automatic when no API token set):

```json
{
  "command": "npx",
  "args": ["-y", "mcp-remote@latest", "https://mcp.atlassian.com/v1/mcp/authv2"]
}
```

First chat request may open a browser for Atlassian login.

### Option B — API token (cloud agent or headless)

```env
ATLASSIAN_EMAIL=naganesan09@gmail.com
ATLASSIAN_API_TOKEN=your_token
```

Backend sends `Authorization: Basic base64(email:token)` to MCP.

### Option C — Cursor IDE MCP (already working)

Your `~/.cursor/mcp.json` already has Atlassian MCP — this is separate from the localhost app but uses the same endpoint.

---

## Project structure

```
Jira Automation/
├── .cursor/
│   ├── mcp.json              # Atlassian MCP for Cursor IDE
│   └── rules/jira-agent.mdc  # Agent behavior rules
├── backend/
│   └── src/
│       ├── index.ts          # Express API (:8080)
│       ├── agent.ts          # Cursor SDK + MCP config
│       ├── sessions.ts       # Multi-turn chat sessions
│       └── config.ts         # Environment config
├── frontend/
│   └── src/
│       ├── App.tsx           # Chat UI (:3000)
│       └── api.ts            # Backend API client
├── .env.example
├── package.json
└── README.md
```

---

## API reference

### `GET /api/health`

Returns backend status and config summary.

### `POST /api/chat`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `message` | string | yes | User message |
| `sessionId` | string | no | Reuse for multi-turn conversation |

**Response:**

```json
{
  "reply": "Created AAD-5 ...",
  "sessionId": "uuid",
  "agentId": "agent-id",
  "runId": "run-id"
}
```

---

## Demo script (for project submission)

1. **Show Jira** — empty backlog at [naganesan09.atlassian.net](https://naganesan09.atlassian.net)
2. **Start app** — `npm run dev`
3. **Open** [http://localhost:3000](http://localhost:3000)
4. **Create story** — "Create a Story in AAD titled Demo Story for project submission"
5. **Show Jira** — new issue appears (e.g. AAD-2)
6. **Plan stories** — "Plan 3 stories for a todo app: add task, mark complete, delete task"
7. **Confirm** — agent proposes structure, you say yes, issues created
8. **Sprint** — "Assign the todo stories to Sprint 1"
9. **Show architecture** — explain UI → Backend → Agent → MCP → Jira flow

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Backend won't start | Set `CURSOR_API_KEY` in `.env` |
| `Backend offline` in UI | Run `npm run dev:backend` |
| MCP auth fails | Complete OAuth in browser, or set API token in `.env` |
| Agent can't create issues | Check Rovo MCP Write permission for Jira in admin.atlassian.com |
| Slow first request | First run downloads `mcp-remote` and may trigger OAuth |
| Cloud agent fails | Set `ATLASSIAN_API_TOKEN` + push repo to GitHub |

---

## Security notes

- Never commit `.env` or API keys
- Agent only has permissions your Atlassian account has
- Use `.gitignore` (already configured)

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and pull request steps.

## License

This project is licensed under the [MIT License](LICENSE).

## Links

- [Atlassian Rovo MCP docs](https://support.atlassian.com/atlassian-rovo-mcp-server/docs/getting-started-with-the-atlassian-remote-mcp-server/)
- [Cursor SDK docs](https://cursor.com/docs/sdk/typescript)
- [Your Jira board](https://naganesan09.atlassian.net/jira/software/projects/AAD/boards)
