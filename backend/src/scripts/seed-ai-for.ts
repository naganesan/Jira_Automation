export type IssueDef = {
  summary: string
  issueType: "Story" | "Task"
  priority: "Highest" | "High" | "Medium" | "Low" | "Lowest"
  label: string
  description: string
}

type Raw = [string, "Story" | "Task", IssueDef["priority"], string]

function e(label: string, items: Raw[]): IssueDef[] {
  return items.map(([summary, issueType, priority, description]) => ({
    summary,
    issueType,
    priority,
    label,
    description,
  }))
}

/** 100 AI For platform issues — mirrors AAD structure */
export const ISSUES: IssueDef[] = [
  ...e("llm-core", [
    ["Multi-model inference gateway (GPT, Claude, Llama)", "Story", "Highest", "Route prompts to configured LLM providers with failover."],
    ["Token streaming and SSE response handler", "Task", "High", "Stream partial tokens to clients via Server-Sent Events."],
    ["Model routing rules by cost and latency", "Story", "Highest", "Policy engine picks model tier per request."],
    ["Prompt template library with variables", "Task", "High", "Reusable prompt templates with Mustache-style vars."],
    ["Context window management and truncation", "Story", "High", "Auto-truncate history to fit model limits."],
    ["Rate limits per org and API key", "Task", "Medium", "Token bucket limits by tenant."],
    ["Caching layer for identical prompts", "Task", "Medium", "Redis cache keyed by prompt hash."],
    ["Model fallback chain configuration", "Story", "Medium", "Ordered fallback when primary model errors."],
    ["Export inference logs for audit", "Task", "Low", "Download request/response logs as JSON."],
    ["LLM usage dashboard (tokens, cost)", "Story", "Medium", "Charts for token usage and estimated cost."],
  ]),
  ...e("rag", [
    ["Document ingestion pipeline (PDF, MD, HTML)", "Story", "Highest", "Parse and chunk uploaded documents."],
    ["Embedding service integration (OpenAI, local)", "Task", "Highest", "Generate embeddings via pluggable providers."],
    ["Vector store adapter (Pinecone, pgvector)", "Story", "High", "Abstract vector DB with tenant isolation."],
    ["Semantic search API with relevance scores", "Task", "High", "Top-k retrieval with score threshold."],
    ["Chunking strategies (fixed, semantic)", "Story", "Medium", "Configurable chunk size and overlap."],
    ["RAG query orchestration (retrieve + generate)", "Task", "High", "Pipeline: embed query, retrieve, augment prompt."],
    ["Source citation in generated answers", "Story", "Medium", "Inline citations linking to source chunks."],
    ["Knowledge base per project/workspace", "Task", "Medium", "Scoped collections of documents."],
    ["Re-index job on document update", "Task", "Low", "Background re-embedding when docs change."],
    ["RAG evaluation harness (precision@k)", "Story", "Medium", "Benchmark retrieval quality on test sets."],
  ]),
  ...e("agents", [
    ["Agent runtime with tool registry", "Story", "Highest", "Execute agent loops with registered tools."],
    ["Tool: web search and page fetch", "Task", "High", "Built-in search tool for agents."],
    ["Tool: code execution sandbox", "Task", "Highest", "Isolated Python/JS execution for agents."],
    ["Multi-agent orchestration (planner + worker)", "Story", "High", "Coordinator delegates to specialist agents."],
    ["Agent memory: short and long term", "Story", "Medium", "Session memory plus vector long-term store."],
    ["Human-in-the-loop approval steps", "Task", "High", "Pause agent for user approval on sensitive actions."],
    ["Agent conversation thread UI", "Story", "Medium", "Chat UI showing tool calls and results."],
    ["Custom tool SDK for developers", "Task", "Medium", "npm/Python SDK to register custom tools."],
    ["Agent run timeout and cancellation", "Task", "Medium", "Max runtime with graceful cancel."],
    ["Agent analytics (steps, tools, latency)", "Story", "Low", "Per-run breakdown of agent execution."],
  ]),
  ...e("training", [
    ["Dataset upload and versioning", "Story", "Highest", "CSV/JSONL datasets with version tags."],
    ["Fine-tuning job submission API", "Story", "Highest", "Submit fine-tune jobs to provider APIs."],
    ["Training job status polling and webhooks", "Task", "High", "Track job progress; notify on completion."],
    ["Evaluation metrics (BLEU, ROUGE, custom)", "Task", "High", "Run eval suite on holdout set."],
    ["Hyperparameter config UI", "Story", "Medium", "Learning rate, epochs, batch size forms."],
    ["Model comparison dashboard", "Story", "Medium", "Side-by-side eval results across models."],
    ["Synthetic data generation pipeline", "Task", "Medium", "LLM-generated training examples from seeds."],
    ["Dataset PII scanner before training", "Task", "High", "Block training if PII detected."],
    ["Export fine-tuned model weights metadata", "Task", "Low", "Download model card and metrics."],
    ["Training cost estimator", "Story", "Low", "Estimate $ before starting fine-tune."],
  ]),
  ...e("mlops", [
    ["Model registry with stages (dev/staging/prod)", "Story", "Highest", "Versioned models with promotion workflow."],
    ["Deploy model to inference endpoint", "Story", "Highest", "One-click deploy from registry."],
    ["A/B test two model versions", "Story", "High", "Traffic split between model variants."],
    ["Canary rollout with auto-rollback", "Task", "High", "Gradual traffic shift; rollback on error spike."],
    ["Model artifact storage (S3-compatible)", "Task", "Medium", "Store weights and configs in object storage."],
    ["Inference autoscaling rules", "Task", "Medium", "Scale replicas on queue depth."],
    ["Blue-green deployment for models", "Story", "Medium", "Switch traffic between environments."],
    ["Model deprecation and sunset policy", "Task", "Low", "Notify users before model retirement."],
    ["MLOps pipeline DAG editor", "Story", "Medium", "Visual pipeline for train → eval → deploy."],
    ["Rollback to previous model version", "Task", "High", "Instant revert in registry."],
  ]),
  ...e("safety", [
    ["Prompt injection detection middleware", "Story", "Highest", "Scan inputs for jailbreak patterns."],
    ["PII redaction in prompts and outputs", "Task", "Highest", "Mask emails, phones, SSN in flight."],
    ["Toxicity and hate speech classifier", "Story", "High", "Block or flag harmful content."],
    ["Output policy rules engine", "Task", "High", "Configurable rules on model responses."],
    ["Content moderation review queue", "Story", "Medium", "Human review for flagged outputs."],
    ["Audit log for safety violations", "Task", "High", "Immutable log of blocked requests."],
    ["Allowlist/blocklist topic filters", "Task", "Medium", "Restrict models to approved domains."],
    ["GDPR data deletion for AI logs", "Task", "Medium", "Erase user data from logs and vectors."],
    ["Red team test suite automation", "Story", "Low", "Scheduled adversarial prompt tests."],
    ["Safety dashboard and alert rules", "Story", "Medium", "Metrics on blocks and violations."],
  ]),
  ...e("api", [
    ["REST API: chat completions", "Task", "Highest", "POST /v1/chat/completions OpenAI-compatible."],
    ["REST API: embeddings and RAG query", "Task", "Highest", "Embeddings and retrieval endpoints."],
    ["REST API: agent run and status", "Task", "High", "Start agent, poll status, get result."],
    ["API keys with scoped permissions", "Story", "High", "Keys limited to models and operations."],
    ["OpenAPI 3 spec and Swagger UI", "Task", "Medium", "Auto-generated docs at /docs."],
    ["Webhooks: job.completed, safety.flagged", "Story", "Medium", "Event subscriptions with retries."],
    ["Python and TypeScript SDKs", "Story", "High", "Official client libraries on npm/PyPI."],
    ["GraphQL API for admin queries", "Story", "Low", "Optional GraphQL for dashboards."],
    ["API usage quotas per plan tier", "Task", "High", "Enforce limits by subscription."],
    ["Health and readiness probes", "Task", "High", "/health and /ready for k8s."],
  ]),
  ...e("admin-ui", [
    ["Admin shell: nav, org switcher, search", "Story", "High", "Responsive admin layout."],
    ["Prompt Studio: edit and test prompts", "Story", "Highest", "IDE-like prompt editor with live test."],
    ["Model configuration page", "Story", "High", "Enable models, set defaults, API keys."],
    ["Knowledge base manager UI", "Story", "High", "Upload docs, view chunks, re-index."],
    ["Agent builder visual flow editor", "Story", "Medium", "Drag-drop agent workflow designer."],
    ["API keys management table", "Story", "Medium", "CRUD keys with last-used timestamp."],
    ["Usage and billing dashboard", "Story", "Medium", "Token usage, costs, plan limits."],
    ["Team invites and role assignment", "Story", "High", "Invite users; assign Admin/Developer/Viewer."],
    ["Dark mode for AI console", "Task", "Lowest", "Theme toggle for admin UI."],
    ["Keyboard shortcuts and command palette", "Task", "Low", "Power-user navigation."],
  ]),
  ...e("observability", [
    ["OpenTelemetry traces for LLM calls", "Task", "High", "Distributed tracing across pipeline."],
    ["Token and cost metrics per request", "Task", "Highest", "Prometheus metrics for usage."],
    ["Latency histograms (p50, p95, p99)", "Task", "High", "SLI dashboards for inference."],
    ["Error rate alerts and PagerDuty", "Story", "Medium", "Alert on 5xx and timeout spikes."],
    ["Prompt/response log viewer", "Story", "Medium", "Searchable log UI with filters."],
    ["Grafana dashboard templates", "Task", "Medium", "Pre-built dashboards for AI ops."],
    ["Anomaly detection on usage patterns", "Story", "Low", "Flag unusual token spikes."],
    ["SLO tracking for inference API", "Task", "Medium", "99.9% availability target tracking."],
    ["Export traces to third-party APM", "Task", "Low", "Datadog/New Relic integration."],
    ["Runbook: incident response for models", "Task", "High", "Document outage procedures."],
  ]),
  ...e("qa-launch", [
    ["Unit tests for prompt injection filter", "Task", "High", "80%+ coverage on safety middleware."],
    ["Integration tests for RAG pipeline", "Task", "High", "End-to-end retrieval tests."],
    ["E2E: upload doc → ask question → cite", "Task", "High", "Playwright happy path."],
    ["Load test 1000 concurrent chat requests", "Task", "Medium", "k6 load test report."],
    ["CI: lint, test, security scan", "Task", "High", "GitHub Actions pipeline."],
    ["Docker compose local AI stack", "Task", "Medium", "Local dev with mock models."],
    ["Staging environment with fake LLM", "Task", "High", "Staging uses deterministic mock responses."],
    ["Production launch checklist", "Task", "Medium", "Pre-launch sign-off document."],
    ["Pen-test findings remediation", "Task", "Low", "Track security audit fixes."],
    ["GA announcement and docs site", "Story", "Medium", "Public docs and changelog."],
  ]),
]
