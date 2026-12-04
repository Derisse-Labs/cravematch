# CraveMatch

@agents.md

## Claude Code notes
- `agents.md` is the source of truth for project rules; update it there, not here.
- This project uses spec-driven development: before writing code for a feature or behavior change, check `specs/` for an approved spec. If there is none, draft one from the template and ask for approval first.
- Architecture decisions go in `docs/adrs/` as new numbered ADRs.
- Verify with `pnpm build` before calling a change done.
- After any merge to `main`: `git checkout main && git pull` so the `post-merge` hook cleans up merged branches and worktrees (see "After a merge to main" in `agents.md`).
- The VPS is reached through the user's `vps` shell alias (the address is kept out of this public repo). Deploy steps: `docs/deploy.md`. Back up any file there before changing it.
