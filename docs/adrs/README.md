# Architecture Decision Records

One file per decision that is hard to reverse or that a future reader would ask "why?" about: stack, hosting, data model, auth, sync, security.

- Name: `NNNN-short-title.md`, numbered in order (`0001-use-vite-instead-of-nextjs.md`).
- Never rewrite an accepted ADR. To change a decision, write a new ADR and set the old one's status to `Superseded by NNNN`.
- Link the ADRs a spec relies on from that spec.

## Template

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN | Deprecated
- Date: YYYY-MM-DD

## Context

What forces the decision: the problem, the constraints, what we know.

## Decision

What we will do, stated plainly.

## Options considered

- Option A: why not
- Option B: why not

## Consequences

What becomes easier, what becomes harder, what we must now do.
```
