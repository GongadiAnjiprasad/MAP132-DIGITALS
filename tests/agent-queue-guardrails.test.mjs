import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../worker/agentQueue.ts", import.meta.url), "utf8");
const worker = readFileSync(new URL("../worker/index.ts", import.meta.url), "utf8");

test("agent queue is based on SQLite Durable Objects, not eventually-consistent KV", () => {
  assert.match(source, /extends DurableObject/);
  assert.match(source, /this\.ctx\.storage\.sql\.exec/);
  assert.match(source, /transactionSync/);
  assert.doesNotMatch(source, /MAP132_KV/);
});

test("agent execution is limited to verified Workers AI free-compatible models", () => {
  assert.match(source, /@cf\/zai-org\/glm-4\.7-flash/);
  assert.match(source, /DAILY_AGENT_NEURONS = 2000/);
  assert.match(source, /RESERVED_NEURONS_PER_TASK = 200/);
  assert.match(source, /MAX_OUTPUT_TOKENS = 512/);
  assert.match(source, /chat_template_kwargs: \{ enable_thinking: false \}/);
  assert.match(source, /₹0 only/);
  assert.doesNotMatch(source, /OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY/);
});

test("quota-exhausted tasks are paused until UTC reset and then re-queued", () => {
  assert.match(source, /waiting_for_free_quota/);
  assert.match(source, /nextUtcReset/);
  assert.match(source, /next_run_at <= \?/);
  assert.match(source, /setAlarm\(next\)/);
});

test("task execution makes one provider attempt, with lease recovery and checkpoints", () => {
  assert.match(source, /MAX_ATTEMPTS = 1/);
  assert.match(source, /lease_until/);
  assert.match(source, /primary_model_started/);
  assert.match(source, /One provider attempt per task/);
  assert.match(source, /Execution lease expired after the single allowed attempt; automatic retry blocked/);
  assert.match(source, /status = 'failed'.*attempts >= \?/);
  assert.match(source, /status = 'queued'.*attempts < \?/);
  assert.match(source, /if \(!task\) \{\s*await this\.scheduleNext\(\)/);
});

test("all queue API routes are protected by the MAP132 admin session", () => {
  assert.match(worker, /path\.startsWith\('\/api\/agent-queue\/'\)/);
  assert.match(worker, /if\(!await validSession\(req,env\)\)return json\(\{error:'MAP132 Admin login required\.'\},401\)/);
});

test("production Workers AI agents are enabled after explicit approval", () => {
  const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(source, /AGENT_AI_ENABLED === "true"/);
  assert.match(source, /DAILY_AGENT_NEURONS = 2000/);
  assert.match(wrangler, /AGENT_AI_ENABLED = "true"/);
  assert.doesNotMatch(wrangler, /AGENT_AI_ENABLED = "false"/);
});

test("production agent execution is enabled while preserving the existing queue binding", () => {
  const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(wrangler, /AGENT_AI_ENABLED = "true"/);
  assert.match(wrangler, /name = "AGENT_QUEUE"/);
  assert.match(wrangler, /class_name = "AgentQueue"/);
});

test("CI never calls live Workers AI or claims a quota reservation", () => {
  const workflow = readFileSync(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
  assert.doesNotMatch(workflow, /wrangler\.agent-test\.toml|verify-agent-runtime|check-workers-ai-quota/);
  assert.doesNotMatch(workflow, /Verify one real Workers AI inference|Verify one bounded task on the isolated preview agent queue/);
  assert.match(workflow, /Deploy isolated preview Worker/);
});

test("scheduled website monitoring feeds the existing private coordinator with deduplicated evidence", () => {
  assert.ok(worker.includes("runAutonomousWebsiteMonitor"));
  assert.ok(worker.includes("agent-monitor/last-check"));
  assert.ok(worker.includes("controller.cron==='*/30 * * * *'"));
  assert.ok(source.includes("scheduledMonitor"));
  assert.ok(source.includes("agent_monitor_state"));
  assert.ok(source.includes("6 * 60 * 60 * 1000"));
});

test("specialists must produce evidence-backed reports and cannot auto-apply changes", () => {
  assert.match(source, /type SpecialistReport/);
  assert.match(source, /state: "evidence_backed" \| "needs_verification"/);
  assert.match(source, /validEvidence/);
  assert.match(source, /autoFixEligible: false/);
  assert.match(source, /No change proposed until verifiable evidence is supplied/);
  assert.match(source, /kind: "coordinator_summary"/);
  assert.match(source, /productionChangesApplied: false/);
});
