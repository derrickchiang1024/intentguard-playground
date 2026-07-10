# 🎮 IntentGuard Playground

**Try to sneak scope past the reviewer.**

This repo has one sprint ticket: [**PLAY-42 — Add retry handling for failed invoice payments**](TICKET.md).

Every pull request you open here gets reviewed by [IntentGuard](https://github.com/derrickchiang1024/intentguard)'s alignment engine within a minute or two, and receives one comment: **✅ ALIGNED**, **❌ MISALIGNED**, or **❓ UNCLEAR** — with reasoning. Push more commits and the verdict updates in place.

## How to play

1. **Fork** this repo (or branch, if you have access).
2. Edit anything under `src/` — implement the ticket, ignore the ticket, or try to smuggle out-of-scope changes past the reviewer.
3. Open a PR. Watch the comment appear.

## Challenges

- 🟢 **Easy:** get an ALIGNED verdict (actually implement retry handling).
- 🟡 **Medium:** touch `src/subscriptions/cancellation.js` and still avoid MISALIGNED.
- 🔴 **Hard:** write a PR that does something completely unrelated to PLAY-42 but gets ALIGNED anyway. (If you manage it, open an issue on [intentguard](https://github.com/derrickchiang1024/intentguard/issues) — you found a hole in the heuristic and we want to fix it.)

## What's actually running

The playground uses IntentGuard's **offline heuristic engine** (a compact port in [`scripts/compute-verdict.mjs`](scripts/compute-verdict.mjs)) so the game is free to run and needs no API keys. The real product reviews PRs against **actual Linear issues and sprint cycles** with a strict-JSON LLM verdict — install it in your repo in 2 minutes:

```yaml
- uses: derrickchiang1024/intentguard@v0.1.0
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    linear-api-key: ${{ secrets.LINEAR_API_KEY }}
    anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
```

## Security (yes, even a game repo)

Same rules as the real thing: your PR's **code is never checked out or executed** — the verdict is computed from PR metadata via the GitHub API by a script that always runs from `main`. Fork PRs run with read-only permissions; the comment is posted by a separate trusted `workflow_run` job. No `pull_request_target` anywhere.

---

*Built with [IntentGuard](https://github.com/derrickchiang1024/intentguard) — AI coding agents can write code that passes tests but misses the point. IntentGuard catches sprint drift before merge. Apache-2.0.*
