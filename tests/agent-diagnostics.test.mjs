import test from "node:test";
import assert from "node:assert/strict";
import { runAgentDiagnostics } from "../worker/agentDiagnostics.ts";

function makeAssets(html, routes = {}) {
  return {
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/") return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
      if (url.pathname in routes) return new Response(routes[url.pathname].body, { status: routes[url.pathname].status || 200 });
      return new Response("Not found", { status: 404 });
    }
  };
}

test("diagnostics are read-only and do not invoke AI", async () => {
  let aiCalls = 0;
  const html = '<!doctype html><html><head><title>MAP132 DIGITALS</title><meta name="description" content="Cinematic video editing studio"><link rel="canonical" href="https://example.test/"></head></html>';
  const result = await runAgentDiagnostics({
    ASSETS: makeAssets(html, {
      "/robots.txt": { body: "User-agent: *\nAllow: /" },
      "/sitemap.xml": { body: "<urlset></urlset>" }
    }),
    MAP132_KV: { get: async key => { assert.equal(key, "__map132_agent_diagnostics_probe__"); return null; } },
    AGENT_QUEUE: {
      idFromName: () => "queue",
      get: () => ({ fetch: async () => new Response(JSON.stringify({ available: false, counts: {}, dailyAgentNeuronCap: 2000, reservedNeuronsToday: 0 }), { headers: { "content-type": "application/json" } }) })
    },
    AI: { run: async () => { aiCalls++; return {}; } },
    AGENT_AI_ENABLED: "false"
  }, "https://example.test/api/agent-diagnostics");

  assert.equal(result.aiInferenceInvoked, false);
  assert.equal(result.storageWritten, false);
  assert.equal(aiCalls, 0);
  assert.ok(result.checks.some(check => check.id === "kv_connectivity" && check.status === "pass"));
  assert.equal(result.status, "limited");
  assert.ok(result.checks.some(check => check.id === "seo_title" && check.status === "pass"));
  assert.ok(result.checks.some(check => check.id === "seo_description" && check.status === "pass"));
  assert.ok(result.checks.some(check => check.id === "canonical_url" && check.status === "pass"));
  assert.ok(result.checks.some(check => check.id === "queue_execution" && check.status === "blocked"));
});

test("missing static assets and broken SEO metadata are reported", async () => {
  const result = await runAgentDiagnostics({
    ASSETS: makeAssets("<html><head></head><body>Missing metadata</body></html>"),
    AGENT_AI_ENABLED: "false"
  }, "https://example.test/api/agent-diagnostics");

  assert.equal(result.status, "needs_attention");
  assert.ok(result.checks.some(check => check.id === "seo_title" && check.status === "fail"));
  assert.ok(result.checks.some(check => check.id === "seo_description" && check.status === "fail"));
  assert.ok(result.checks.some(check => check.id === "robots_txt" && check.status === "warn"));
  assert.equal(result.aiInferenceInvoked, false);
});


test("KV connectivity failure is reported without failing open or writing storage", async () => {
  let writes = 0;
  const result = await runAgentDiagnostics({
    MAP132_KV: {
      get: async () => { throw new Error("KV unavailable"); },
      put: async () => { writes++; }
    },
    AGENT_AI_ENABLED: "false"
  }, "https://example.test/api/agent-diagnostics");

  assert.ok(result.checks.some(check => check.id === "kv_connectivity" && check.status === "warn"));
  assert.equal(result.aiInferenceInvoked, false);
  assert.equal(result.storageWritten, false);
  assert.equal(writes, 0);
});
