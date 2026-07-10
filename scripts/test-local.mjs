/** Offline harness: stubs the GitHub API and runs compute-verdict.mjs. */
import { writeFile, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scenario = process.argv[2] ?? "mixed";

const SCENARIOS = {
  aligned: {
    pr: { title: "PLAY-42 add invoice payment retry with backoff", body: "Implements retry handling for failed invoice payments with exponential backoff and logging." },
    files: [{ filename: "src/payments/invoice.js" }, { filename: "src/payments/retry-policy.js" }],
    commits: [{ commit: { message: "add retry policy for failed invoice payments" } }]
  },
  mixed: {
    pr: { title: "PLAY-42 invoice retry + tidy cancellation", body: "Adds retry with backoff for failed invoice payments. Also updates subscription cancellation flow." },
    files: [{ filename: "src/payments/invoice.js" }, { filename: "src/subscriptions/cancellation.js" }],
    commits: [{ commit: { message: "retry + cancellation tweaks" } }]
  },
  unrelated: {
    pr: { title: "Redesign marketing hero", body: "New landing page hero and dark theme." },
    files: [{ filename: "www/hero.css" }, { filename: "www/theme.css" }],
    commits: [{ commit: { message: "hero redesign" } }]
  }
};

const s = SCENARIOS[scenario];
globalThis.fetch = async (url) => {
  const u = String(url);
  let payload;
  if (u.includes("/files")) payload = s.files;
  else if (u.includes("/commits")) payload = s.commits;
  else payload = { ...s.pr, number: 7 };
  return { ok: true, status: 200, json: async () => payload };
};

const dir = await mkdtemp(join(tmpdir(), "pg-"));
const eventPath = join(dir, "event.json");
await writeFile(eventPath, JSON.stringify({ pull_request: { number: 7 } }));
process.env.GITHUB_TOKEN = "test-token";
process.env.GITHUB_REPOSITORY = "derrickchiang1024/intentguard-playground";
process.env.GITHUB_EVENT_PATH = eventPath;
delete process.env.GITHUB_STEP_SUMMARY;

await import("./compute-verdict.mjs");
console.log("---- comment.md ----");
console.log(await readFile("verdict-out/comment.md", "utf8"));
