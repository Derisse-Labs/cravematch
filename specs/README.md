# Specs

Spec-driven development: every feature or behavior change starts as a spec here, is reviewed, and only then is implemented. The code follows the spec; when they disagree, fix one of them in the same change.

- Name: `NNNN-short-title.md`, numbered in order (`0001-rooms-and-matching.md`).
- Status moves `Draft` → `Approved` → `Implemented`. Update it in the PR that ships the work.
- Architecture choices belong in an ADR (`docs/adrs/`); link to it instead of repeating it.

## Template

```markdown
# NNNN. Title

- Status: Draft | Approved | Implemented
- Date: YYYY-MM-DD
- ADRs: docs/adrs/NNNN-....md

## Goal

The user problem in one or two sentences.

## Scope

In scope:
- ...

Out of scope:
- ...

## Behavior

What the user sees and what the system does, step by step. Include error cases.

## Data and API

Tables, columns, RPCs, policies or payloads this adds or changes.

## Acceptance criteria

- [ ] Testable statement
- [ ] Testable statement

## Open questions

- ...
```
