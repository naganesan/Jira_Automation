# Contributing to Jira Automation

Thanks for helping improve this project. This guide covers local setup, pull requests, and what not to commit.

## Code of conduct

Be respectful. Keep discussion focused on the code, docs, and Jira workflow.

## Ways to contribute

- Report bugs with steps to reproduce
- Improve docs in `README.md`, `mcp-jira-python/README.md`, or this file
- Fix bugs or add features in the React UI, Express backend, or Python MCP server
- Add tests or safer defaults around Jira API calls

## Local setup

1. Fork and clone the repo.
2. Copy `.env.example` to `.env` and fill in your own keys. Never commit `.env`.
3. Install and run:

```bash
npm install
npm run install:all
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000). The backend listens on port `8080`.

Python MCP tools need Python 3.10+:

```bash
cd mcp-jira-python
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
./test-health.sh
```

## Pull requests

1. Create a branch from `main`.
2. Keep the change focused on one fix or feature.
3. Do not commit secrets, tokens, `.env` files, or personal Jira data.
4. Update docs if setup or behavior changes.
5. Open a pull request against `main` and describe:
   - what changed
   - why it changed
   - how you tested it

## Project layout

| Path | Role |
|------|------|
| `frontend/` | React + Vite UI |
| `backend/` | Express API and local MCP chat |
| `mcp-jira-python/` | Local Python Jira MCP tools |
| `.env.example` | Required environment variables |

## Security

If you find a security issue, do not open a public issue with exploit details or live credentials. Contact the maintainer privately through GitHub.

## License

By contributing, you agree that your work is licensed under the MIT License in `LICENSE`.
