# AGENTS.md

Agent entry point for Ryutility. Repo rules and commands are in [CLAUDE.md](CLAUDE.md). This is a public repo: no internal notes, monetization or ad-review playbooks, traffic/revenue figures, personal data, or secrets. Keep docs, tests, commit messages, and PR descriptions strictly focused on public code, content quality, and technical SEO.

- Project state: [STATUS.md](STATUS.md). Decisions: [DECISIONS.md](DECISIONS.md).

## Picking up and handing off work

- Start: `git pull --no-rebase --ff-only` (skip on a fresh clone), read `STATUS.md` and `DECISIONS.md`, then check open PRs. If the work you are picking up is in one, continue on that branch.
- Finish: update `STATUS.md` (now, next, date), commit it with the work, then push a branch and open a draft PR (`master` deploys). What isn't pushed doesn't exist for the next agent.
- With two or more open PRs, only one of them edits `STATUS.md`; the others put the next step in the PR body.
- Add each new decision, including ones made in chat, as one line at the end of `DECISIONS.md`. Other tools can't see chat memory.
- When you delegate, tell the sub-agent to read this file and `STATUS.md` first. Only the delegating agent edits `STATUS.md`.
