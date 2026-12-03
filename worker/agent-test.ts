import { AgentQueue } from "./agentQueue";

interface Env {
  AI: Ai;
  AGENT_QUEUE: DurableObjectNamespace;
  AGENT_AI_ENABLED: string;
  AGENT_TEST_TOKEN: string;
}

function json(value: unknown, status = 200): Response {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
}

function authorized(request: Request, env: Env): boolean {
  const header = request.headers.get("Authorization") || "";
  return Boolean(env.AGENT_TEST_TOKEN) && header === `Bearer ${env.AGENT_TEST_TOKEN}`;
}

export { AgentQueue };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!authorized(request, env)) return json({ error: "Unauthorized" }, 401);

    if (request.method === "GET" && new URL(request.url).pathname === "/health") {
      return json({
        isolated: true,
        aiBinding: Boolean(env.AI),
        queueBinding: Boolean(env.AGENT_QUEUE),
        aiEnabled: env.AGENT_AI_ENABLED === "true",
        model: "@cf/zai-org/glm-4.7-flash",
        productionResourcesBound: false,
      });
    }

    if (!env.AI || !env.AGENT_QUEUE || env.AGENT_AI_ENABLED !== "true") {
      return json({ error: "Real AI or isolated queue binding is unavailable." }, 503);
    }

    const stub = env.AGENT_QUEUE.get(env.AGENT_QUEUE.idFromName("one-shot-agent-runtime-verification"));
    const path = new URL(request.url).pathname;

    if (request.method === "POST" && path === "/run") {
      const result = await stub.fetch(new Request("https://agent-queue/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "website_qa",
          prompt: "This is one bounded live-runtime verification. Reply in one short sentence confirming that the MAP132 DIGITALS website QA agent received and processed this task. Do not use tools, access data, or make changes."
        }),
      }));
      return new Response(result.body, { status: result.status, headers: result.headers });
    }

    if (request.method === "GET" && path === "/tasks") {
      return stub.fetch(new Request("https://agent-queue/tasks?limit=5"));
    }

    if (request.method === "GET" && path === "/status") {
      return stub.fetch(new Request("https://agent-queue/status"));
    }

    return json({ error: "Not found" }, 404);
  },
};
