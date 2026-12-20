# AGENTS.md

Agent entry point for Ryutility. Repo rules and commands are in [CLAUDE.md](CLAUDE.md). This is a public repo: no internal notes, personal data or secrets.

- Project state: [STATUS.md](STATUS.md). Decisions: [DECISIONS.md](DECISIONS.md).
- Rules shared across Jiman's projects, and agent-neutral skills, are in his private `agentos` repo (on his Mac: `~/workspace/agentos`): `AGENTS.md` and `skills/README.md` there. For anything about this repo, CLAUDE.md and this file win.
- When you finish a session that changed code or docs, run the `session-log` skill: `~/workspace/agentos/skills/session-log/scripts/session-log.sh -a <agent> --done "..." --next "..." [--decision "..."]`. Cloud sessions without agentos update STATUS.md and DECISIONS.md by hand.
