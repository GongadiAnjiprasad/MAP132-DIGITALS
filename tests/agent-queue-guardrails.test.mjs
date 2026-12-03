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
  assert.match(source, /MAX_OUTPUT_TOKENS = 192/);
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

test("real Workers AI inference is enabled with the free-compatible model and bounded daily reservation", () => {
  const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(source, /AGENT_AI_ENABLED === "true"/);
  assert.match(source, /DAILY_AGENT_NEURONS = 2000/);
  assert.match(wrangler, /AGENT_AI_ENABLED = "true"/);
  assert.doesNotMatch(wrangler, /AGENT_AI_ENABLED = "false"/);
});

test("live inference verification is isolated, token-protected, and excludes production resources", () => {
  const testWorker = readFileSync(new URL("../worker/agent-test.ts", import.meta.url), "utf8");
  const testConfig = readFileSync(new URL("../wrangler.agent-test.toml", import.meta.url), "utf8");
  const localConfig = readFileSync(new URL("../wrangler.agent-local.toml", import.meta.url), "utf8");
  const quotaGuard = readFileSync(new URL("../scripts/check-workers-ai-quota.mjs", import.meta.url), "utf8");
  const vitestConfig = readFileSync(new URL("../vitest.agent.config.ts", import.meta.url), "utf8");
  assert.match(testWorker, /Authorization/);
  assert.match(testWorker, /AGENT_TEST_TOKEN/);
  assert.match(testWorker, /productionResourcesBound: false/);
  assert.match(testConfig, /binding = "AI"/);
  assert.match(testConfig, /class_name = "AgentQueue"/);
  assert.doesNotMatch(testConfig, /MAP132_KV|R2|crons|ADMIN_PASSWORD/);
  assert.match(localConfig, /AGENT_QUEUE_TEST_MODE = "true"/);
  assert.doesNotMatch(localConfig, /\[ai\]|binding = "AI"/);
  assert.match(vitestConfig, /wrangler\.agent-local\.toml/);
  assert.match(quotaGuard, /aiInferenceAdaptiveGroups/);
  assert.match(quotaGuard, /remaining < 200/);
});
