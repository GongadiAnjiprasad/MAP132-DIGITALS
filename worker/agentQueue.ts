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
  coordinator: "Coordinate MAP132 DIGITALS work. Break requests into safe, verifiable steps. Delegate only to the six specialist roles. Never deploy or modify production.",
  website_qa: "Review MAP132 DIGITALS website quality. For every finding report the exact route or component, reproducible steps, expected versus observed behaviour, severity, and whether it was actually tested. Separate confirmed defects from unverified observations; never modify production.",
  design_research: "Research design patterns and translate evidence into practical, brand-consistent recommendations. Include source URLs or identify the evidence as unverified; explain the user problem, trade-offs, and a testable recommendation. Never invent research or claim a visual review you did not perform.",
  seo_discovery: "Analyze SEO and discovery opportunities. Separate verified page/source observations, measured metrics, and hypotheses. For each recommendation state the affected page or query, supporting evidence, expected impact as an estimate (not a guarantee), and a validation method.",
  creative_lab: "Help with video editing workflows, storyboards, scripts, and creative experiments. Provide a usable sequence or workflow with timing, edit decisions, sound/design notes, and required assets. Label creative proposals as proposals, not completed edits.",
  asset_licence: "Find and assess creative assets. For each asset identify the original source URL and exact licence evidence, attribution requirements, and commercial-use restrictions. Never infer permission from a download page or asset availability; if licence terms cannot be verified, explicitly say 'I cannot confirm this' and mark it unsuitable for commercial use until verified.",
  quota_guard: "Monitor free usage and protect the strict zero-budget policy. Distinguish verified account/provider quota from application-side estimates. Do not infer remaining quota from model availability or test mocks. Stop work if free quota, billing state, or terms cannot be verified; never use paid services or fallbacks."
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
    // Test-only fault injection; unreachable unless the isolated local test flag is enabled.
    if (request.method === "POST" && path === "/__test/seed-old-history") {
      if (this.env.AGENT_QUEUE_TEST_MODE !== "true") return json({ error: "Not found" }, 404);
      const now = Date.now();
      const old = now - 31 * 24 * 60 * 60 * 1000;
      const parentId = crypto.randomUUID();
      const childId = crypto.randomUUID();
      this.ctx.storage.transactionSync(() => {
        this.ctx.storage.sql.exec(
          "INSERT INTO agent_tasks (id, parent_id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, '', 'coordinator', 'old test parent', 'completed', 1, ?, ?, ?)",
          parentId, old, old, old
        );
        this.ctx.storage.sql.exec(
          "INSERT INTO agent_tasks (id, parent_id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, ?, 'website_qa', 'old test child', 'completed', 1, ?, ?, ?)",
          childId, parentId, old, old, old
        );
        this.ctx.storage.sql.exec(
          "INSERT INTO agent_daily_budget (day, reserved_neurons) VALUES (?, 200)",
          new Date(old).toISOString().slice(0, 10)
        );
      });
      return json({ parentId, childId });
    }
    if (request.method === "POST" && path === "/__test/expire-lease") {
      if (this.env.AGENT_QUEUE_TEST_MODE !== "true") return json({ error: "Not found" }, 404);
      let body: any;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
      const id = typeof body?.id === "string" ? body.id : "";
      const result = this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'running', attempts = ?, lease_until = ?, updated_at = ? WHERE id = ? AND status IN ('queued','running')",
        MAX_ATTEMPTS, Date.now() - 1, Date.now(), id
      );
      return Number((result as any).rowsWritten || 0) > 0
        ? json({ expired: true })
        : json({ error: "Task not found or not eligible for test lease expiry." }, 404);
    }
    const match = path.match(/^\/tasks\/([a-f0-9-]+)\/(retry|checkpoint|cancel)$/);
    if (request.method === "POST" && match) {
      if (match[2] === "retry") return this.retry(match[1]);
      if (match[2] === "cancel") return this.cancel(match[1]);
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
    const lastTaskRow = this.ctx.storage.sql.exec(
      "SELECT id, role, status, error, updated_at FROM agent_tasks ORDER BY updated_at DESC LIMIT 1"
    ).toArray()[0] as any;
    const lastTask = lastTaskRow ? {
      id: String(lastTaskRow.id),
      role: String(lastTaskRow.role),
      status: String(lastTaskRow.status),
      error: String(lastTaskRow.error || ""),
      updatedAt: Number(lastTaskRow.updated_at || 0)
    } : null;
    return json({
      available: this.env.AGENT_QUEUE_TEST_MODE === "true" || (Boolean(this.env.AI) && this.env.AGENT_AI_ENABLED === "true"),
      provider: "Cloudflare Workers AI",
      primaryModel: MODEL_PRIMARY,
      dailyAgentNeuronCap: DAILY_AGENT_NEURONS,
      reservedNeuronsToday: Number(budget?.reserved_neurons || 0),
      budgetBasis: "Application-side reservation estimate; not an account-wide Cloudflare AI usage meter.",
      counts,
      lastTask,
      autonomousOperation: {
        enabled: false,
        mode: "manual_enqueue_alarm_processing",
        reason: "Agent work is processed only after an authenticated admin enqueue or explicit retry. Existing site cron jobs do not discover or schedule agent tasks."
      },
      policy: "₹0 only; no paid providers, paid fallback, or automatic upgrades"
    });
  }

  private async enqueue(request: Request) {
    let body: any;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const role = typeof body?.role === "string" ? body.role : "";
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!ROLE_GUIDANCE[role]) return json({ error: "Unknown agent role." }, 400);
    if (typeof body?.prompt !== "string" || !prompt || prompt.length > MAX_PROMPT_CHARS) {
      return json({ error: "Task prompt must be a string containing 1–3,000 characters." }, 400);
    }
    if (this.env.AGENT_QUEUE_TEST_MODE !== "true" && (!this.env.AI || this.env.AGENT_AI_ENABLED !== "true")) return json({ error: "AI execution is disabled until the zero-cost account and quota settings are verified. Task was not queued." }, 503);
    const now = Date.now();
    this.pruneHistory(now);
    const id = crypto.randomUUID();
    this.ctx.storage.sql.exec(
      "INSERT INTO agent_tasks (id, parent_id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, '', ?, ?, 'queued', 0, ?, ?, ?)",
      id, role, prompt, now, now, now
    );
    await this.ctx.storage.setAlarm(now + 1000);
    return json({ accepted: true, id, status: "queued" }, 202);
  }

  private pruneHistory(now = Date.now()) {
    const taskCutoff = now - 30 * 24 * 60 * 60 * 1000;
    const budgetCutoff = new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    this.ctx.storage.transactionSync(() => {
      this.ctx.storage.sql.exec(
        "DELETE FROM agent_tasks WHERE created_at < ? AND status IN ('completed','failed','cancelled') AND (parent_id = '' OR parent_id IN (SELECT id FROM agent_tasks WHERE parent_id = '' AND created_at < ? AND status IN ('completed','failed','cancelled')))",
        taskCutoff, taskCutoff
      );
      this.ctx.storage.sql.exec("DELETE FROM agent_daily_budget WHERE day < ?", budgetCutoff);
    });
  }

  private async checkpoint(id: string, request: Request) {
    let body: any;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const checkpoint = JSON.stringify(body?.checkpoint ?? {});
    if (checkpoint.length > 12000) return json({ error: "Checkpoint is too large." }, 413);
    const result = this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET checkpoint = ?, updated_at = ? WHERE id = ?",
      checkpoint, Date.now(), id
    );
    if (Number((result as any).rowsWritten || 0) === 0) return json({ error: "Task not found." }, 404);
    return json({ saved: true });
  }

  private async cancel(id: string) {
    const result = this.ctx.storage.transactionSync(() => {
      const task = this.ctx.storage.sql.exec("SELECT id, parent_id, status FROM agent_tasks WHERE id = ?", id).toArray()[0] as any;
      if (!task) return { kind: "missing" as const };
      const status = String(task.status);
      if (status === "running") return { kind: "running" as const };
      if (["completed", "failed", "cancelled"].includes(status)) return { kind: "terminal" as const, status };

      if (status === "delegated") {
        const children = this.ctx.storage.sql.exec(
          "SELECT status FROM agent_tasks WHERE parent_id = ?", id
        ).toArray();
        if (children.some((child: any) => String(child.status) === "running")) return { kind: "running" as const };
        const now = Date.now();
        this.ctx.storage.sql.exec(
          "UPDATE agent_tasks SET status = 'cancelled', lease_until = 0, error = 'Cancelled by admin before execution.', checkpoint = ?, updated_at = ? WHERE parent_id = ? AND status IN ('queued','retry_wait','waiting_for_free_quota')",
          JSON.stringify({ stage: "cancelled_before_execution" }), now, id
        );
        this.ctx.storage.sql.exec(
          "UPDATE agent_tasks SET status = 'cancelled', lease_until = 0, error = '', output = 'Cancelled by admin before remaining specialist work started.', checkpoint = ?, updated_at = ? WHERE id = ? AND status = 'delegated'",
          JSON.stringify({ stage: "cancelled", childCount: children.length }), now, id
        );
        return { kind: "cancelled" as const, status: "cancelled", parentId: "" };
      }

      if (!["queued", "retry_wait", "waiting_for_free_quota"].includes(status)) {
        return { kind: "not_cancellable" as const, status };
      }
      const now = Date.now();
      this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'cancelled', lease_until = 0, error = 'Cancelled by admin before inference started.', checkpoint = ?, updated_at = ? WHERE id = ? AND status IN ('queued','retry_wait','waiting_for_free_quota')",
        JSON.stringify({ stage: "cancelled_before_execution" }), now, id
      );
      return { kind: "cancelled" as const, status: "cancelled", parentId: String(task.parent_id || "") };
    });

    if (result.kind === "missing") return json({ error: "Task not found." }, 404);
    if (result.kind === "running") return json({ error: "Task or delegated child is already running; inference cannot be cancelled safely." }, 409);
    if (result.kind === "not_cancellable") return json({ error: "Task cannot be cancelled from status: " + result.status }, 409);
    if (result.kind === "terminal") return json({ cancelled: false, changed: false, status: result.status });
    if (result.parentId) await this.updateParent(result.parentId);
    await this.scheduleNext();
    return json({ cancelled: true, changed: true, status: "cancelled" });
  }

  private async retry(id: string) {
    const result = this.ctx.storage.transactionSync(() => {
      const task = this.ctx.storage.sql.exec(
        "SELECT status FROM agent_tasks WHERE id = ?", id
      ).toArray()[0] as any;
      if (!task) return { kind: "missing" as const };
      const status = String(task.status);
      if (status !== "failed") return { kind: "not_failed" as const, status };
      const children = this.ctx.storage.sql.exec(
        "SELECT 1 AS present FROM agent_tasks WHERE parent_id = ? LIMIT 1", id
      ).toArray();
      if (children.length) return { kind: "has_children" as const };
      const now = Date.now();
      const update = this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'queued', attempts = 0, next_run_at = ?, lease_until = 0, error = '', updated_at = ? WHERE id = ? AND status = 'failed'",
        now, now, id
      );
      return { kind: "retried" as const, changed: Number((update as any).rowsWritten || 0) > 0 };
    });
    if (result.kind === "missing") return json({ error: "Task not found." }, 404);
    if (result.kind === "has_children") return json({ error: "Coordinator tasks with delegated children cannot be retried; create a new parent request." }, 409);
    if (result.kind === "not_failed") return json({ error: "Only failed tasks can be retried. Current status: " + result.status }, 409);
    if (result.changed) await this.ctx.storage.setAlarm(Date.now() + 1000);
    return json({ retried: true, changed: result.changed, status: result.changed ? "queued" : "failed" });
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
      const leaseUntil = now + 180000;
      const attempt = Number(row.attempts || 0) + 1;
      const claimed = this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'running', attempts = ?, lease_until = ?, updated_at = ? WHERE id = ? AND status IN ('queued','retry_wait') AND attempts = ?",
        attempt, leaseUntil, now, row.id, Number(row.attempts || 0)
      );
      if (Number((claimed as any).rowsWritten || 0) === 0) return { task: null, expiredParents: expired };
      return {
        task: parseTask({ ...row, status: "running", attempts: attempt, lease_until: leaseUntil }),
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
        "UPDATE agent_tasks SET status = 'waiting_for_free_quota', attempts = CASE WHEN attempts > 0 THEN attempts - 1 ELSE 0 END, lease_until = 0, next_run_at = ?, error = 'Daily agent allowance reached; waiting for UTC reset.', updated_at = ? WHERE id = ? AND status = 'running' AND attempts = ? AND lease_until = ?",
        nextUtcReset(now), now, task.id, task.attempts, task.leaseUntil
      );
      await this.scheduleNext();
      return;
    }

    const isCoordinator = task.role === "coordinator" && !task.parentId;
    const system = (isCoordinator
      ? "You are the MAP132 DIGITALS Chief AI Coordinator. Break the request into 1–4 independent bounded tasks. Assign each to one specialist role: website_qa, design_research, seo_discovery, creative_lab, asset_licence, quota_guard. Return only JSON with a top-level tasks array; each item must contain role and prompt fields. Never assign coordinator to a child. Never request deployment, production changes, paid services, credentials, or client-private data."
      : ROLE_GUIDANCE[task.role]) +
      " You are one role in the private MAP132 DIGITALS agent team. Use only zero-cost resources. Do not claim actions you did not perform. Do not access or expose client-private information. Never deploy, publish, spend money, enable billing, or change production. Return concise, actionable output. State what was actually checked, attach evidence or source URLs where available, separate facts from estimates and hypotheses, and explicitly state when something cannot be verified. Never fabricate test results, citations, licence permissions, quota figures, or completed actions.";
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
        const scenario = task.prompt.match(/^\[TEST:([a-z-]+)\]/)?.[1] || "success";
        if (task.role === "coordinator") {
          if (scenario === "bad-json") return { response: "{not valid json" };
          if (scenario === "bad-role") return { response: JSON.stringify({ tasks: [{ role: "coordinator", prompt: "Nested coordinator is forbidden." }] }) };
          if (scenario === "partial-failure") return { response: JSON.stringify({ tasks: [
            { role: "website_qa", prompt: "[TEST:quota] Simulate child provider quota rejection." },
            { role: "design_research", prompt: "Complete this sibling task normally." }
          ] }) };
          return { response: JSON.stringify({ tasks: [
            { role: "website_qa", prompt: "Review the requested work and report verified quality findings." },
            { role: "design_research", prompt: "Research one relevant design improvement and report evidence." }
          ] }) };
        }
        if (scenario === "quota" && task.attempts === 1) throw new Error("Daily Neurons limit exceeded (local test simulation).");
        if (scenario === "fallback") throw new Error("Simulated primary model unavailable.");
        if (scenario === "retry") throw new Error("Simulated provider connection failure.");
        if (scenario === "late-response") {
          this.ctx.storage.sql.exec(
            "UPDATE agent_tasks SET status = 'failed', lease_until = 0, error = 'Lease expired while inference was pending (test injection).', updated_at = ? WHERE id = ? AND status = 'running' AND attempts = ?",
            Date.now(), task.id, task.attempts
          );
          return { response: "Late test inference response must not overwrite the expired task." };
        }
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
        const start = output.indexOf("{");
        const end = output.lastIndexOf("}");
        let plan: any;
        try { plan = JSON.parse(output.slice(start, end + 1)); } catch { throw new Error("Coordinator did not return a valid JSON task plan."); }
        const children = Array.isArray(plan?.tasks) ? plan.tasks : [];
        if (children.length < 1 || children.length > 4 || children.some((child: any) => !ROLE_GUIDANCE[child?.role] || child.role === "coordinator" || typeof child.prompt !== "string" || !child.prompt.trim() || child.prompt.trim().length > MAX_PROMPT_CHARS)) throw new Error("Coordinator task plan must contain 1–4 valid specialist tasks.");
        const createdAt = Date.now();
        const delegated = this.ctx.storage.transactionSync(() => {
          const parentUpdate = this.ctx.storage.sql.exec(
            "UPDATE agent_tasks SET status = 'delegated', output = ?, checkpoint = ?, lease_until = 0, updated_at = ? WHERE id = ? AND status = 'running' AND attempts = ? AND lease_until = ?",
            "Assigned " + children.length + " specialist agent task(s).",
            JSON.stringify({ stage: "delegated", childCount: children.length }),
            createdAt, task.id, task.attempts, task.leaseUntil
          );
          if (Number((parentUpdate as any).rowsWritten || 0) === 0) return false;
          for (const child of children) this.ctx.storage.sql.exec(
            "INSERT INTO agent_tasks (id, parent_id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'queued', 0, ?, ?, ?)",
            crypto.randomUUID(), task.id, child.role, child.prompt.trim(), createdAt, createdAt, createdAt
          );
          return true;
        });
        if (delegated) await this.scheduleNext();
        return;
      }
    } catch (inferenceError) {
      const detail = String(inferenceError instanceof Error ? inferenceError.message : inferenceError);
      if (/daily.*limit|quota.*exceed|neurons.*exceed|free.*limit|billing|upgrade|out of capacity|capacity|too many requests|429|5035/i.test(detail)) {
        await this.blockProviderQuota(task, detail);
        return;
      }
      // One provider attempt per task: no fallback inference and no automatic retry.
      // This prevents hidden duplicate model calls from consuming the daily free allowance.
      await this.retryOrFail(task, detail);
      return;
    }

    const completed = this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = 'completed', output = ?, checkpoint = ?, lease_until = 0, error = '', updated_at = ? WHERE id = ? AND status = 'running' AND attempts = ? AND lease_until = ?",
      output.slice(0, 50000), JSON.stringify({ stage: "completed", model: MODEL_PRIMARY }), Date.now(),
      task.id, task.attempts, task.leaseUntil
    );
    if (Number((completed as any).rowsWritten || 0) === 0) {
      await this.scheduleNext();
      return;
    }
    if (task.parentId) await this.updateParent(task.parentId);
    await this.scheduleNext();
  }

  private async updateParent(parentId: string) {
    const children = this.ctx.storage.sql.exec("SELECT role, status, output, error FROM agent_tasks WHERE parent_id = ? ORDER BY created_at ASC", parentId).toArray();
    if (!children.length || children.some((child: any) => !["completed", "failed", "cancelled"].includes(String(child.status)))) return;
    const cancelled = children.some((child: any) => child.status === "cancelled");
    const failed = children.some((child: any) => child.status === "failed");
    const summary = children.map((child: any) => String(child.role) + ": " +
      (child.status === "completed" ? String(child.output) : child.status === "cancelled" ? "Cancelled before execution." : String(child.error))).join("\n\n").slice(0, 50000);
    const finalStatus = cancelled ? "cancelled" : failed ? "failed" : "completed";
    this.ctx.storage.sql.exec("UPDATE agent_tasks SET status = ?, output = ?, checkpoint = ?, updated_at = ? WHERE id = ? AND status = 'delegated'",
      finalStatus, summary, JSON.stringify({ stage: finalStatus === "completed" ? "all_agents_completed" : "agents_finished_with_" + finalStatus, childCount: children.length }), Date.now(), parentId);
  }

  private async blockProviderQuota(task: QueueTask, detail: string) {
    // A provider quota rejection is not automatically retried after reset:
    // the account-level allowance is not observable here, and repeated calls
    // could create unbounded or duplicate usage. An admin must verify quota
    // before explicitly using the existing manual retry action.
    const now = Date.now();
    const blocked = this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = 'failed', lease_until = 0, error = ?, checkpoint = ?, updated_at = ? WHERE id = ? AND status = 'running' AND attempts = ? AND lease_until = ?",
      ("Provider quota rejected the inference. Automatic retry is disabled; verify free account quota before a manual retry. " + detail).slice(0, 1000),
      JSON.stringify({ stage: "provider_quota_blocked", automaticRetry: false }),
      now, task.id, task.attempts, task.leaseUntil
    );
    if (Number((blocked as any).rowsWritten || 0) === 0) return;
    if (task.parentId) await this.updateParent(task.parentId);
    await this.scheduleNext();
  }

  private async retryOrFail(task: QueueTask, detail: string) {
    const now = Date.now();
    const failed = task.attempts >= MAX_ATTEMPTS;
    const delay = Math.min(60 * 60 * 1000, 30000 * (2 ** Math.max(0, task.attempts - 1)));
    const finalized = this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = ?, next_run_at = ?, lease_until = 0, error = ?, checkpoint = ?, updated_at = ? WHERE id = ? AND status = 'running' AND attempts = ? AND lease_until = ?",
      failed ? "failed" : "retry_wait", failed ? now : now + delay, detail.slice(0, 1000),
      JSON.stringify({ stage: failed ? "failed" : "retry_wait", attempt: task.attempts }),
      now, task.id, task.attempts, task.leaseUntil
    );
    if (Number((finalized as any).rowsWritten || 0) === 0) return;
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

