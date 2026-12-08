# Contributing to MRM_Outreach_AI

## Branch Strategy

- `main` is protected — never push directly to `main`.
- Do all work on focused feature/fix branches created from `main`:
  - `feat/<short-topic>`
  - `fix/<short-topic>`
  - `sec/<short-topic>`
  - `chore/<short-topic>`
- Open **one pull request per task** using the repository PR template (`.github/pull_request_template.md`).
- All CI checks (lint, type-check, unit tests, Prisma validate, dependency audit, secret scan) must pass before merge.

## Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <imperative summary>
```

**Allowed types:** `feat`, `fix`, `sec`, `refactor`, `test`, `docs`, `chore`, `ci`  
**Common scopes:** `backend`, `frontend`, `worker`, `database`, `shared`, `infra`, `security`

Examples:
- `feat(backend): add request-id middleware and redacted pino logger`
- `sec(worker): add pinned-ip SSRF fetcher with robots.txt enforcement`
- `fix(frontend): prevent horizontal overflow on 360px viewport`
- `ci(repo): add GitHub Actions workflow and Dependabot config`

## Security & Quality Rules

- Never commit `.env` files, private keys, or real credentials.
- Never place secrets in `NEXT_PUBLIC_*` variables.
- Every task PR must include the Security & Quality Checklist table citing exact file paths, tests, or command output.
