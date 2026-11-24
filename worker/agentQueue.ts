import { DurableObject } from "cloudflare:workers";

type QueueTask = {
  id: string;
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
const MODEL_FALLBACK = "@cf/google/gemma-4-26b-a4b-it";
const MAX_PROMPT_CHARS = 6000;
const MAX_OUTPUT_TOKENS = 320;
const DAILY_AGENT_NEURONS = 2000;
const RESERVED_NEURONS_PER_TASK = 200;
const MAX_ATTEMPTS = 5;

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
  date.setUTCHours(24, 5, 0, 0);
  return date.getTime();
}
function parseTask(row: any): QueueTask {
  return {
    id: String(row.id), role: String(row.role), prompt: String(row.prompt),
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
      fallbackModel: MODEL_FALLBACK,
      dailyAgentNeuronCap: DAILY_AGENT_NEURONS,
      reservedNeuronsToday: Number(budget?.reserved_neurons || 0),
      counts,
      policy: "₹0 only; no paid providers, paid fallback, or automatic upgrades"
    });
  }

  private async enqueue(request: Request) {
    let body: any;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const role = String(body?.role || "");
    const prompt = String(body?.prompt || "").trim();
    if (!ROLE_GUIDANCE[role]) return json({ error: "Unknown agent role." }, 400);
    if (!prompt || prompt.length > MAX_PROMPT_CHARS) return json({ error: "Task prompt must be 1–6,000 characters." }, 400);
    if (this.env.AGENT_QUEUE_TEST_MODE !== "true" && (!this.env.AI || this.env.AGENT_AI_ENABLED !== "true")) return json({ error: "AI execution is disabled until the zero-cost account and quota settings are verified. Task was not queued." }, 503);
    const now = Date.now();
    const id = crypto.randomUUID();
    this.ctx.storage.sql.exec(
      "INSERT INTO agent_tasks (id, role, prompt, status, attempts, next_run_at, created_at, updated_at) VALUES (?, ?, ?, 'queued', 0, ?, ?, ?)",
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
      "UPDATE agent_tasks SET status = 'queued', attempts = 0, next_run_at = ?, lease_until = 0, error = '', updated_at = ? WHERE id = ? AND status IN ('failed','waiting_for_free_quota')",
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
    const task = this.ctx.storage.transactionSync(() => {
      this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'queued', lease_until = 0, next_run_at = ?, updated_at = ? WHERE status = 'running' AND lease_until < ?",
        now, now, now
      );
      const row = this.ctx.storage.sql.exec(
        "SELECT * FROM agent_tasks WHERE status IN ('queued','retry_wait') AND next_run_at <= ? ORDER BY created_at ASC LIMIT 1",
        now
      ).toArray()[0];
      if (!row) return null;
      this.ctx.storage.sql.exec(
        "UPDATE agent_tasks SET status = 'running', attempts = attempts + 1, lease_until = ?, updated_at = ? WHERE id = ?",
        now + 180000, now, row.id
      );
      return parseTask({ ...row, status: "running", attempts: Number(row.attempts || 0) + 1 });
    });
    if (!task) return;
    // If the Worker is interrupted during inference, the lease alarm wakes the queue
    // and safely re-queues this task after the three-minute lease expires.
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

    const system = ROLE_GUIDANCE[task.role] +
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
    let usedModel = MODEL_PRIMARY;
    const runModel = async (model: string) => {
      // Deterministic failure/success simulation is available only in the local test config.
      // It never calls a provider and cannot be enabled by a production request.
      if (this.env.AGENT_QUEUE_TEST_MODE === "true") {
        const scenario = task.prompt.match(/^\[TEST:([a-z-]+)\]/)?.[1] || "success";
        if (scenario === "quota" && model === MODEL_PRIMARY) {
          throw new Error("Daily Neurons limit exceeded (local test simulation).");
        }
        if (scenario === "fallback" && model === MODEL_PRIMARY) {
          throw new Error("Simulated primary model unavailable.");
        }
        if (scenario === "retry") {
          throw new Error("Simulated provider connection failure.");
        }
        const label = scenario === "fallback" && model === MODEL_FALLBACK ? "FALLBACK" : "PRIMARY";
        return { response: "LOCAL TEST MOCK " + label + " — " + task.role + ": " + task.prompt.slice(0, 240) };
      }
      return this.env.AI.run(model, {
        messages, max_completion_tokens: MAX_OUTPUT_TOKENS, temperature: 0.2
      });
    };
    try {
      const result: any = await runModel(MODEL_PRIMARY);
      output = String(result?.choices?.[0]?.message?.content || result?.response || "").trim();
      if (!output) throw new Error("Workers AI returned an empty response.");
    } catch (primaryError) {
      const message = String(primaryError instanceof Error ? primaryError.message : primaryError);
      if (/daily.*limit|quota.*exceed|neurons.*exceed|free.*limit|billing|upgrade|out of capacity|capacity|too many requests|429|5035/i.test(message)) {
        await this.waitForQuota(task, message);
        return;
      }
      try {
        this.ctx.storage.sql.exec(
          "UPDATE agent_tasks SET checkpoint = ?, updated_at = ? WHERE id = ?",
          JSON.stringify({ stage: "free_model_fallback_started", primaryError: message.slice(0, 300) }), Date.now(), task.id
        );
        usedModel = MODEL_FALLBACK;
        const result: any = await runModel(MODEL_FALLBACK);
        output = String(result?.choices?.[0]?.message?.content || result?.response || "").trim();
        if (!output) throw new Error("Free fallback model returned an empty response.");
      } catch (fallbackError) {
        const detail = String(fallbackError instanceof Error ? fallbackError.message : fallbackError);
        if (/daily.*limit|quota.*exceed|neurons.*exceed|free.*limit|billing|upgrade|out of capacity|capacity|too many requests|429|5035/i.test(detail)) {
          await this.waitForQuota(task, detail);
          return;
        }
        await this.retryOrFail(task, detail);
        return;
      }
    }

    this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = 'completed', output = ?, checkpoint = ?, lease_until = 0, error = '', updated_at = ? WHERE id = ?",
      output.slice(0, 50000), JSON.stringify({ stage: "completed", model: usedModel }), Date.now(), task.id
    );
    await this.scheduleNext();
  }

  private async waitForQuota(task: QueueTask, detail: string) {
    const next = nextUtcReset();
    this.ctx.storage.sql.exec(
      "UPDATE agent_tasks SET status = 'waiting_for_free_quota', lease_until = 0, next_run_at = ?, error = ?, checkpoint = ?, updated_at = ? WHERE id = ?",
      next, detail.slice(0, 1000), JSON.stringify({ stage: "waiting_for_free_quota" }), Date.now(), task.id
    );
    await this.ctx.storage.setAlarm(next);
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
    await this.scheduleNext();
  }

  private async scheduleNext() {
    const row = this.ctx.storage.sql.exec(
      "SELECT MIN(next_run_at) AS next_run_at FROM agent_tasks WHERE status IN ('queued','retry_wait','waiting_for_free_quota')"
    ).toArray()[0];
    if (row?.next_run_at) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, Number(row.next_run_at)));
  }
}
