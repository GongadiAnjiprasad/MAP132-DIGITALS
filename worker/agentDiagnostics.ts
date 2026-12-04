type DiagnosticCheck = {
  id: string;
  label: string;
  status: "pass" | "warn" | "blocked" | "fail";
  detail: string;
};

type DiagnosticEnv = {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  MAP132_KV?: { get(key: string): Promise<string | null> };
  AGENT_QUEUE?: {
    idFromName(name: string): any;
    get(id: any): { fetch(request: Request): Promise<Response> };
  };
  AI?: unknown;
  AGENT_AI_ENABLED?: string;
};

function add(
  checks: DiagnosticCheck[],
  id: string,
  label: string,
  status: DiagnosticCheck["status"],
  detail: string
) {
  checks.push({ id, label, status, detail });
}

/**
 * Runs read-only, deterministic checks against the deployed Worker bindings
 * and its own static assets. It never invokes Workers AI or writes to storage.
 */
export async function runAgentDiagnostics(env: DiagnosticEnv, requestUrl: string) {
  const checks: DiagnosticCheck[] = [];

  add(checks, "assets_binding", "Static asset binding",
    env.ASSETS ? "pass" : "fail",
    env.ASSETS ? "Static assets binding is available." : "ASSETS binding is missing.");

  add(checks, "kv_binding", "KV storage binding",
    env.MAP132_KV ? "pass" : "warn",
    env.MAP132_KV ? "MAP132_KV binding is available." : "MAP132_KV binding is not configured.");

  if (env.MAP132_KV) {
    try {
      // Probe a dedicated, non-sensitive key. Reading a missing key is safe and
      // verifies connectivity without exposing stored values or writing data.
      await env.MAP132_KV.get("__map132_agent_diagnostics_probe__");
      add(checks, "kv_connectivity", "KV read connectivity", "pass",
        "MAP132_KV accepted a read-only connectivity probe; no value is exposed.");
    } catch {
      add(checks, "kv_connectivity", "KV read connectivity", "warn",
        "MAP132_KV is bound but its read-only connectivity probe failed.");
    }
  } else {
    add(checks, "kv_connectivity", "KV read connectivity", "warn",
      "KV connectivity could not be checked because MAP132_KV is not configured.");
  }

  add(checks, "agent_queue_binding", "Private agent queue binding",
    env.AGENT_QUEUE ? "pass" : "fail",
    env.AGENT_QUEUE ? "Durable Object namespace is available." : "AGENT_QUEUE binding is missing.");

  const aiConfigured = Boolean(env.AI);
  const aiEnabled = env.AGENT_AI_ENABLED === "true";
  add(checks, "ai_execution_gate", "AI execution safety gate",
    aiConfigured && aiEnabled ? "pass" : "blocked",
    !aiConfigured
      ? "Workers AI binding is unavailable; no inference was attempted."
      : !aiEnabled
        ? "AI execution is disabled by configuration; no inference was attempted."
        : "AI execution is enabled by configuration. This diagnostic does not submit an AI task.");

  if (env.ASSETS) {
    let html = "";
    try {
      const root = await env.ASSETS.fetch(new Request(new URL("/", requestUrl), {
        headers: { Accept: "text/html" }
      }));
      const contentType = root.headers.get("content-type") || "";
      if (!root.ok || !contentType.toLowerCase().includes("text/html")) {
        add(checks, "homepage_response", "Homepage response", "fail",
          "Homepage did not return a successful HTML response (HTTP " + root.status + ").");
      } else {
        html = await root.text();
        add(checks, "homepage_response", "Homepage response", "pass",
          "Homepage returned HTML successfully (HTTP " + root.status + ").");
        add(checks, "seo_title", "SEO title", /<title[^>]*>\s*[^<\s][\s\S]*?<\/title>/i.test(html) ? "pass" : "fail",
          /<title[^>]*>\s*[^<\s][\s\S]*?<\/title>/i.test(html) ? "A non-empty title element is present." : "A non-empty title element was not found.");
        add(checks, "seo_description", "SEO meta description", /<meta\s+[^>]*name=["']description["'][^>]*content=["'][^"']+["'][^>]*>/i.test(html) || /<meta\s+[^>]*content=["'][^"']+["'][^>]*name=["']description["'][^>]*>/i.test(html) ? "pass" : "fail",
          /<meta\s+[^>]*name=["']description["'][^>]*content=["'][^"']+["'][^>]*>/i.test(html) || /<meta\s+[^>]*content=["'][^"']+["'][^>]*name=["']description["'][^>]*>/i.test(html) ? "A non-empty meta description is present." : "A non-empty meta description was not found.");
        add(checks, "canonical_url", "Canonical URL", /<link\s+[^>]*rel=["']canonical["'][^>]*href=["'][^"']+["'][^>]*>/i.test(html) || /<link\s+[^>]*href=["'][^"']+["'][^>]*rel=["']canonical["'][^>]*>/i.test(html) ? "pass" : "warn",
          /<link\s+[^>]*rel=["']canonical["'][^>]*href=["'][^"']+["'][^>]*>/i.test(html) || /<link\s+[^>]*href=["'][^"']+["'][^>]*rel=["']canonical["'][^>]*>/i.test(html) ? "A canonical link is present." : "No canonical link was detected in the served homepage.");
      }
    } catch {
      add(checks, "homepage_response", "Homepage response", "fail",
        "The static asset service could not return the homepage.");
    }

    for (const [path, id, label, pattern] of [
      ["/robots.txt", "robots_txt", "Robots.txt", /User-agent:/i],
      ["/sitemap.xml", "sitemap_xml", "XML sitemap", /<urlset[\s>]/i]
    ] as const) {
      try {
        const response = await env.ASSETS.fetch(new Request(new URL(path, requestUrl)));
        const body = response.ok ? await response.text() : "";
        const valid = response.ok && pattern.test(body);
        add(checks, id, label, valid ? "pass" : "warn",
          valid ? path + " is served and contains expected markers." : path + " was unavailable or did not contain expected markers (HTTP " + response.status + ").");
      } catch {
        add(checks, id, label, "warn", path + " could not be checked.");
      }
    }
  }

  if (env.AGENT_QUEUE) {
    try {
      const id = env.AGENT_QUEUE.idFromName("map132-private-agent-queue");
      const response = await env.AGENT_QUEUE.get(id).fetch(new Request("https://agent-queue/status"));
      if (!response.ok) {
        add(checks, "queue_status", "Queue status endpoint", "warn",
          "The queue status endpoint returned HTTP " + response.status + ".");
      } else {
        const status = await response.json() as { available?: boolean; counts?: Record<string, number>; dailyAgentNeuronCap?: number; reservedNeuronsToday?: number; budgetBasis?: string };
        add(checks, "queue_status", "Queue status endpoint", "pass",
          "Read-only Durable Object status is responding. No task was submitted.");
        add(checks, "queue_execution", "Queue execution availability",
          status.available ? "pass" : "blocked",
          status.available ? "Queue reports execution available by configuration." : "Queue reports execution unavailable; no task was submitted.");
        checks.push({
          id: "queue_counts",
          label: "Existing task counts",
          status: "pass",
          detail: JSON.stringify(status.counts || {})
        });
        checks.push({
          id: "queue_budget",
          label: "Application-side reservation",
          status: "warn",
          detail: "Reserved " + Number(status.reservedNeuronsToday || 0) + " of " + Number(status.dailyAgentNeuronCap || 0) +
            " application-estimated Neurons. This is not an account-wide Cloudflare usage meter."
        });
      }
    } catch {
      add(checks, "queue_status", "Queue status endpoint", "warn",
        "The Durable Object status could not be read. No task was submitted.");
    }
  }

  const hasFailure = checks.some(check => check.status === "fail");
  const hasWarning = checks.some(check => check.status === "warn" || check.status === "blocked");
  return {
    ok: !hasFailure,
    status: hasFailure ? "needs_attention" : hasWarning ? "limited" : "healthy",
    mode: "read_only_deterministic",
    aiInferenceInvoked: false,
    storageWritten: false,
    checkedAt: new Date().toISOString(),
    checks
  };
}
