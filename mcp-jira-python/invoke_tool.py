#!/usr/bin/env python3
"""CLI bridge: run one jira-python tool, print JSON to stdout (for Node backend)."""

from __future__ import annotations

import json
import sys

from jira_client import JiraClient


def _client() -> JiraClient:
    return JiraClient()


def _run(name: str, args: dict) -> dict:
    c = _client()

    if name == "jira_health":
        data = c.search_jql(f"project = {c.project_key}", max_results=1)
        issues = data.get("issues", [])
        return {
            "ok": True,
            "siteUrl": c.site_url,
            "projectKey": c.project_key,
            "boardId": c.board_id,
            "sampleIssue": issues[0].get("key") if issues else None,
        }

    if name == "jira_search_jql":
        data = c.search_jql(args.get("jql", ""), max_results=int(args.get("max_results", 50)))
        issues = data.get("issues", [])
        return {
            "total": data.get("total", len(issues)),
            "issues": [
                {
                    "key": i.get("key"),
                    "summary": i.get("fields", {}).get("summary"),
                    "status": i.get("fields", {}).get("status", {}).get("name"),
                }
                for i in issues
            ],
        }

    if name == "jira_get_issue":
        return c.get_issue(str(args.get("issue_key", "")))

    if name == "jira_create_issue":
        labels = args.get("labels")
        if isinstance(labels, str):
            labels = [x.strip() for x in labels.split(",") if x.strip()]
        result = c.create_issue(
            summary=str(args.get("summary", "")),
            issue_type=str(args.get("issue_type", "Story")),
            description=args.get("description") or None,
            labels=labels,
            priority=args.get("priority") or None,
        )
        key = result.get("key", "")
        return {"key": key, "url": f"{c.site_url}/browse/{key}", "raw": result}

    if name == "jira_list_sprints":
        data = c.list_sprints(states=str(args.get("states", "active,future,closed")))
        return {
            "boardId": c.board_id,
            "sprints": [
                {"id": s.get("id"), "name": s.get("name"), "state": s.get("state")}
                for s in data.get("values", [])
            ],
        }

    if name == "jira_create_sprint":
        return c.create_sprint(name=str(args.get("name", "")), goal=args.get("goal") or None)

    if name == "jira_update_sprint":
        return c.update_sprint(
            sprint_id=int(args["sprint_id"]),
            name=args.get("name") or None,
            goal=args.get("goal") or None,
        )

    if name == "jira_move_issues_to_sprint":
        keys = args.get("issue_keys", "")
        if isinstance(keys, str):
            key_list = [k.strip() for k in keys.split(",") if k.strip()]
        else:
            key_list = list(keys)
        c.move_issues_to_sprint(int(args["sprint_id"]), key_list)
        return {"sprintId": args["sprint_id"], "moved": key_list}

    if name == "jira_project_stats":
        return c.project_stats()

    raise ValueError(f"Unknown tool: {name}")


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: invoke_tool.py <tool_name> [json_args]"}))
        sys.exit(1)

    name = sys.argv[1]
    args: dict = {}
    if len(sys.argv) > 2:
        args = json.loads(sys.argv[2])

    try:
        result = _run(name, args)
        print(json.dumps({"ok": True, "tool": name, "result": result}, default=str))
    except Exception as exc:
        print(json.dumps({"ok": False, "tool": name, "error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
