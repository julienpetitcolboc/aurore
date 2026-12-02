# AGENTS.md

A personal health coach for one user (the owner). Apple Health data goes from an iOS app to a TypeScript server backed by PostgreSQL. Apple Health only for now.

## Architecture

pnpm monorepo, Node 24, TypeScript everywhere.

- `apps/server`: HTTP API with Hono, PostgreSQL through Drizzle (`src/db`, migrations in `drizzle/`), built with tsup.
- `apps/mobile`: Expo (React Native), iOS only, development build (`expo-dev-client`).
- `packages/shared`: types and Zod schemas shared by both (`src/health`: collected types and measurement schemas; `HealthCheck`). Consumed as TypeScript source.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm typecheck     # tsc in every package
pnpm lint          # eslint
pnpm test          # vitest in every package
pnpm build         # server bundle in apps/server/dist
pnpm check         # all of the above
pnpm --filter @aurore/server dev          # needs DATABASE_URL (see .env.example)
pnpm --filter @aurore/server db:generate  # new migration after a schema change
```

## The iOS app cannot be built by agents

Agents have no Mac, no Xcode and no Apple account: they cannot compile or run the iOS app, and CI does not build it. The owner installs it from their Mac with a free Apple account (a development build lasts 7 days and has no push notifications). Agents write and test the TypeScript logic (`src/lib`, shared code) with Vitest, and say clearly in the PR what has not been run on a device.

## Health data

No real health data is ever committed: no exports, screenshots, logs or database dumps. Tests and fixtures use synthetic values only. `export.xml`, `apple_health_export/` and `export.zip` are git-ignored; never force-add them. Never log health values.

## Conventions

- Branches: `feat/<issue>-<topic>`, `fix/<issue>-<topic>`, `chore/<issue>-<topic>`. Commits: Conventional Commits.
- Labels: `type: feature|bug|chore`, `priority: p1|p2|p3`, `status: ready|in progress|blocked`, `needs: decision`.
- PR template: Why, What changes, How to verify, Watch out for. See `CONTRIBUTING.md`.
- Tests: `*.test.ts` next to the code; `tests/acceptance/<issue>/` for acceptance tests. Never edit an existing test or a committed acceptance test; add a new one.
- A PR changes at most 400 lines, tests excluded.
- A database migration is never edited once merged; add a new one.

## Health data contract

Anything that decides what data is collected, or that sends, receives, stores or logs measurements, goes through three folders, which are protected: `packages/shared/src/health/` (collected types and measurement schemas), `apps/server/src/routes/` and the two files that attach them, `apps/server/src/app.ts` and `apps/server/src/index.ts` (routes that receive or expose measurements; storage is `apps/server/src/db/` and `apps/server/drizzle/`) and `apps/mobile/src/health/` (HealthKit reading, sending and logging). Every new type of collected data, and every sending or logging of measurements, passes through these folders. ESLint enforces this: outside these folders (and `app.ts`, `index.ts`, `db/`), `console`, `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, HTTP/network libraries and `node:*` imports are errors, so measurements are only read, sent or logged in the protected folders. Pure calculation code (scores, trends) lives outside them and can change without the owner's approval.

## Protected areas (owner approval required)

Same list as `CODEOWNERS`:

- Project files: `.github/`, `CODEOWNERS`, `AGENTS.md`, `renovate.json`, `.nvmrc`, `.npmrc`, `.gitignore`, `.env.example`, `eslint.config.mjs`, `tsconfig.base.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, every `package.json`, `vitest.config.*`, `tsup.config.ts`.
- Build and deployment: `Dockerfile*`, `docker-compose*.yml`, `app.json`, `app.config.*`, `eas.json`, `metro.config.*`, `babel.config.*`, `.easignore`, `apps/mobile/ios/`.
- Data: `apps/server/drizzle/`, `apps/server/drizzle.config.ts`, `apps/server/src/db/`, `apps/server/src/app.ts`, `apps/server/src/index.ts` and the three health folders above.
- Authentication: an `auth/` folder or any file whose name contains `auth`, `session`, `token`, `jwt`, `login` or `keychain`.

## Secrets

Never read or commit `.env`, signing keys or provisioning profiles. `.env.example` holds placeholders only.

## Merging

Once branch protection is set up on `main` (it is applied after this repository's setup PR is merged): PR required, checks `ci`, `guards` and `review` (a check run posted on the latest commit by the repository's GitHub App) must pass, and a PR touching a protected path needs the owner's approval. Squash merge only; a green PR outside protected paths merges automatically.

## Deployment

- Production: <https://aurore.sliiz.com>, on the owner's Coolify, built from the root `Dockerfile` (Node 24, server on port 3000). PostgreSQL is on Coolify too.
- `AURORE_AUTH_TOKEN` is set in Coolify from the vault and read at request time; it protects every route except `/health` and `/api/health`. It is never committed; `.env.example` keeps an empty placeholder.
- `.github/workflows/smoke.yml` runs after a successful `ci` on `main`, checks `/health` and `/api/me` with `tests/acceptance/3/prod.sh`, and opens an `incident:` issue on failure.
- Preview per PR: none. The deployment itself is done after review, not from this repository.

## Règles et application

| Règle | Ce qui l'applique |
|---|---|
| Branches `feat/`, `fix/`, `chore/` et Conventional Commits | texte |
| Labels `type:`, `priority:`, `status:`, `needs: decision` | texte |
| Modèle de PR Why / What changes / How to verify / Watch out for | texte (modèle dans `CONTRIBUTING.md`) |
| Tests à côté du code, jamais modifiés | `guards`, étape « Locked tests » |
| PR de 400 lignes maximum, tests exclus | `guards`, étape « Size » (exclut aussi `pnpm-lock.yaml`) |
| Une migration fusionnée ne s'édite jamais | `CODEOWNERS` et revue |
| Le contrat santé passe par les dossiers protégés | ESLint (`eslint.config.mjs`) et `CODEOWNERS` |
| Aucune donnée de santé réelle ni secret dans le dépôt | `.gitignore`, fixtures synthétiques et revue |
| Ne jamais journaliser de valeur de santé | texte (revue ; ESLint limite `console` aux dossiers protégés) |
| Zones protégées : approbation du propriétaire | `CODEOWNERS` et protection de branche |
| Ne jamais lire ni committer `.env` | texte (revue) |
| L'app iOS ne se construit pas par les agents | texte (la CI ne la construit pas) |
| `ci`, `guards` et `review` sont requis ; approbation du propriétaire sur zone protégée | workflows `ci` et `guards`, check run `review`, protection de branche |
| Fusion en squash uniquement | réglage du dépôt et App jstack |
| `ci` fait typecheck, lint, tests et build serveur | workflow `ci` |
| `smoke` vérifie la production après un `ci` vert sur `main` | workflow `smoke` |
| Chaque ticket ouvert porte une condition Done when vérifiable sans demander au propriétaire | templates d'issue (`.github/ISSUE_TEMPLATE/`) et suivi des issues |
