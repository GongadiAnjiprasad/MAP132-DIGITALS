import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { evictDurableObject, reset, runDurableObjectAlarm } from "cloudflare:test";

const worker = (exports as any).default;
const TEST_PASSWORD = "local-agent-test-only-password";
const queueNamespace = (env as any).AGENT_QUEUE;

async function request(path: string, init: RequestInit = {}) {
  return worker.fetch(new Request("https://map132-agent-test.local" + path, init));
}

async function loginCookie(): Promise<string> {
  const response = await request("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: TEST_PASSWORD }),
  });
  expect(response.status).toBe(200);
  const cookie = response.headers.get("Set-Cookie")?.split(";")[0];
  expect(cookie).toBeTruthy();
  return cookie as string;
}

async function adminRequest(path: string, init: RequestInit = {}) {
  const cookie = await loginCookie();
  const headers = new Headers(init.headers);
  headers.set("Cookie", cookie);
  return request(path, { ...init, headers });
}

function queueStub() {
  const id = queueNamespace.idFromName("map132-private-agent-queue");
  return queueNamespace.get(id);
}

async function enqueue(cookie: string, prompt = "Check the private workspace task flow.") {
  return request("/api/agent-queue/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ role: "website_qa", prompt }),
  });
}

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await reset();
});

describe.sequential("MAP132 private agent queue — local Workers runtime", () => {
  it("rejects queue access without an authenticated admin session", async () => {
    const response = await request("/api/agent-queue/status");
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "MAP132 Admin login required." });
  });

  it("validates agent roles and prompt length before accepting work", async () => {
    const cookie = await loginCookie();
    const badRole = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "visitor", prompt: "Do not accept this role." }),
    });
    expect(badRole.status).toBe(400);

    const longPrompt = await enqueue(cookie, "x".repeat(6001));
    expect(longPrompt.status).toBe(400);
  });

  it("processes a task with local mock inference and preserves SQLite state after eviction", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie);
    expect(accepted.status).toBe(202);
    const acceptedBody = await accepted.json() as { id: string; status: string };
    expect(acceptedBody.status).toBe("queued");

    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const tasksResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    expect(tasksResponse.status).toBe(200);
    const tasksBody = await tasksResponse.json() as { tasks: Array<{ id: string; status: string; output: string }> };
    const task = tasksBody.tasks.find(item => item.id === acceptedBody.id);
    expect(task?.status).toBe("completed");
    expect(task?.output).toContain("LOCAL TEST MOCK");

    const statusResponse = await request("/api/agent-queue/status", { headers: { Cookie: cookie } });
    const status = await statusResponse.json() as { reservedNeuronsToday: number };
    expect(status.reservedNeuronsToday).toBe(200);

    await evictDurableObject(stub);
    const afterEviction = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const persisted = await afterEviction.json() as { tasks: Array<{ id: string; status: string }> };
    expect(persisted.tasks.find(item => item.id === acceptedBody.id)?.status).toBe("completed");
  });


  it("decomposes coordinator work into specialist tasks and aggregates results", async () => {
    const cookie = await loginCookie();
    const accepted = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "coordinator", prompt: "Improve the MAP132 mobile workspace safely." }),
    });
    expect(accepted.status).toBe(202);
    const parent = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const plannedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const planned = await plannedResponse.json() as { tasks: Array<{ id: string; parentId: string; role: string; status: string }> };
    const children = planned.tasks.filter(item => item.parentId === parent.id);
    expect(children).toHaveLength(2);
    expect(children.map(item => item.role).sort()).toEqual(["design_research", "website_qa"]);
    expect(children.every(item => item.status === "queued")).toBe(true);

    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const finalResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const finalData = await finalResponse.json() as { tasks: Array<{ id: string; parentId: string; status: string; output: string }> };
    const completedParent = finalData.tasks.find(item => item.id === parent.id);
    expect(completedParent?.status).toBe("completed");
    expect(completedParent?.output).toContain("website_qa:");
    expect(completedParent?.output).toContain("design_research:");
  });

  it("recovers malformed coordinator output into bounded specialist delegation", async () => {
    const cookie = await loginCookie();
    const accepted = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "coordinator", prompt: "[TEST:malformed-plan] Run a complete MAP132 DIGITALS website health check." }),
    });
    expect(accepted.status).toBe(202);
    const parent = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const plannedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const planned = await plannedResponse.json() as { tasks: Array<{ id: string; parentId: string; role: string; status: string }> };
    const children = planned.tasks.filter(item => item.parentId === parent.id);
    expect(children.map(item => item.role).sort()).toEqual(["quota_guard", "website_qa"]);
    expect(children.every(item => item.status === "queued")).toBe(true);
  });



  it("starts autonomous website monitoring from the existing 30-minute Worker schedule", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/robots.txt")) return new Response("User-agent: *" + "\n" + "Allow: /" + "\n" + "Sitemap: https://map132-digitals.anji-gongadi.workers.dev/sitemap.xml", { status: 200, headers: { "Content-Type": "text/plain" } });
      if (url.endsWith("/sitemap.xml")) return new Response('<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://map132-digitals.anji-gongadi.workers.dev/</loc></url></urlset>', { status: 200, headers: { "Content-Type": "application/xml" } });
      return new Response('<html><head><title>MAP132 DIGITALS</title><meta name="description" content="Cinematic video editing studio"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>OK</body></html>', { status: 200, headers: { "Content-Type": "text/html" } });
    });
    vi.stubGlobal("fetch", mockFetch);
    await worker.scheduled({ cron: "*/30 * * * *", scheduledTime: Date.now() }, env);
    expect(mockFetch).toHaveBeenCalledTimes(3);
    const stub = queueStub();
    const queued = await stub.fetch(new Request("https://agent-queue/tasks"));
    const data = await queued.json() as { tasks: Array<{ role: string; status: string; prompt: string }> };
    const monitorTask = data.tasks.find(task => task.role === "coordinator" && task.prompt.includes("AUTONOMOUS MAP132 DIGITALS WEBSITE OPERATIONS CHECK"));
    expect(monitorTask?.status).toBe("queued");
    expect(monitorTask?.prompt).toContain("homepage");
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const delegated = await stub.fetch(new Request("https://agent-queue/tasks"));
    const delegatedData = await delegated.json() as { tasks: Array<{ parentId: string; role: string; status: string }> };
    expect(delegatedData.tasks.filter(task => task.parentId && ["website_qa", "design_research"].includes(task.role))).toHaveLength(2);
  });

  it("automatically accepts scheduled website monitoring and deduplicates repeated cron runs", async () => {
    const stub = queueStub();
    const payload = { prompt: "AUTONOMOUS MAP132 DIGITALS WEBSITE OPERATIONS CHECK. Verified endpoint: homepage HTTP 200.", checkedAt: new Date().toISOString() };
    const first = await stub.fetch(new Request("https://agent-queue/scheduled/monitor", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }));
    expect(first.status).toBe(202);
    const firstBody = await first.json() as { accepted: boolean; id: string; source: string };
    expect(firstBody).toMatchObject({ accepted: true, status: "queued", source: "scheduled_website_monitor" });
    const second = await stub.fetch(new Request("https://agent-queue/scheduled/monitor", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }));
    expect(second.status).toBe(200);
    expect(await second.json()).toMatchObject({ accepted: false, deduplicated: true, taskId: firstBody.id });
    const tasks = await stub.fetch(new Request("https://agent-queue/tasks"));
    const body = await tasks.json() as { tasks: Array<{ id: string; role: string; status: string }> };
    expect(body.tasks.filter(task => task.id === firstBody.id)).toHaveLength(1);
  });

  it("does not call a second model after a simulated primary-model failure", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:fallback] Verify no fallback inference.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; output: string; attempts: number; error: string }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task?.status).toBe("failed");
    expect(task?.output).toBe("");
    expect(task?.attempts).toBe(1);
    expect(task?.error).toContain("Simulated primary model unavailable");
  });

  it("pauses at quota errors without attempting the fallback model", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Exercise the quota pause.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; error: string; checkpoint: string; nextRunAt: number }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task?.status).toBe("waiting_for_free_quota");
    const expectedReset = new Date();
    expectedReset.setUTCHours(24, 0, 0, 0);
    expect(task?.nextRunAt).toBe(expectedReset.getTime());
    expect(task?.error).toContain("Daily Neurons limit exceeded");
    expect(task?.checkpoint).toContain("waiting_for_free_quota");
  });

  it("does not allow manual retry to bypass a free-quota pause", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Manual retry must not bypass quota wait.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const retryResponse = await request("/api/agent-queue/tasks/" + body.id + "/retry", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    expect(retryResponse.status).toBe(200);
    expect(await retryResponse.json()).toMatchObject({ retried: true, changed: false });

    const tasksResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const tasks = await tasksResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number }> };
    const paused = tasks.tasks.find(item => item.id === body.id);
    expect(paused?.status).toBe("waiting_for_free_quota");
    expect(paused?.attempts).toBe(1);
  });

  it("resumes a quota-paused task after the next UTC reset without fallback", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Pause once, then resume after reset.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    const stub = queueStub();

    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const pausedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const pausedData = await pausedResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number }> };
    const paused = pausedData.tasks.find(item => item.id === body.id);
    expect(paused?.status).toBe("waiting_for_free_quota");
    expect(paused?.attempts).toBe(1);

    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const resumedCookie = await loginCookie();
    const resumedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: resumedCookie } });
    const resumedData = await resumedResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number; output: string }> };
    const resumed = resumedData.tasks.find(item => item.id === body.id);
    expect(resumed?.status).toBe("completed");
    expect(resumed?.attempts).toBe(2);
    expect(resumed?.output).toContain("LOCAL TEST MOCK");
  });

  it("does not automatically retry a transient provider failure", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:retry] Exercise the retry path.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; attempts: number; error: string }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task?.status).toBe("failed");
    expect(task?.attempts).toBe(1);
    expect(task?.error).toContain("Simulated provider connection failure");
  });

  it("pauses additional tasks at the configured local daily reserve without calling a paid provider", async () => {
    const cookie = await loginCookie();
    for (let index = 0; index < 11; index += 1) {
      const accepted = await enqueue(cookie, "Quota guard test task " + index);
      expect(accepted.status).toBe(202);
    }

    const stub = queueStub();
    for (let index = 0; index < 11; index += 1) {
      expect(await runDurableObjectAlarm(stub)).toBe(true);
    }

    const statusResponse = await request("/api/agent-queue/status", { headers: { Cookie: cookie } });
    const status = await statusResponse.json() as { reservedNeuronsToday: number; counts: Record<string, number> };
    expect(status.reservedNeuronsToday).toBe(2000);
    expect(status.counts.waiting_for_free_quota).toBe(1);
  });
});

    const stub = queueStub();
    const payload = { prompt: "AUTONOMOUS MAP132 DIGITALS WEBSITE OPERATIONS CHECK. Verified endpoint: homepage HTTP 200.", checkedAt: new Date().toISOString() };
    const first = await stub.fetch(new Request("https://agent-queue/scheduled/monitor", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }));
    expect(first.status).toBe(202);
    const firstBody = await first.json() as { accepted: boolean; id: string; source: string };
    expect(firstBody).toMatchObject({ accepted: true, status: "queued", source: "scheduled_website_monitor" });
    const second = await stub.fetch(new Request("https://agent-queue/scheduled/monitor", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }));
    expect(second.status).toBe(200);
    expect(await second.json()).toMatchObject({ accepted: false, deduplicated: true, taskId: firstBody.id });
    const tasks = await stub.fetch(new Request("https://agent-queue/tasks"));
    const body = await tasks.json() as { tasks: Array<{ id: string; role: string; status: string }> };
    expect(body.tasks.filter(task => task.id === firstBody.id)).toHaveLength(1);
  });

  it("does not call a second model after a simulated primary-model failure", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:fallback] Verify no fallback inference.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; output: string; attempts: number; error: string }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task?.status).toBe("failed");
    expect(task?.output).toBe("");
    expect(task?.attempts).toBe(1);
    expect(task?.error).toContain("Simulated primary model unavailable");
  });

  it("pauses at quota errors without attempting the fallback model", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Exercise the quota pause.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; error: string; checkpoint: string; nextRunAt: number }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task?.status).toBe("waiting_for_free_quota");
    const expectedReset = new Date();
    expectedReset.setUTCHours(24, 0, 0, 0);
    expect(task?.nextRunAt).toBe(expectedReset.getTime());
    expect(task?.error).toContain("Daily Neurons limit exceeded");
    expect(task?.checkpoint).toContain("waiting_for_free_quota");
  });

  it("does not allow manual retry to bypass a free-quota pause", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Manual retry must not bypass quota wait.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const retryResponse = await request("/api/agent-queue/tasks/" + body.id + "/retry", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    expect(retryResponse.status).toBe(200);
    expect(await retryResponse.json()).toMatchObject({ retried: true, changed: false });

    const tasksResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const tasks = await tasksResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number }> };
    const paused = tasks.tasks.find(item => item.id === body.id);
    expect(paused?.status).toBe("waiting_for_free_quota");
    expect(paused?.attempts).toBe(1);
  });

  it("resumes a quota-paused task after the next UTC reset without fallback", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Pause once, then resume after reset.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    const stub = queueStub();

    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const pausedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const pausedData = await pausedResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number }> };
    const paused = pausedData.tasks.find(item => item.id === body.id);
    expect(paused?.status).toBe("waiting_for_free_quota");
    expect(paused?.attempts).toBe(1);

    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const resumedCookie = await loginCookie();
    const resumedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: resumedCookie } });
    const resumedData = await resumedResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number; output: string }> };
    const resumed = resumedData.tasks.find(item => item.id === body.id);
    expect(resumed?.status).toBe("completed");
    expect(resumed?.attempts).toBe(2);
    expect(resumed?.output).toContain("LOCAL TEST MOCK");
  });

  it("does not automatically retry a transient provider failure", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:retry] Exercise the retry path.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; attempts: number; error: string }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task?.status).toBe("failed");
    expect(task?.attempts).toBe(1);
    expect(task?.error).toContain("Simulated provider connection failure");
  });

  it("pauses additional tasks at the configured local daily reserve without calling a paid provider", async () => {
    const cookie = await loginCookie();
    for (let index = 0; index < 11; index += 1) {
      const accepted = await enqueue(cookie, "Quota guard test task " + index);
      expect(accepted.status).toBe(202);
    }

    const stub = queueStub();
    for (let index = 0; index < 11; index += 1) {
      expect(await runDurableObjectAlarm(stub)).toBe(true);
    }

    const statusResponse = await request("/api/agent-queue/status", { headers: { Cookie: cookie } });
    const status = await statusResponse.json() as { reservedNeuronsToday: number; counts: Record<string, number> };
    expect(status.reservedNeuronsToday).toBe(2000);
    expect(status.counts.waiting_for_free_quota).toBe(1);
  });
});
