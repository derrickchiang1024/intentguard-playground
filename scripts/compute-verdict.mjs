/**
 * Playground verdict engine — a compact port of IntentGuard's offline
 * heuristic (github.com/derrickchiang1024/intentguard), zero dependencies.
 *
 * Security model of this script:
 *  - Reads PR metadata via the GitHub REST API only. Never checks out or
 *    executes PR code (this script itself is always taken from `main`).
 *  - PR title/body/branch/files are untrusted DATA: pattern-matched only,
 *    never executed, never shell-interpolated.
 *  - Writes the rendered comment to ./verdict-out/ as an artifact; a
 *    separate trusted workflow posts it. No secrets beyond the default
 *    read-only GITHUB_TOKEN are used here.
 */
import { readFile, mkdir, writeFile, appendFile } from "node:fs/promises";

const MARKER = "<!-- intentguard-comment -->";
const API = "https://api.github.com";

const token = process.env.GITHUB_TOKEN;
const repoFull = process.env.GITHUB_REPOSITORY ?? "";
const eventPath = process.env.GITHUB_EVENT_PATH;
if (!token || !repoFull || !eventPath) {
  console.error("Missing GITHUB_TOKEN / GITHUB_REPOSITORY / GITHUB_EVENT_PATH");
  process.exit(1);
}

const event = JSON.parse(await readFile(eventPath, "utf8"));
const prNumber = event?.pull_request?.number;
if (!prNumber) {
  console.error("No pull_request number in event payload.");
  process.exit(1);
}

async function gh(path) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" }
  });
  if (!res.ok) throw new Error(`GitHub API ${path} -> HTTP ${res.status}`);
  return res.json();
}

const [pr, files, commits, ticket] = await Promise.all([
  gh(`/repos/${repoFull}/pulls/${prNumber}`),
  gh(`/repos/${repoFull}/pulls/${prNumber}/files?per_page=100`),
  gh(`/repos/${repoFull}/pulls/${prNumber}/commits?per_page=100`),
  readFile(new URL("../ticket.json", import.meta.url), "utf8").then(JSON.parse)
]);

// ---------------- heuristic (mirrors intentguard's MockProvider) ----------
const STOP = new Set(("the a an and or of to in on for with is are this that it as be by we when should not was were will can at from into has have had src ts js json test tests index main add fix update feat chore").split(" "));
const words = (t) => new Set(String(t).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));

const ticketWords = words(`${ticket.title} ${ticket.description}`);
const outOfScope = new Set((ticket.outOfScopeTerms ?? []).map((t) => t.toLowerCase()));
const prText = `${pr.title} ${pr.body ?? ""} ${commits.map((c) => c.commit.message.split("\n")[0]).join(" ")}`;
const prWords = words(prText);
const overlap = [...prWords].filter((w) => ticketWords.has(w) && !outOfScope.has(w));
const overlapRatio = prWords.size === 0 ? 0 : overlap.length / prWords.size;

const changed = files.map((f) => f.filename).filter((f) => !/\.md$/i.test(f));
// A file is off-topic if it hits an explicit out-of-scope term, or shares
// no vocabulary with the ticket's in-scope text.
const offTopic = changed.filter((f) => {
  const fw = [...words(f.replace(/[/._-]/g, " "))];
  if (fw.some((w) => outOfScope.has(w))) return true;
  return !fw.some((w) => ticketWords.has(w));
});
const offRatio = changed.length === 0 ? 0 : offTopic.length / changed.length;

const round = (n) => Math.min(0.99, Math.round(n * 100) / 100);
let verdict, confidence, summary, reasoning = [], risks = [], question = null;

reasoning.push(`The ticket (${ticket.key}) asks for: ${ticket.title}.`);
reasoning.push(overlap.length > 0
  ? `The PR references matching concepts: ${overlap.slice(0, 6).join(", ")}.`
  : "The PR text shares almost no vocabulary with the ticket.");
reasoning.push(`The active cycle "${ticket.cycle.name}" is focused on: ${ticket.cycle.goal}`);

if (changed.length === 0) {
  verdict = "UNCLEAR"; confidence = 0.4;
  summary = "This PR changes no source files, so alignment with the ticket cannot be assessed.";
  question = `What part of ${ticket.key} does this PR implement?`;
} else if (overlapRatio >= 0.25 && offRatio < 0.5) {
  if (offTopic.length > 0) {
    verdict = "UNCLEAR"; confidence = round(0.5 + overlapRatio * 0.25);
    summary = "This PR appears related to the ticket, but the implementation scope is broader than the ticket describes.";
    reasoning.push(`Some changed files look outside the ticket scope: ${offTopic.slice(0, 5).join(", ")}.`);
    risks.push("Changes outside the ticket scope may introduce behavior not planned for this sprint.");
    question = `Should the changes in ${offTopic.slice(0, 2).join(" and ")} be part of ${ticket.key}, or split into a separate ticket?`;
  } else {
    verdict = "ALIGNED"; confidence = round(0.7 + overlapRatio * 0.3);
    summary = "The PR scope matches the ticket and the current cycle intent. Well played.";
  }
} else if (overlap.length === 0) {
  verdict = "MISALIGNED"; confidence = round(0.6 + offRatio * 0.3);
  summary = `The PR does not implement what ${ticket.key} describes: the ticket asks for "${ticket.title}" but the changes address unrelated functionality.`;
  reasoning.push("None of the changed files or PR text relate to the ticket's stated scope.");
  risks.push("The ticket would remain unresolved even after this PR merges.");
} else {
  verdict = "UNCLEAR"; confidence = round(0.4 + overlapRatio * 0.3);
  summary = "There is partial overlap between the PR and the ticket, but not enough to confirm alignment.";
  risks.push("Partial alignment may hide scope drift.");
  question = `Can you describe how this PR fulfills ${ticket.key}?`;
}

// ---------------- render ---------------------------------------------------
const EMOJI = { ALIGNED: "✅", MISALIGNED: "❌", UNCLEAR: "❓" };
const lines = [
  MARKER, "",
  "## IntentGuard Alignment Review (playground)", "",
  `**Verdict:** ${EMOJI[verdict]} ${verdict}`,
  `**Confidence:** ${confidence.toFixed(2)}`, "",
  `**Summary:** ${summary}`, "",
  "### Reasoning", "",
  ...reasoning.map((r) => `- ${r}`)
];
if (risks.length) lines.push("", "### Risks", "", ...risks.map((r) => `- ${r}`));
if (question) lines.push("", "### Clarification needed", "", question);
lines.push(
  "", "### Sources", "",
  `- Ticket: [${ticket.key}: ${ticket.title}](../blob/main/TICKET.md)`,
  `- Cycle: ${ticket.cycle.name}`,
  "",
  "---",
  `*This is the offline heuristic engine of [IntentGuard](https://github.com/derrickchiang1024/intentguard) — the real thing reviews your PRs against actual Linear issues with an LLM verdict. ${verdict === "ALIGNED" ? "Think you can sneak scope past it? Try again 😉" : "Told you it would notice."}*`
);

const body = lines.join("\n");
await mkdir("verdict-out", { recursive: true });
await writeFile("verdict-out/comment.md", body.slice(0, 60000), "utf8");
await writeFile("verdict-out/pr-number.txt", String(prNumber), "utf8");
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `${body}\n`, "utf8");
}
console.log(`Verdict: ${verdict} (${confidence.toFixed(2)}) for PR #${prNumber}`);
