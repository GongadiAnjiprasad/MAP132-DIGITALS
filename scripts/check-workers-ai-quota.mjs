const token = process.env.CLOUDFLARE_API_TOKEN;
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!token || !accountId) throw new Error("Cloudflare account token/ID unavailable; refusing live inference.");

const date = new Date().toISOString().slice(0, 10);
const query = `query($accountTag: String!, $from: Date!, $to: Date!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      aiInferenceAdaptiveGroups(
        limit: 1,
        filter: { date_geq: $from, date_leq: $to }
      ) {
        sum { totalNeurons }
      }
    }
  }
}`;

const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query, variables: { accountTag: accountId, from: date, to: date } }),
  signal: AbortSignal.timeout(15000),
});
if (!response.ok) throw new Error(`Cloudflare usage query failed (HTTP ${response.status}); refusing live inference.`);
const payload = await response.json();
if (payload.errors?.length) throw new Error("Cloudflare AI usage is not readable with the configured token; refusing live inference.");
const groups = payload.data?.viewer?.accounts?.[0]?.aiInferenceAdaptiveGroups;
if (!Array.isArray(groups)) throw new Error("Cloudflare did not return today's AI usage; refusing live inference.");

const used = Number(groups[0]?.sum?.totalNeurons ?? 0);
if (!Number.isFinite(used) || used < 0) throw new Error("Cloudflare returned an invalid Neurons usage value.");
const remaining = Math.max(0, 10000 - used);
console.log(`UTC date: ${date}`);
console.log(`Workers AI Neurons used today: ${used}`);
console.log(`Free daily allocation remaining: ${remaining}`);
console.log("Protected headroom required: 2000 Neurons");
if (remaining < 2000) throw new Error("Insufficient verified free Neurons headroom. No live inference was started.");
console.log("Quota preflight passed. One bounded live inference is permitted.");
