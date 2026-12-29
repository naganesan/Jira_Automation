#!/usr/bin/env python3
"""Jira tools MCP server (stdio) — reads secrets from project root .env"""

from __future__ import annotations

import json
import logging
import sys
from functools import wraps
from typing import Any, Callable

# MCP protocol uses stdout for JSON-RPC only — never print() to stdout
logging.basicConfig(stream=sys.stderr, level=logging.WARNING)
logger = logging.getLogger("jira-python-mcp")

from mcp.server.fastmcp import FastMCP

from jira_client import JiraClient

mcp = FastMCP("jira-python")


def _json(data: Any) -> str:
    return json.dumps(data, indent=2, default=str)


def _client() -> JiraClient:
    return JiraClient()


def _safe_tool(fn: Callable[..., str]) -> Callable[..., str]:
    @wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> str:
        try:
            return fn(*args, **kwargs)
        except Exception as exc:
            logger.exception("tool %s failed", fn.__name__)
            return _json({"error": str(exc), "tool": fn.__name__})

    return wrapper


@mcp.tool()
@_safe_tool
def jira_search_jql(jql: str, max_results: int = 50) -> str:
    """Search Jira issues using JQL (uses /rest/api/3/search/jql)."""
    data = _client().search_jql(jql, max_results=max_results)
    issues = data.get("issues", [])
    rows = [
        {
            "key": i.get("key"),
            "summary": i.get("fields", {}).get("summary"),
            "status": i.get("fields", {}).get("status", {}).get("name"),
            "priority": i.get("fields", {}).get("priority", {}).get("name"),
        }
        for i in issues
    ]
    return _json({"total": data.get("total", len(rows)), "issues": rows})


@mcp.tool()
@_safe_tool
def jira_get_issue(issue_key: str) -> str:
    """Get a single Jira issue by key (e.g. AAD-1)."""
    return _json(_client().get_issue(issue_key))


@mcp.tool()
@_safe_tool
def jira_create_issue(
    summary: str,
    issue_type: str = "Story",
    description: str = "",
    labels: str = "",
    priority: str = "",
) -> str:
    """Create a Jira issue in the default project."""
    label_list = [label.strip() for label in labels.split(",") if label.strip()] if labels else None
    client = _client()
    result = client.create_issue(
        summary=summary,
        issue_type=issue_type,
        description=description or None,
        labels=label_list,
        priority=priority or None,
    )
    key = result.get("key", "")
    return _json({"key": key, "url": f"{client.site_url}/browse/{key}", "raw": result})


@mcp.tool()
@_safe_tool
def jira_list_sprints(states: str = "active,future,closed") -> str:
    """List sprints on the configured Jira board."""
    client = _client()
    data = client.list_sprints(states=states)
    sprints = [
        {"id": s.get("id"), "name": s.get("name"), "state": s.get("state"), "goal": s.get("goal")}
        for s in data.get("values", [])
    ]
    return _json({"boardId": client.board_id, "sprints": sprints})


@mcp.tool()
@_safe_tool
def jira_create_sprint(name: str, goal: str = "") -> str:
    """Create a new sprint on the board."""
    return _json(_client().create_sprint(name=name, goal=goal or None))


@mcp.tool()
@_safe_tool
def jira_update_sprint(sprint_id: int, name: str = "", goal: str = "") -> str:
    """Rename or update a sprint."""
    return _json(
        _client().update_sprint(
            sprint_id=sprint_id,
            name=name or None,
            goal=goal or None,
        )
    )


@mcp.tool()
@_safe_tool
def jira_move_issues_to_sprint(sprint_id: int, issue_keys: str) -> str:
    """Move comma-separated issue keys into a sprint."""
    keys = [key.strip() for key in issue_keys.split(",") if key.strip()]
    _client().move_issues_to_sprint(sprint_id, keys)
    return _json({"sprintId": sprint_id, "moved": keys})


@mcp.tool()
@_safe_tool
def jira_project_stats() -> str:
    """Quick project stats: counts by status and priority (sample of up to 100 issues)."""
    return _json(_client().project_stats())


@mcp.tool()
@_safe_tool
def jira_health() -> str:
    """Verify Jira credentials and API connectivity."""
    client = _client()
    data = client.search_jql(f"project = {client.project_key}", max_results=1)
    issues = data.get("issues", [])
    return _json(
        {
            "ok": True,
            "siteUrl": client.site_url,
            "projectKey": client.project_key,
            "boardId": client.board_id,
            "sampleIssue": issues[0].get("key") if issues else None,
        }
    )


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
