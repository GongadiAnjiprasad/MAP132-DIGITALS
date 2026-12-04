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

test("app-side budget exhaustion pauses without consuming an inference attempt", () => {
  assert.match(source, /waiting_for_free_quota/);
  assert.match(source, /nextUtcReset/);
  assert.match(source, /next_run_at <= \?/);
  assert.match(source, /attempts = CASE WHEN attempts > 0 THEN attempts - 1 ELSE 0 END/);
  assert.match(source, /scheduleNext\(\)/);
});

test("provider quota rejection fails closed and is never automatically retried", () => {
  assert.match(source, /blockProviderQuota/);
  assert.match(source, /Provider quota rejected the inference/);
  assert.match(source, /automaticRetry: false/);
  assert.match(source, /status = 'failed'/);
  assert.doesNotMatch(source, /private async waitForQuota/);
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

test("production Workers AI agents remain disabled until explicit approval", () => {
  const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(source, /AGENT_AI_ENABLED === "true"/);
  assert.match(source, /DAILY_AGENT_NEURONS = 2000/);
  assert.match(wrangler, /AGENT_AI_ENABLED = "false"/);
  assert.doesNotMatch(wrangler, /AGENT_AI_ENABLED = "true"/);
});

test("production agent execution remains disabled while preserving the existing queue binding", () => {
  const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(wrangler, /AGENT_AI_ENABLED = "false"/);
  assert.match(wrangler, /name = "AGENT_QUEUE"/);
  assert.match(wrangler, /class_name = "AgentQueue"/);
});

test("CI never calls live Workers AI or claims a quota reservation", () => {
  const workflow = readFileSync(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
  assert.doesNotMatch(workflow, /wrangler\.agent-test\.toml|verify-agent-runtime|check-workers-ai-quota/);
  assert.doesNotMatch(workflow, /Verify one real Workers AI inference|Verify one bounded task on the isolated preview agent queue/);
  assert.match(workflow, /Deploy isolated preview Worker/);
});

test("only app-side budget exhaustion auto-resumes; provider quota blocks do not schedule inference", () => {
  const budgetBranch = source.slice(source.indexOf("if (!budget)"), source.indexOf("const isCoordinator"));
  assert.match(budgetBranch, /status = 'waiting_for_free_quota'/);
  assert.match(budgetBranch, /attempts = CASE WHEN attempts > 0 THEN attempts - 1 ELSE 0 END/);
  assert.match(budgetBranch, /nextUtcReset/);

  const providerBranch = source.slice(source.indexOf("private async blockProviderQuota"), source.indexOf("private async retryOrFail"));
  assert.match(providerBranch, /status = 'failed'/);
  assert.match(providerBranch, /automaticRetry: false/);
  assert.doesNotMatch(providerBranch, /setAlarm/);
});

test("six specialist roles have bounded evidence and uncertainty contracts", () => {
  const roles = [
    ["website_qa", /exact route or component/, /expected versus observed behaviour/, /actually tested/],
    ["design_research", /source URLs/, /unverified/, /testable recommendation/],
    ["seo_discovery", /measured metrics/, /hypotheses/, /validation method/],
    ["creative_lab", /timing/, /creative proposals/, /completed edits/],
    ["asset_licence", /original source URL/, /exact licence evidence/, /I cannot confirm this/],
    ["quota_guard", /verified account\/provider quota/, /application-side estimates/, /cannot be verified/],
  ];
  for (const [role, ...requirements] of roles) {
    const start = source.indexOf("  " + role + ":");
    assert.notEqual(start, -1, role + " role must exist");
    const end = source.indexOf("\\n  ", start + 3);
    const guidance = source.slice(start, end === -1 ? source.indexOf("\\n};", start) : end);
    for (const requirement of requirements) assert.match(guidance, requirement, role);
  }
  assert.match(source, /Never fabricate test results, citations, licence permissions, quota figures, or completed actions/);
});

test("preview UI reports a healthy queue with paused AI as a normal state", () => {
  const preview = readFileSync(new URL("../worker/preview.ts", import.meta.url), "utf8");
  assert.match(preview, /if\(!response\.ok\)throw/);
  assert.match(preview, /AI PAUSED · QUEUE ONLINE/);
  assert.match(preview, /apiAvailable&&!enabled/);
  assert.doesNotMatch(preview, /if\(!response\.ok\|\|!data\.enabled\)/);
});
