# 0010. Clean up merged branches and worktrees with a post-merge hook

- Status: Accepted
- Date: 2026-12-04

## Context

Agents work on feature branches, often in separate git worktrees. After pull requests are merged on GitHub, the local branches and worktrees stay behind and pile up. GitHub merges in three ways (merge commit, squash, rebase), and `git branch --merged` only recognises the first.

## Decision

- A `post-merge` hook in `.githooks/` runs when `main` is updated by `git pull` or `git merge` while on `main`. It deletes local branches whose work is already in `main` and removes worktrees that have them checked out.
- It recognises all three merge styles, and never deletes a branch with no commits of its own, an unmerged branch, or a worktree with uncommitted files. It prints what it kept.
- Every agent runs `git checkout main && git pull` after a merge (`agents.md`). Each clone turns the hook on once with `git config core.hooksPath .githooks`.

## Options considered

- Delete by hand: forgotten, and easy to delete the wrong branch.
- Delete branches whose remote is gone: a remote branch can be deleted without being merged.
- A script run on demand: works, but nobody remembers to run it; the hook runs on the pull every agent already does.

## Consequences

- Local clones stay down to `main` plus work in progress.
- Merging on GitHub alone does not clean up; the pull does.
- Remote branches are untouched; GitHub's "delete branch after merge" setting covers them.
- `core.hooksPath` is per clone, so a new clone does nothing until it is set.
