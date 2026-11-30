# Contributing

## Branches

`feat/<issue>-<topic>`, `fix/<issue>-<topic>`, `chore/<issue>-<topic>`. Nothing is pushed to `main` directly.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`.

## Labels

- `type: feature`, `type: bug`, `type: chore`
- `priority: p1`, `priority: p2`, `priority: p3`
- `status: ready`, `status: in progress`, `status: blocked`
- `needs: decision`

## Pull requests

1. Open an issue (feature or bug template) and describe acceptance criteria.
2. Branch, commit, open a PR with the template: Why, What changes, How to verify, Watch out for.
3. Checks must be green: `ci` (typecheck, lint, tests, server build), `guards` (size, locked tests, conflict markers), `review` (review verdict on the latest commit).
4. A PR touching a path listed in `CODEOWNERS` also needs the owner's approval (code owner review).
5. A green PR merges automatically (squash) once the required checks pass and, for protected paths, the owner approved.
6. Keep a PR under 400 changed lines, tests excluded. Add tests; never edit existing ones.

## Local checks

```bash
pnpm install --frozen-lockfile && pnpm check
```
