#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

# MCP servers speak JSON-RPC on stdin/stdout — not for interactive terminal use
if [ -t 0 ]; then
  echo "jira-python MCP: do not run this in Terminal." >&2
  echo "  Cursor starts it automatically via Settings → MCP → jira-python" >&2
  echo "  To test Jira API: ./test-health.sh" >&2
  exit 0
fi

PYTHON=""
for candidate in python3.12 python3.11 python3.10 python3; do
  if command -v "$candidate" >/dev/null 2>&1; then
    version=$("$candidate" -c "import sys; print(sys.version_info >= (3, 10))" 2>/dev/null || echo False)
    if [ "$version" = "True" ]; then
      PYTHON="$candidate"
      break
    fi
  fi
done

if [ -z "$PYTHON" ]; then
  echo "jira-python MCP requires Python 3.10+. Install: brew install python@3.12" >&2
  exit 1
fi

if [ ! -d ".venv" ]; then
  "$PYTHON" -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  .venv/bin/pip install -q -r requirements.txt
fi

exec .venv/bin/python server.py
