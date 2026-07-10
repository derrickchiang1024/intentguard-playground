# 🎫 PLAY-42 — Add retry handling for failed invoice payments

> This is the sprint ticket every PR in this repo is judged against.
> It plays the role of the linked Linear issue.

**Status:** In Progress · **Priority:** High · **Cycle:** Billing Reliability Sprint

## Description

When an invoice payment fails, we currently give up immediately. Add retry
handling with exponential backoff for failed invoice payment attempts.

## Acceptance criteria

- Failed invoice payment attempts are retried up to 3 times with exponential backoff
- The payment webhook handler triggers the retry policy
- Retries are logged for observability

## Out of scope

- Any changes to plan pricing or checkout
- Subscription cancellation behavior
- The marketing site
