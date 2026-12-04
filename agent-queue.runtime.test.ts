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
  await reset();
});

describe.sequential("MAP132 private agent queue — local Workers runtime", () => {
  it("rejects queue access without an authenticated admin session", async () => {
    const response = await request("/api/agent-queue/status");
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "MAP132 Admin login required." });
  });

  it("cancels queued work without invoking inference", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "Cancel this before it starts.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };

    const cancelled = await request("/api/agent-queue/tasks/" + body.id + "/cancel", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    expect(cancelled.status).toBe(200);
    expect(await cancelled.json()).toMatchObject({ cancelled: true, changed: true, status: "cancelled" });

    const tasksResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const tasks = await tasksResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number; output: string }> };
    expect(tasks.tasks.find(item => item.id === body.id)).toMatchObject({
      status: "cancelled", attempts: 0, output: "",
    });
  });

  it("cancels delegated coordinator work and all unstarted children", async () => {
    const cookie = await loginCookie();
    const accepted = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "coordinator", prompt: "Create work that can be cancelled before child execution." }),
    });
    expect(accepted.status).toBe(202);
    const parent = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const cancelled = await request("/api/agent-queue/tasks/" + parent.id + "/cancel", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    expect(cancelled.status).toBe(200);
    expect(await cancelled.json()).toMatchObject({ cancelled: true, changed: true, status: "cancelled" });

    const tasksResponse = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const tasks = await tasksResponse.json() as { tasks: Array<{ id: string; parentId: string; status: string; attempts: number }> };
    const children = tasks.tasks.filter(item => item.parentId === parent.id);
    expect(children).toHaveLength(2);
    expect(children.every(item => item.status === "cancelled" && item.attempts === 0)).toBe(true);
    expect(tasks.tasks.find(item => item.id === parent.id)?.status).toBe("cancelled");
  });

  it("keeps terminal tasks idempotent when cancellation is repeated", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "Cancel this exactly once.");
    const body = await accepted.json() as { id: string };
    const first = await request("/api/agent-queue/tasks/" + body.id + "/cancel", {
      method: "POST", headers: { Cookie: cookie },
    });
    const second = await request("/api/agent-queue/tasks/" + body.id + "/cancel", {
      method: "POST", headers: { Cookie: cookie },
    });
    expect(await first.json()).toMatchObject({ cancelled: true, changed: true, status: "cancelled" });
    expect(await second.json()).toMatchObject({ cancelled: false, changed: false, status: "cancelled" });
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

    const objectPrompt = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "website_qa", prompt: { text: "not a string" } }),
    });
    expect(objectPrompt.status).toBe(400);

    const numericPrompt = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "website_qa", prompt: 123 }),
    });
    expect(numericPrompt.status).toBe(400);
  });

  it("returns precise errors for missing tasks and invalid retry states", async () => {
    const cookie = await loginCookie();
    const missingId = "00000000-0000-4000-8000-000000000000";

    const missingRetry = await request("/api/agent-queue/tasks/" + missingId + "/retry", {
      method: "POST", headers: { Cookie: cookie },
    });
    expect(missingRetry.status).toBe(404);
    expect(await missingRetry.json()).toMatchObject({ error: "Task not found." });

    const missingCheckpoint = await request("/api/agent-queue/tasks/" + missingId + "/checkpoint", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ checkpoint: { stage: "test" } }),
    });
    expect(missingCheckpoint.status).toBe(404);

    const accepted = await enqueue(cookie, "Checkpoint and retry state validation.");
    const task = await accepted.json() as { id: string };
    const saved = await request("/api/agent-queue/tasks/" + task.id + "/checkpoint", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ checkpoint: { stage: "reviewed" } }),
    });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ saved: true });

    const retryQueued = await request("/api/agent-queue/tasks/" + task.id + "/retry", {
      method: "POST", headers: { Cookie: cookie },
    });
    expect(retryQueued.status).toBe(409);
    expect(await retryQueued.json()).toMatchObject({
      error: "Only failed tasks can be retried. Current status: queued",
    });
  });

  it("allows an explicit retry only for a failed leaf task", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:fallback] Fail once, then explicitly retry.");
    const body = await accepted.json() as { id: string };
    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const retried = await request("/api/agent-queue/tasks/" + body.id + "/retry", {
      method: "POST", headers: { Cookie: cookie },
    });
    expect(retried.status).toBe(200);
    expect(await retried.json()).toMatchObject({ retried: true, changed: true, status: "queued" });
  });

  it("prunes only terminal history older than 30 days and budget rows older than 90 days", async () => {
    const cookie = await loginCookie();
    const seed = await queueStub().fetch("https://agent-queue/__test/seed-old-history", { method: "POST" });
    expect(seed.status).toBe(200);
    const ids = await seed.json() as { parentId: string; childId: string };

    const accepted = await enqueue(cookie, "Keep this recent task in history.");
    expect(accepted.status).toBe(202);

    const pruned = await enqueue(cookie, "Trigger safe history cleanup.");
    expect(pruned.status).toBe(202);
    const history = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const payload = await history.json() as { tasks: Array<{ id: string; status: string; prompt: string }> };
    expect(payload.tasks.some(task => task.id === ids.parentId || task.id === ids.childId)).toBe(false);
    expect(payload.tasks.some(task => task.prompt === "Keep this recent task in history." && task.status === "queued")).toBe(true);
  });

  it("recovers expired task leases and finalizes interrupted coordinator parents", async () => {
    const cookie = await loginCookie();
    const accepted = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "coordinator", prompt: "Delegate two child tasks for lease recovery testing." }),
    });
    expect(accepted.status).toBe(202);
    const parent = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const history = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const payload = await history.json() as { tasks: Array<{ id: string; parentId: string; status: string }> };
    const children = payload.tasks.filter(task => task.parentId === parent.id);
    expect(children).toHaveLength(2);
    expect(children.every(task => task.status === "queued")).toBe(true);

    for (const child of children) {
      const expired = await stub.fetch("https://agent-queue/__test/expire-lease", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: child.id }),
      });
      expect(expired.status).toBe(200);
    }

    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const after = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const afterPayload = await after.json() as { tasks: Array<{ id: string; parentId: string; status: string; error: string }> };
    const recoveredChildren = afterPayload.tasks.filter(task => task.parentId === parent.id);
    expect(recoveredChildren).toHaveLength(2);
    expect(recoveredChildren.every(task => task.status === "failed")).toBe(true);
    expect(recoveredChildren.every(task => task.error.includes("lease expired"))).toBe(true);
    expect(afterPayload.tasks.find(task => task.id === parent.id)?.status).toBe("failed");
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


  it("does not let a late inference response overwrite a task whose lease expired", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:late-response] Simulate a response arriving after lease expiry.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };

    expect(await runDurableObjectAlarm(queueStub())).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; output: string; error: string; attempts: number }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task).toMatchObject({
      status: "failed",
      output: "",
      attempts: 1,
    });
    expect(task?.error).toContain("Lease expired while inference was pending");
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

  it("fails malformed coordinator plans without creating child tasks", async () => {
    const cookie = await loginCookie();
    const accepted = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "coordinator", prompt: "[TEST:bad-json] Return an invalid plan." }),
    });
    expect(accepted.status).toBe(202);
    const parent = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const response = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; parentId: string; status: string; error: string }> };
    const failedParent = data.tasks.find(item => item.id === parent.id);
    expect(failedParent?.status).toBe("failed");
    expect(failedParent?.error).toContain("valid JSON task plan");
    expect(data.tasks.filter(item => item.parentId === parent.id)).toHaveLength(0);
  });

  it("rejects nested coordinator delegation instead of creating recursive work", async () => {
    const cookie = await loginCookie();
    const accepted = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "coordinator", prompt: "[TEST:bad-role] Attempt nested coordinator delegation." }),
    });
    expect(accepted.status).toBe(202);
    const parent = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const response = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; parentId: string; status: string; error: string }> };
    expect(data.tasks.find(item => item.id === parent.id)?.status).toBe("failed");
    expect(data.tasks.filter(item => item.parentId === parent.id)).toHaveLength(0);
  });

  it("marks the coordinator parent failed when one child fails and its sibling succeeds", async () => {
    const cookie = await loginCookie();
    const accepted = await request("/api/agent-queue/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ role: "coordinator", prompt: "[TEST:partial-failure] Exercise child aggregation." }),
    });
    expect(accepted.status).toBe(202);
    const parent = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const response = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; parentId: string; role: string; status: string; output: string }> };
    const children = data.tasks.filter(item => item.parentId === parent.id);
    expect(children).toHaveLength(2);
    expect(children.some(item => item.status === "failed")).toBe(true);
    expect(children.some(item => item.status === "completed")).toBe(true);
    const failedParent = data.tasks.find(item => item.id === parent.id);
    expect(failedParent?.status).toBe("failed");
    expect(failedParent?.output).toContain("website_qa:");
    expect(failedParent?.output).toContain("design_research:");

    const retryParent = await request("/api/agent-queue/tasks/" + parent.id + "/retry", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    expect(retryParent.status).toBe(409);
    expect(await retryParent.json()).toMatchObject({ error: "Coordinator tasks with delegated children cannot be retried; create a new parent request." });
    const afterRetryResponse = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const afterRetry = await afterRetryResponse.json() as { tasks: Array<{ id: string; parentId: string }> };
    expect(afterRetry.tasks.filter(item => item.parentId === parent.id)).toHaveLength(2);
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

  it("fails closed on provider quota rejection without automatic retry or fallback", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Exercise the provider quota block.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    const stub = queueStub();
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const response = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; error: string; checkpoint: string; attempts: number }> };
    const task = data.tasks.find(item => item.id === body.id);
    expect(task?.status).toBe("failed");
    expect(task?.attempts).toBe(1);
    expect(task?.error).toContain("Automatic retry is disabled");
    expect(task?.checkpoint).toContain("provider_quota_blocked");

    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const afterResetCookie = await loginCookie();
    const afterReset = await request("/api/agent-queue/tasks", { headers: { Cookie: afterResetCookie } });
    const afterResetData = await afterReset.json() as { tasks: Array<{ id: string; status: string; attempts: number }> };
    const unchanged = afterResetData.tasks.find(item => item.id === body.id);
    expect(unchanged?.status).toBe("failed");
    expect(unchanged?.attempts).toBe(1);
  });

  it("keeps provider quota failures blocked until an explicit admin retry", async () => {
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
    expect(await retryResponse.json()).toMatchObject({ retried: true, changed: true });

    const tasksResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const tasks = await tasksResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number }> };
    const paused = tasks.tasks.find(item => item.id === body.id);
    expect(paused?.status).toBe("queued");
    expect(paused?.attempts).toBe(0);
  });

  it("does not automatically resume a provider-quota-blocked task after UTC reset", async () => {
    const cookie = await loginCookie();
    const accepted = await enqueue(cookie, "[TEST:quota] Provider quota must not auto-resume.");
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { id: string };
    const stub = queueStub();

    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const pausedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: cookie } });
    const pausedData = await pausedResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number }> };
    const paused = pausedData.tasks.find(item => item.id === body.id);
    expect(paused?.status).toBe("failed");
    expect(paused?.attempts).toBe(1);

    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const resumedCookie = await loginCookie();
    const resumedResponse = await request("/api/agent-queue/tasks", { headers: { Cookie: resumedCookie } });
    const resumedData = await resumedResponse.json() as { tasks: Array<{ id: string; status: string; attempts: number; output: string }> };
    const resumed = resumedData.tasks.find(item => item.id === body.id);
    expect(resumed?.status).toBe("failed");
    expect(resumed?.attempts).toBe(1);
    expect(resumed?.output).toBe("");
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
    const status = await statusResponse.json() as {
      reservedNeuronsToday: number;
      counts: Record<string, number>;
      lastTask: { id: string; role: string; status: string; updatedAt: number } | null;
      autonomousOperation: { enabled: boolean; mode: string; reason: string };
    };
    expect(status.reservedNeuronsToday).toBe(2000);
    expect(status.counts.waiting_for_free_quota).toBe(1);
    expect(status.lastTask).toMatchObject({ role: "website_qa" });
    expect(status.lastTask?.id).toBeTruthy();
    expect(status.autonomousOperation).toMatchObject({
      enabled: false, mode: "manual_enqueue_alarm_processing",
    });
    expect(status.autonomousOperation.reason).toContain("do not discover");
  });


  it("exercises all six specialist roles through the authenticated local queue", async () => {
    const cookie = await loginCookie();
    const roles = ["website_qa", "design_research", "seo_discovery", "creative_lab", "asset_licence", "quota_guard"];
    const stub = queueStub();

    for (const role of roles) {
      const accepted = await request("/api/agent-queue/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ role, prompt: "Return a concise, evidence-aware local test result for " + role + "." }),
      });
      expect(accepted.status, role + " should be accepted").toBe(202);
      expect(await runDurableObjectAlarm(stub), role + " should be processed").toBe(true);
    }

    const response = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ role: string; status: string; output: string }> };
    for (const role of roles) {
      const task = data.tasks.find(item => item.role === role);
      expect(task?.status, role + " should complete in deterministic local mode").toBe("completed");
      expect(task?.output).toContain("LOCAL TEST MOCK");
    }
  });

  it("protects diagnostics with admin authentication and keeps the endpoint read-only", async () => {
    const unauthorized = await request("/api/agent-diagnostics");
    expect(unauthorized.status).toBe(401);

    const response = await adminRequest("/api/agent-diagnostics");
    expect(response.status).toBe(200);
    const result = await response.json() as { mode: string; aiInferenceInvoked: boolean; storageWritten: boolean; checks: Array<{ id: string }> };
    expect(result.mode).toBe("read_only_deterministic");
    expect(result.aiInferenceInvoked).toBe(false);
    expect(result.storageWritten).toBe(false);
    expect(result.checks.some(check => check.id === "queue_status")).toBe(true);
  });



  it("continues processing unrelated queued work after one task hits provider quota", async () => {
    const cookie = await loginCookie();
    const pausedResponse = await enqueue(cookie, "[TEST:quota] Pause this task for quota.");
    const pausedBody = await pausedResponse.json() as { id: string };
    const queuedResponse = await enqueue(cookie, "Process this unrelated task after the quota pause.");
    const queuedBody = await queuedResponse.json() as { id: string };
    const stub = queueStub();

    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const response = await request("/api/agent-queue/tasks?limit=50", { headers: { Cookie: cookie } });
    const data = await response.json() as { tasks: Array<{ id: string; status: string; output: string }> };
    expect(data.tasks.find(item => item.id === pausedBody.id)?.status).toBe("failed");
    const unrelated = data.tasks.find(item => item.id === queuedBody.id);
    expect(unrelated?.status).toBe("completed");
    expect(unrelated?.output).toContain("LOCAL TEST MOCK");
  });
});
