# Jira Python MCP Server

Stdio MCP server for Jira Cloud — issues, JQL search, sprints. **Secrets live in the project root `.env` only.**

## Tools

| Tool | Description |
|------|-------------|
| `jira_health` | Test API credentials |
| `jira_search_jql` | Search with JQL |
| `jira_get_issue` | Get one issue |
| `jira_create_issue` | Create Story/Task/Bug |
| `jira_list_sprints` | List board sprints |
| `jira_create_sprint` | Create sprint |
| `jira_update_sprint` | Rename/update sprint |
| `jira_move_issues_to_sprint` | Assign issues to sprint |
| `jira_project_stats` | Status/priority counts |

## Required `.env` (project root)

```env
ATLASSIAN_EMAIL=your@email.com
ATLASSIAN_API_TOKEN=your_api_token
JIRA_SITE_URL=https://yoursite.atlassian.net
JIRA_PROJECT_KEY=AAD
JIRA_BOARD_ID=34
```

## Run manually

Requires **Python 3.10+** (use `brew install python@3.12` on Mac).

```bash
chmod +x run.sh
./run.sh
```

## Cursor MCP config

Already wired in `.cursor/mcp.json` as `jira-python`.

Refresh MCP in **Cursor Settings → MCP** after changing `.env`.
