## Summary

<!-- Concise summary of what this PR changes and why -->

## Requirement IDs

<!-- Reference SRS / Proposal v1.1 / Architecture requirement IDs, e.g. FR-01, NFR-04 -->
- 

## Security & Quality Checklist IDs Touched

| Checklist ID | Status (`Pass` / `Partial` / `Fail` / `Not applicable`) | Evidence (file path, test, or command) |
|---|---|---|
| | | |

## Test Evidence

<!-- Paste exact commands run and pass/fail summaries (never print secret values) -->
- [ ] `npm.cmd run lint`
- [ ] `npm.cmd run typecheck`
- [ ] `npm.cmd --workspace=apps/api run test`
- [ ] `npm.cmd --workspace=apps/web run test`
- [ ] `.\apps\worker\.venv\Scripts\python.exe -m pytest apps/worker/tests`
- [ ] `npm.cmd run db:validate`

## Screenshots / Response Captures

<!-- Attach UI screenshots (desktop + 360px mobile) or curl/Invoke-WebRequest header captures if applicable -->
