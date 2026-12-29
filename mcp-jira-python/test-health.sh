#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

if [ ! -d ".venv" ]; then
  echo "Run once from Cursor MCP refresh, or: ./run.sh < /dev/null" >&2
  chmod +x run.sh 2>/dev/null || true
fi

if [ ! -d ".venv" ]; then
  python3.12 -m venv .venv 2>/dev/null || python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
fi

echo "Testing Jira credentials from project .env ..."
.venv/bin/python -c "
from jira_client import JiraClient
c = JiraClient()
data = c.search_jql(f'project = {c.project_key}', max_results=3)
keys = [i['key'] for i in data.get('issues', [])]
print('OK:', c.site_url, 'project', c.project_key, 'sample', keys)
"
