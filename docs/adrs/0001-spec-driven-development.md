# 0001. Spec-driven development, with ADRs for decisions

- Status: Accepted
- Date: 2026-12-04

## Context

CraveMatch began as a hackathon project and was then rebuilt in one long session, with several AI agents doing much of the work. Decisions and intended behavior lived in chat history, which the next agent or person cannot see.

## Decision

- Every feature or behavior change starts as a spec in `specs/`, is approved, and only then is built.
- Every decision that is hard to reverse is recorded as an ADR in `docs/adrs/`. Accepted ADRs are never rewritten; a new ADR supersedes them.
- `agents.md` holds the working rules for agents and people; `CLAUDE.md` loads it.

## Options considered

- Keep decisions in chat or pull request descriptions: lost between sessions, and agents do not read old PRs.
- A single design document: grows stale, and does not show when or why a decision changed.

## Consequences

- Small changes take one extra step: the spec.
- A new agent can learn the project from `agents.md`, `specs/` and `docs/adrs/` alone.
- Specs and code must be kept in agreement in the same change.
