"""Jira Cloud REST + Agile API client for the Python MCP server."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv

_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(_ROOT / ".env")


def _sanitize_token(token: str) -> str:
    return token.replace("=3D", "=").strip()


def _config() -> dict[str, str | int]:
    email = os.getenv("ATLASSIAN_EMAIL", "").strip()
    token = _sanitize_token(os.getenv("ATLASSIAN_API_TOKEN", ""))
    if not email or not token:
        raise ValueError(
            "Missing ATLASSIAN_EMAIL or ATLASSIAN_API_TOKEN in .env (project root)"
        )
    return {
        "site_url": os.getenv("JIRA_SITE_URL", "https://naganesan09.atlassian.net").rstrip("/"),
        "email": email,
        "token": token,
        "project_key": os.getenv("JIRA_PROJECT_KEY", "AAD"),
        "board_id": int(os.getenv("JIRA_BOARD_ID", "34")),
    }


class JiraClient:
    def __init__(self) -> None:
        cfg = _config()
        self.site_url: str = str(cfg["site_url"])
        self.project_key: str = str(cfg["project_key"])
        self.board_id: int = int(cfg["board_id"])
        self._auth = (str(cfg["email"]), str(cfg["token"]))
        self._headers = {"Accept": "application/json", "Content-Type": "application/json"}

    def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        url = f"{self.site_url}{path}"
        with httpx.Client(timeout=60.0) as client:
            response = client.request(
                method,
                url,
                auth=self._auth,
                headers=self._headers,
                **kwargs,
            )
        text = response.text
        body: Any = None
        if text:
            try:
                body = response.json()
            except Exception:
                body = text
        if not response.is_success:
            msg = body
            if isinstance(body, dict) and "errorMessages" in body:
                msg = ", ".join(body["errorMessages"])
            raise RuntimeError(f"Jira API {response.status_code}: {msg}")
        return body

    def search_jql(self, jql: str, max_results: int = 50) -> dict[str, Any]:
        return self._request(
            "POST",
            "/rest/api/3/search/jql",
            json={
                "jql": jql,
                "maxResults": max_results,
                "fields": [
                    "summary",
                    "status",
                    "priority",
                    "assignee",
                    "issuetype",
                    "updated",
                    "labels",
                ],
            },
        )

    def get_issue(self, issue_key: str) -> dict[str, Any]:
        return self._request(
            "GET",
            f"/rest/api/3/issue/{issue_key}?fields=summary,status,priority,assignee,issuetype,description,labels",
        )

    def create_issue(
        self,
        summary: str,
        issue_type: str = "Story",
        description: str | None = None,
        labels: list[str] | None = None,
        priority: str | None = None,
    ) -> dict[str, Any]:
        meta = self._request(
            "GET",
            f"/rest/api/3/issue/createmeta?projectKeys={self.project_key}&expand=projects.issuetypes",
        )
        types = meta.get("projects", [{}])[0].get("issuetypes", [])
        match = next(
            (t for t in types if t.get("name", "").lower() == issue_type.lower()),
            None,
        )
        if not match:
            raise ValueError(f"Issue type '{issue_type}' not found in {self.project_key}")

        fields: dict[str, Any] = {
            "project": {"key": self.project_key},
            "summary": summary,
            "issuetype": {"id": match["id"]},
        }
        if description:
            fields["description"] = {
                "type": "doc",
                "version": 1,
                "content": [
                    {
                        "type": "paragraph",
                        "content": [{"type": "text", "text": description}],
                    }
                ],
            }
        if labels:
            fields["labels"] = labels
        if priority:
            fields["priority"] = {"name": priority}

        return self._request("POST", "/rest/api/3/issue", json={"fields": fields})

    def list_sprints(self, states: str = "active,future,closed") -> dict[str, Any]:
        return self._request(
            "GET",
            f"/rest/agile/1.0/board/{self.board_id}/sprint?state={states}&maxResults=50",
        )

    def create_sprint(self, name: str, goal: str | None = None) -> dict[str, Any]:
        payload: dict[str, Any] = {"name": name, "originBoardId": self.board_id}
        if goal:
            payload["goal"] = goal
        return self._request("POST", "/rest/agile/1.0/sprint", json=payload)

    def update_sprint(self, sprint_id: int, name: str | None = None, goal: str | None = None) -> dict[str, Any]:
        payload: dict[str, Any] = {}
        if name:
            payload["name"] = name
        if goal:
            payload["goal"] = goal
        return self._request("PUT", f"/rest/agile/1.0/sprint/{sprint_id}", json=payload)

    def move_issues_to_sprint(self, sprint_id: int, issue_keys: list[str]) -> None:
        self._request(
            "POST",
            f"/rest/agile/1.0/sprint/{sprint_id}/issue",
            json={"issues": issue_keys},
        )

    def project_stats(self) -> dict[str, Any]:
        data = self.search_jql(f"project = {self.project_key} ORDER BY updated DESC", max_results=100)
        issues = data.get("issues", [])
        by_status: dict[str, int] = {}
        by_priority: dict[str, int] = {}
        for issue in issues:
            fields = issue.get("fields", {})
            status = fields.get("status", {}).get("name", "Unknown")
            priority = fields.get("priority", {}).get("name", "None")
            by_status[status] = by_status.get(status, 0) + 1
            by_priority[priority] = by_priority.get(priority, 0) + 1
        return {
            "projectKey": self.project_key,
            "siteUrl": self.site_url,
            "boardId": self.board_id,
            "totalSampled": len(issues),
            "byStatus": by_status,
            "byPriority": by_priority,
        }
