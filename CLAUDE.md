## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for JohanCamachoDevsec/support-tickets, using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Conventions

- Commits: English, short, Conventional Commits style (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`). One logical change per commit.
- One branch + PR per issue; reference it with `Closes #N`. Never commit directly to `master`.
- Validation: Zod only (no class-validator / class-transformer).
- Controllers: plain exported functions, not classes.
