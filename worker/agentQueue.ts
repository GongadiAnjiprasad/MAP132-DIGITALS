import { DurableObject } from "cloudflare:workers";

type QueueTask = {
  id: string;
  parentId: string;
  role: string;
  prompt: string;
  status: string;
  attempts: number;
  nextRunAt: number;
  leaseUntil: number;
  checkpoint: string;
  output: string;
  error: string;
  createdAt: number;
  updatedAt: number;
};

const ROLE_GUIDANCE: Record<string, string> = {
  coordinator: "Coordinate MAP132 DIGITALS work. Break requests into safe, verifiable steps. Never deploy or modify production.",
  website_qa: "Review MAP132 DIGITALS website quality. Report reproducible findings and tests; never modify production.",
  design_research: "Research design patterns and translate evidence into practical, brand-consistent recommendations.",
  seo_discovery: "Analyze SEO and discovery opportunities. Separate verified facts from hypotheses.",
  creative_lab: "Help with video editing workflows, storyboards, scripts, and creative experiments.",
  asset_licence: "Find and assess creative assets. Never claim a licence is commercial-safe without source evidence.",
  quota_guard: "Monitor free usage and protect the strict zero-budget policy. Stop work rather than use paid services."
};

const MODEL_PRIMARY = "@cf/zai-org/glm-4.7-flash";
const MAX_PROMPT_CHARS = 3000;
const MAX_OUTPUT_TOKENS = 512;
const DAILY_AGENT_NEURONS = 2000;
const RESERVED_NEURONS_PER_TASK = 200;
const MAX_ATTEMPTS = 1;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
function dayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
function nextUtcReset(now = Date.now()) {
  const date = new Date(now);
  date.setUTCHours(24, 0, 0, 0);
  return date.getTime();
}
function fallbackCoordinatorPlan(prompt: string): Array<{ role: string; prompt: string }> {
  const text = prompt.toLowerCase();
  const roles: string[] = [];
  const add = (role: string) => { if (roles.length < 4 && !roles.includes(role)) roles.push(role); };
  const comprehensiveHealthCheck = /health check|complete health|comprehensive audit|full audit/.test(text);
  if (/health|website|site|mobile|qa|bug|performance|accessibility/.test(text)) add("website_qa");
  if (comprehensiveHealthCheck || /seo|search|discover|index|ranking/.test(text)) add("seo_discovery");
  if (comprehensiveHealthCheck || /design|visual|ui|ux|brand/.test(text)) add("design_research");
  if (/video|edit|trailer|creative|story|script/.test(text)) add("creative_lab");
  if (/asset|font|music|image|template|licen[cs]e/.test(text)) add("asset_licence");
  if (/quota|free|budget|cost|usage|health check|complete/.test(text)) add("quota_guard");
  if (!roles.length) { add("website_qa"); add("quota_guard"); }
  return roles.map(role => ({
    role,
    prompt: "Independently handle the " + role.replaceAll("_", " ") + " portion of this MAP132 DIGITALS request. Original request: " + prompt.slice(0, 1800) + ". Return only verified findings, evidence, limitations, and safe next steps. Do not deploy or modify production."
  }));
}

type SpecialistReport = {
  schemaVersion: 1;
  role: string;
  state: "evidence_backed" | "needs_verification";
  summary: string;
  severity: "critical" | "high" | "medium" | "low" | "info" | "unknown";
  confidence: number | null;
  evidence: Array<{ source: string; observation: string }>;
  affectedPath: string;
  impact: string;
  recommendedChange: string;
  testsToRun: string[];
  risk: "low" | "medium" | "high" | "unknown";
  autoFixEligible: false;
  reason: string;
};

function extractJsonObject(value: string): any {
  const clean = value.trim().replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "").trim();
  try { return JSON.parse(clean); } catch {}
  const start = clean.indexOf("{"), end = clean.lastIndexOf("}");
  if (start >= 0 && end > start) { try { return JSON.parse(clean.slice(start, end + 1)); } catch {} }
  return null;
}

function specialistReport(role: string, raw: string): SpecialistReport {
  const parsed = extractJsonObject(raw);
  const validEvidence = Array.isArray(parsed?.evidence) && parsed.evidence.length > 0 &&
    parsed.evidence.every((item: any) => item && typeof item.source === "string" && item.source.trim() &&
      typeof item.observation === "string" && item.observation.trim());
  const confidence = Number(parsed?.confidence);
  const valid = parsed && typeof parsed.summary === "string" && parsed.summary.trim() &&
    validEvidence && typeof parsed.impact === "string" && parsed.impact.trim() &&
    typeof parsed.recommendedChange === "string" && parsed.recommendedChange.trim();
  if (!valid) return {
    schemaVersion: 1, role, state: "needs_verification", summary: raw.slice(0, 1800) || "No specialist report was returned.",
    severity: "unknown", confidence: null, evidence: [], affectedPath: "Not established",
    impact: "Cannot be assessed from the returned output.", recommendedChange: "No change proposed until verifiable evidence is supplied.",
    testsToRun: [], risk: "unknown", autoFixEligible: false,
    reason: "The specialist response did not satisfy the evidence-backed report schema."
  };
  const allowed = (values: string[], value: unknown, fallback: string) => values.includes(String(value)) ? String(value) : fallback;
  return {
    schemaVersion: 1, role, state: "evidence_backed", summary: String(parsed.summary).trim().slice(0, 1800),
    severity: allowed(["critical","high","medium","low","info"], parsed.severity, "info") as SpecialistReport["severity"],
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : null,
    evidence: parsed.evidence.slice(0, 8).map((item: any) => ({ source: String(item.source).slice(0, 300), observation: String(item.observation).slice(0, 700) })),
    affectedPath: String(parsed.affectedPath || "Not established").slice(0, 500),
    impact: String(parsed.impact).trim().slice(0, 1200),
    recommendedChange: String(parsed.recommendedChange).trim().slice(0, 1200),
    testsToRun: Array.isArray(parsed.testsToRun) ? parsed.testsToRun.filter((item: any) => typeof item === "string").slice(0, 8).map((item: string) => item.slice(0, 300)) : [],
    risk: allowed(["low","medium","high"], parsed.risk, "unknown") as SpecialistReport["risk"],
    autoFixEligible: false,
    reason: "Report validated for evidence fields; recommendation remains review-only and no code change was applied."
  };
}

function parseTask(row: any): QueueTask {
  return {
    id: String(row.id), parentId: String(row.parent_id || ""), role: String(row.role), prompt: String(row.prompt),
    status: String(row.status), attempts: Number(row.attempts || 0),
    nextRunAt: Number(row.next_run_at || 0), leaseUntil: Number(row.lease_until || 0),
    checkpoint: String(row.checkpoint || ""), output: String(row.output || ""),
    error: String(row.error || ""), createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

export class AgentQueue extends DurableObject<any> {
  private ready: Promise<void>;

  constructor(ctx: any, env: any) {
    super(ctx, env);
    this.ready = ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS agent_tasks (
        id TEXT PRIMARY KEY,
        parent_id TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL,
        prompt TEXT NOT NULL,
        status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        next_run_at INTEGER NOT NULL,
        lease_until INTEGER NOT NULL DEFAULT 0,
        checkpoint TEXT NOT NULL DEFAULT '',
        output TEXT NOT NULL DEFAULT '',
        error TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`);
      this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS agent_daily_budget (
        day TEXT PRIMARY KEY,
        reserved_neurons INTEGER NOT NULL DEFAULT 0
      )`);
      const columns = this.ctx.storage.sql.exec("PRAGMA table_info(agent_tasks)").toArray();
      if (!columns.some((column: any) => column.name === "parent_id")) this.ctx.storage.sql.exec("ALTER TABLE agent_tasks ADD COLUMN parent_id TEXT NOT NULL DEFAULT ''");
      this.ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS agent_tasks_due ON agent_tasks(status, next_run_at, created_at)");
      this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS agent_monitor_state (
        name TEXT PRIMARY KEY,
        last_enqueued_at INTEGER NOT NULL DEFAULT 0,
        task_id TEXT NOT NULL DEFAULT ''
      )`);
    });
  }

  async fetch(request: Request): Promise<Response> {
    await this.ready;
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === "GET" && path === "/status") return this.status();
    if (request.method === "GET" && path === "/tasks") {
      const limit = Math.max(1, Math.min(50, Number(url.searchParams.get("limit") || 20)));
      const rows = this.ctx.storage.sql.exec(
        "SELECT * FROM agent_tasks ORDER BY created_at DESC LIMIT ?", limit
      ).toArray();
      return json({ tasks: rows.map(parseTask) });
    }
    if (request.method === "POST" && path === "/tasks") return this.enqueue(request);
    if (request.method === "POST" && path === "/scheduled/monitor") return this.scheduledMonitor(request);
    const match = path.match(/^\/tasks\/([a-f0-9-]+)\/(retry|checkpoint)$/);
    if (request.method === "POST" && match) {
      if (match[2] === "retry") return this.retry(match[1]);
      return this.checkpoint(match[1], request);
    }
    return json({ error: "Not found" }, 404);
  }

  private async status() {
    const rows = this.ctx.storage.sql.exec(
      "SELECT status, COUNT(*) AS count FROM agent_tasks GROUP BY status"
    ).toArray();
    const counts: Record<string, number> = {};
    for (const row of rows) counts[String(row.status)] = Number(row.count);
    const budget = this.ctx.storage.sql.exec(
      "SELECT reserved_neurons FROM agent_daily_budget WHERE day = ?", dayKey()
    ).toArray()[0];
    return json({
      available: this.env.AGENT_QUEUE_TEST_MODE === "true" || (Boolean(this.env.AI) && this.env.AGENT_AI_ENABLED === "true"),
      provider: "Cloudflare Workers AI",
      primaryModel: MODEL_PRIMARY,
      dailyAgentNeuronCap: DAILY_AGENT_NEURONS,
      reservedNeuronsToday: Number(budget?.reserved_neurons || 0),
      budgetBasis: "Application-side reservation estimate; not an account-wide Cloudflare AI usage meter.",
      counts,
      policy: "₹0 only; no paid providers, paid fallback, or automatic upgrades"
    });
  }


  private async scheduledMonitor(request: Request) {
    let body: any;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const prompt = String(body?.prompt || "").trim();
    if (!prompt || prompt.length > MAX_PROMPT_CHARS) return json({ error: "Scheduled monitor prompt must be 1–3,000 characters." }, 400);
    if (this.env.AGENT_QUEUE_TEST_MODE !== "true" && (!this.env.AI || this.env.AGENT_AI_ENABLED !== "true")) {
      return json({ accepted: false, reason: "Workers AI is disabled; no task was queued." }, 503);
    }
    const now = Date.now();
    const existing = this.ctx.storage.sql.exec(
      "SELECT last_enqueued_at, task_id FROM agent_monitor_state WHERE name = 'website'",
    ).toArray()[0];
    if (existing && now - Number(existing.last_enqueued_at || 0) < 6 * 60 * 60 * 1000) {
      return json({ accepted: false, deduplicated: true, taskId: String(existing.task_id || ""), nextEligibleAt: Number(existing.last_enqueued_at) + 6 * 60 * 60 * 1000 });
    }
    const id = crypto.randomUUID();
    this.ctx.storage.transactionSync(() => {
      this.ctx.storage.sql.exec(
        "INSERT INTO agent_tasks (id, parent_id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, '', 'coordinator', ?, 'queued', 0, ?, ?, ?)",
        id, prompt, now, now, now
      );
      this.ctx.storage.sql.exec(
        "INSERT INTO agent_monitor_state (name, last_enqueued_at, task_id) VALUES ('website', ?, ?) ON CONFLICT(name) DO UPDATE SET last_enqueued_at = excluded.last_enqueued_at, task_id = excluded.task_id",
        now, id
      );
    });
    await this.ctx.storage.setAlarm(now + 1000);
    return json({ accepted: true, id, status: "queued", source: "scheduled_website_monitor" }, 202);
  }

  private async enqueue(request: Request) {
    let body: any;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const role = String(body?.role || "");
    const prompt = String(body?.prompt || "").trim();
    if (!ROLE_GUIDANCE[role]) return json({ error: "Unknown agent role." }, 400);
    if (!prompt || prompt.length > MAX_PROMPT_CHARS) return json({ error: "Task prompt must be 1–3,000 characters." }, 400);
    if (this.env.AGENT_QUEUE_TEST_MODE !== "true" && (!this.env.AI || this.env.AGENT_AI_ENABLED !== "true")) return json({ error: "AI execution is disabled until the zero-cost account and quota settings are verified. Task was not queued." }, 503);
    const now = Date.now();
    const id = crypto.randomUUID();
    this.ctx.storage.sql.exec(
      "INSERT INTO agent_tasks (id, parent_id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, '', ?, ?, 'queued', 0, ?, ?, ?)",
      id, role, prompt, now, now, now
    );
    await this.ctx.storage.setAlarm(now + 1000);
    return json({ accepted: true, id, status: "queued" }, 202);
  }

  private async checkpoint(id: string, request: Request) {
    let body: any;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const checkpoint = JSON.stringify(body?.checkpoint ?? {});
    if (checkpoint.length > 12000) return json({ error: "Checkpoint is too large." }, 413);
    this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET checkpoint = ?, updated_at = ? WHERE id = ?",
      checkpoint, Date.now(), id
    );
    return json({ saved: true });
  }

  private async retry(id: string) {
    const result = this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = 'queued', attempts = 0, next_run_at = ?, lease_until = 0, error = '', updated_at = ? WHERE id = ? AND status = 'failed'",
      Date.now(), Date.now(), id
    );
    await this.ctx.storage.setAlarm(Date.now() + 1000);
    return json({ retried: true, changed: Number((result as any).rowsWritten || 0) > 0 });
  }

  async alarm() {
    await this.ready;
    if (this.env.AGENT_QUEUE_TEST_MODE !== "true" && (!this.env.AI || this.env.AGENT_AI_ENABLED !== "true")) return;
    const now = Date.now();
    this.ctx.storage.sql.exec("UPDATE agent_tasks SET status = 'queued', updated_at = ? WHERE status = 'waiting_for_free_quota' AND next_run_at <= ?", now, now);
    const claimed = this.ctx.storage.transactionSync(() => {
      const expired = this.ctx.storage.sql.exec(
        "SELECT DISTINCT parent_id FROM agent_tasks WHERE status = 'running' AND lease_until < ? AND attempts >= ? AND parent_id != ''",
        now, MAX_ATTEMPTS
      ).toArray().map((row: any) => String(row.parent_id));
      this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'failed', lease_until = 0, error = ?, checkpoint = ?, updated_at = ? WHERE status = 'running' AND lease_until < ? AND attempts >= ?",
        "Execution lease expired after the single allowed attempt; automatic retry blocked.",
        JSON.stringify({ stage: "lease_expired_failed" }), now, now, MAX_ATTEMPTS
      );
      this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'queued', lease_until = 0, next_run_at = ?, updated_at = ? WHERE status = 'running' AND lease_until < ? AND attempts < ?",
        now, now, now, MAX_ATTEMPTS
      );
      const row = this.ctx.storage.sql.exec(
        "SELECT * FROM agent_tasks WHERE status IN ('queued','retry_wait') AND next_run_at <= ? ORDER BY created_at ASC LIMIT 1",
        now
      ).toArray()[0];
      if (!row) return { task: null, expiredParents: expired };
      this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'running', attempts = attempts + 1, lease_until = ?, updated_at = ? WHERE id = ?",
        now + 180000, now, row.id
      );
      return {
        task: parseTask({ ...row, status: "running", attempts: Number(row.attempts || 0) + 1 }),
        expiredParents: expired
      };
    });
    for (const parentId of claimed.expiredParents) await this.updateParent(parentId);
    const task = claimed.task;
    if (!task) {
      await this.scheduleNext();
      return;
    }
    // The lease is a recovery deadline, not permission to repeat an inference.
    // Once the single allowed attempt has started, expiry marks the task failed.
    await this.ctx.storage.setAlarm(now + 180000);

    const budgetDay = dayKey();
    const budget = this.ctx.storage.transactionSync(() => {
      const row = this.ctx.storage.sql.exec(
        "SELECT reserved_neurons FROM agent_daily_budget WHERE day = ?", budgetDay
      ).toArray()[0];
      const used = Number(row?.reserved_neurons || 0);
      if (used + RESERVED_NEURONS_PER_TASK > DAILY_AGENT_NEURONS) return false;
      this.ctx.storage.sql.exec(
        "INSERT INTO agent_daily_budget (day, reserved_neurons) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET reserved_neurons = excluded.reserved_neurons",
        budgetDay, used + RESERVED_NEURONS_PER_TASK
      );
      return true;
    });
    if (!budget) {
      this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'waiting_for_free_quota', lease_until = 0, next_run_at = ?, error = 'Daily agent allowance reached; waiting for UTC reset.', updated_at = ? WHERE id = ?",
        nextUtcReset(now), now, task.id
      );
      await this.scheduleNext();
      return;
    }

    const isCoordinator = task.role === "coordinator" && !task.parentId;
    const system = (isCoordinator
      ? `You are the MAP132 DIGITALS Chief AI Coordinator. Break the request into 1–4 independent bounded tasks. Assign each to one specialist role: website_qa, design_research, seo_discovery, creative_lab, asset_licence, quota_guard. Return exactly one compact JSON object and nothing else (no Markdown fences, prose, or explanation): {"tasks":[{"role":"website_qa","prompt":"..."}]}. Include 1–4 tasks. Every task must have a valid specialist role and a non-empty prompt under 3000 characters. Keep the JSON compact enough to fit the response limit. Never assign coordinator to a child. Never request deployment, production changes, paid services, credentials, or client-private data.`
      : ROLE_GUIDANCE[task.role] + ` Return exactly one JSON object with keys: summary, severity (critical|high|medium|low|info), confidence (0..1), evidence (non-empty array of {source,observation}), affectedPath, impact, recommendedChange, testsToRun (array), risk (low|medium|high). Every finding must cite concrete evidence from the supplied observations or explicitly say no finding can be verified. Never invent URLs, files, test results, metrics, or inspections. If evidence is insufficient, set summary to that limitation and evidence to an empty array.`) +
      " You are one role in the private MAP132 DIGITALS agent team. Use only zero-cost resources. Do not claim actions you did not perform. Do not access or expose client-private information. Never deploy, publish, spend money, enable billing, or change production. Return concise, actionable output and clearly label uncertainty.";
    const messages = [
      { role: "system", content: system },
      { role: "user", content: task.prompt }
    ];
    this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET checkpoint = ?, updated_at = ? WHERE id = ?",
      JSON.stringify({ stage: "primary_model_started", attempt: task.attempts }), Date.now(), task.id
    );
    let output = "";
    const runModel = async () => {
      // Deterministic simulation is confined to the isolated local test runtime.
      if (this.env.AGENT_QUEUE_TEST_MODE === "true") {
        if (task.role === "coordinator" && task.prompt.includes("[TEST:malformed-plan]")) return { response: "This is intentionally not JSON." };
        if (task.role === "coordinator") return { response: JSON.stringify({ tasks: [
          { role: "website_qa", prompt: "Review the requested work and report verified quality findings." },
          { role: "design_research", prompt: "Research one relevant design improvement and report evidence." }
        ] }) };
        const scenario = task.prompt.match(/^\[TEST:([a-z-]+)\]/)?.[1] || "success";
        if (scenario === "quota" && task.attempts === 1) throw new Error("Daily Neurons limit exceeded (local test simulation).");
        if (scenario === "fallback") throw new Error("Simulated primary model unavailable.");
        if (scenario === "retry") throw new Error("Simulated provider connection failure.");
        return { response: "LOCAL TEST MOCK PRIMARY — " + task.role + ": " + task.prompt.slice(0, 240) };
      }
      return this.env.AI.run(MODEL_PRIMARY, {
        messages,
        max_completion_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.2,
        chat_template_kwargs: { enable_thinking: false }
      });
    };
    try {
      const result: any = await runModel();
      output = String(result?.choices?.[0]?.message?.content || result?.response || "").trim();
      if (!output) {
        const choice = result?.choices?.[0];
        const responseShape = {
          resultKeys: result && typeof result === "object" ? Object.keys(result) : [],
          choicesType: Array.isArray(result?.choices) ? "array" : typeof result?.choices,
          firstChoiceKeys: choice && typeof choice === "object" ? Object.keys(choice) : [],
          messageKeys: choice?.message && typeof choice.message === "object" ? Object.keys(choice.message) : [],
          responseType: typeof result?.response,
        };
        throw new Error("Workers AI returned an empty response. Provider shape: " + JSON.stringify(responseShape));
      }
      if (isCoordinator) {
        const candidates = [
          output.trim().replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "").trim()
        ];
        const start = output.indexOf("{");
        const end = output.lastIndexOf("}");
        if (start >= 0 && end > start) candidates.push(output.slice(start, end + 1));
        let plan: any = null;
        let parseError = "";
        for (const candidate of candidates) {
          try { plan = JSON.parse(candidate); break; }
          catch (error) { parseError = error instanceof Error ? error.message : String(error); }
        }
        let children = Array.isArray(plan?.tasks) ? plan.tasks : [];
        const validPlan = Boolean(plan && typeof plan === "object" && children.length >= 1 && children.length <= 4 &&
          !children.some((child: any) => !ROLE_GUIDANCE[child?.role] || child.role === "coordinator" ||
            typeof child.prompt !== "string" || !child.prompt.trim() || child.prompt.trim().length > MAX_PROMPT_CHARS));
        if (!validPlan) {
          children = fallbackCoordinatorPlan(task.prompt);
          this.ctx.storage.sql.exec(
            "UPDATE agent_tasks SET checkpoint = ?, updated_at = ? WHERE id = ?",
            JSON.stringify({ stage: "deterministic_plan_recovery", reason: parseError.slice(0, 180) || "Invalid model task plan", childCount: children.length }),
            Date.now(), task.id
          );
        }
        const createdAt = Date.now();
        this.ctx.storage.transactionSync(() => {
          for (const child of children) this.ctx.storage.sql.exec(
            "INSERT INTO agent_tasks (id, parent_id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'queued', 0, ?, ?, ?)",
            crypto.randomUUID(), task.id, child.role, child.prompt.trim(), createdAt, createdAt, createdAt
          );
          this.ctx.storage.sql.exec("UPDATE agent_tasks SET status = 'delegated', output = ?, checkpoint = ?, lease_until = 0, updated_at = ? WHERE id = ?",
            "Assigned " + children.length + " specialist agent task(s).", JSON.stringify({ stage: "delegated", childCount: children.length }), createdAt, task.id);
        });
        await this.scheduleNext();
        return;
      }
    } catch (inferenceError) {
      const detail = String(inferenceError instanceof Error ? inferenceError.message : inferenceError);
      if (/daily.*limit|quota.*exceed|neurons.*exceed|free.*limit|billing|upgrade|out of capacity|capacity|too many requests|429|5035/i.test(detail)) {
        await this.waitForQuota(task, detail);
        return;
      }
      // One provider attempt per task: no fallback inference and no automatic retry.
      // This prevents hidden duplicate model calls from consuming the daily free allowance.
      await this.retryOrFail(task, detail);
      return;
    }

    const report = specialistReport(task.role, output);
    this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = 'completed', output = ?, checkpoint = ?, lease_until = 0, error = '', updated_at = ? WHERE id = ?",
      JSON.stringify(report).slice(0, 12000), JSON.stringify({ stage: "completed", model: MODEL_PRIMARY, reportState: report.state }), Date.now(), task.id
    );
    if (task.parentId) await this.updateParent(task.parentId);
    await this.scheduleNext();
  }

  private async updateParent(parentId: string) {
    const children = this.ctx.storage.sql.exec("SELECT role, status, output, error FROM agent_tasks WHERE parent_id = ? ORDER BY created_at ASC", parentId).toArray();
    if (!children.length || children.some((child: any) => !["completed", "failed"].includes(String(child.status)))) return;
    const reports = children.map((child: any) => {
      let report: any = null;
      if (child.status === "completed") { try { report = JSON.parse(String(child.output || "")); } catch {} }
      return report && report.schemaVersion === 1
        ? report
        : { schemaVersion: 1, role: String(child.role), state: "needs_verification", summary: String(child.error || child.output || "Specialist did not produce a structured report.").slice(0, 1800), severity: "unknown", confidence: null, evidence: [], affectedPath: "Not established", impact: "Cannot be assessed.", recommendedChange: "No change proposed until verified.", testsToRun: [], risk: "unknown", autoFixEligible: false, reason: "Task failed or report could not be parsed." };
    });
    const failed = children.some((child: any) => child.status === "failed");
    const needsVerification = reports.some((report: any) => report.state !== "evidence_backed");
    const aggregate = {
      schemaVersion: 1, kind: "coordinator_summary", state: failed ? "partial" : needsVerification ? "needs_verification" : "evidence_backed",
      generatedAt: new Date().toISOString(), specialistCount: reports.length,
      verifiedReportCount: reports.filter((report: any) => report.state === "evidence_backed").length,
      findings: reports, productionChangesApplied: false,
      nextStep: "Review evidence and recommendations; no code changes or deployments were made automatically."
    };
    this.ctx.storage.sql.exec("UPDATE agent_tasks SET status = ?, output = ?, checkpoint = ?, updated_at = ? WHERE id = ? AND status = 'delegated'",
      failed ? "failed" : "completed", JSON.stringify(aggregate).slice(0, 50000), JSON.stringify({ stage: failed ? "agents_finished_with_errors" : "all_agents_completed", childCount: children.length, verifiedReportCount: aggregate.verifiedReportCount }), Date.now(), parentId);
  }

  private async waitForQuota(task: QueueTask, detail: string) {
    const next = nextUtcReset();
    this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = 'waiting_for_free_quota', lease_until = 0, next_run_at = ?, error = ?, checkpoint = ?, updated_at = ? WHERE id = ?",
      next, detail.slice(0, 1000), JSON.stringify({ stage: "waiting_for_free_quota" }), Date.now(), task.id
    );
    await this.ctx.storage.setAlarm(next);
    if (task.parentId) await this.updateParent(task.parentId);
  }

  private async retryOrFail(task: QueueTask, detail: string) {
    const now = Date.now();
    const failed = task.attempts >= MAX_ATTEMPTS;
    const delay = Math.min(60 * 60 * 1000, 30000 * (2 ** Math.max(0, task.attempts - 1)));
    this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = ?, next_run_at = ?, lease_until = 0, error = ?, checkpoint = ?, updated_at = ? WHERE id = ?",
      failed ? "failed" : "retry_wait", failed ? now : now + delay, detail.slice(0, 1000),
      JSON.stringify({ stage: failed ? "failed" : "retry_wait", attempt: task.attempts }), now, task.id
    );
    if (task.parentId && failed) await this.updateParent(task.parentId);
    await this.scheduleNext();
  }

  private async scheduleNext() {
    const row = this.ctx.storage.sql.exec(
      "SELECT MIN(next_run_at) AS next_run_at FROM agent_tasks WHERE status IN ('queued','retry_wait','waiting_for_free_quota')"
    ).toArray()[0];
    if (row?.next_run_at) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, Number(row.next_run_at)));
  }
}
