const base = process.env.AGENT_TEST_URL || "http://127.0.0.1:8787";
const token = process.env.AGENT_TEST_TOKEN;
if (!token) throw new Error("Temporary verification token is missing.");

async function call(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    signal: AbortSignal.timeout(12000),
  });
  const raw = await response.text();
  let payload = {};
  try { payload = raw ? JSON.parse(raw) : {}; } catch { payload = { raw }; }
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

const health = await call("/health");
if (!health.isolated || !health.aiBinding || !health.queueBinding || !health.aiEnabled || health.productionResourcesBound !== false) {
  throw new Error("Isolated runtime preflight failed: " + JSON.stringify(health));
}
console.log("Isolated runtime bindings verified:", JSON.stringify(health));
const queueStatus = await call("/status");
console.log("Remote Durable Object queue status:", JSON.stringify(queueStatus));

const accepted = await call("/run", { method: "POST" });
if (!accepted.accepted || !accepted.id) throw new Error("Queue did not accept the live test task: " + JSON.stringify(accepted));
console.log("Live task accepted:", accepted.id);

const deadline = Date.now() + 120000;
while (Date.now() < deadline) {
  const result = await call("/tasks");
  const task = (result.tasks || []).find(item => item.id === accepted.id);
  if (!task) throw new Error("Accepted task was not found in the isolated Durable Object queue.");

  if (task.status === "completed") {
    const checkpoint = typeof task.checkpoint === "string" ? JSON.parse(task.checkpoint || "{}") : task.checkpoint;
    if (checkpoint?.model !== "@cf/zai-org/glm-4.7-flash" || !task.output || task.output.startsWith("LOCAL TEST MOCK")) {
      throw new Error("Task completed without verifiable real-model output: " + JSON.stringify({ checkpoint, output: task.output }));
    }
    console.log("REAL_WORKERS_AI_INFERENCE_SUCCESS");
    console.log("Task status:", task.status);
    console.log("Model:", checkpoint.model);
    console.log("Attempts:", task.attempts);
    console.log("Agent output:", task.output);
    process.exit(0);
  }
  if (["failed", "waiting_for_free_quota"].includes(task.status)) {
    throw new Error(`Live agent task ended as ${task.status}: ${task.error || "No error detail"}`);
  }
  await new Promise(resolve => setTimeout(resolve, 3000));
}
throw new Error("Timed out waiting for the live agent inference to complete.");
