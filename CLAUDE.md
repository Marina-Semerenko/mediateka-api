# Project Guide

## What this project is

A private, per-user REST API for tracking books, movies, series, and games. It uses Node.js 24+, TypeScript, Express 5, Prisma 7, SQLite, and Zod 4. There is no frontend. The server entry point is `src/server.ts`; Express middleware and routers are assembled in `src/app.ts`.

Request flow: middleware → router and validation → controller → service → Prisma/SQLite → JSON response. Keep HTTP concerns in controllers, business/data operations in services, and request contracts in the existing Zod schemas.

## Reuse existing validation and helpers

Do not create duplicate schemas or helpers for behavior already provided here:

- Auth request bodies: `registerSchema` and `loginSchema` in `src/auth/auth.schema.ts`. They normalize emails to lowercase and reject unknown keys.
- Media request validation: `mediaTypeSchema`, `mediaStatusSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, and `mediaIdParamsSchema` in `src/media/media.schema.ts`. Reuse their inferred input types too.
- Route validation: use `validate(...)` from `src/middleware/validate.ts`; validated query/params are exposed via `res.locals`.
- Authenticated user access: use `authenticate` and `getAuthUser` from `src/middleware/authenticate.ts`; do not reimplement session lookup or trust a user ID supplied by the request.
- Completion-state rules: use `applyCompletionRule` in `src/media/completion-rule.ts` when creating/updating media. It is the shared source of truth for status, rating, and completion date behavior.
- Session token storage: use `hashToken` from `src/helpers/hash-token.ts`, not raw session tokens.
- Errors: follow the existing HTTP error and centralized error-handler pattern in `src/middleware/error-handler.ts`; Zod validation errors are translated there.

Media services must keep reads and writes scoped to the authenticated user's ID (`src/media/media.service.ts`). The product has no shared lists or public profiles.

## Run and verify

Prerequisite: Node.js 24 or later and installed dependencies. Start the local API with `npm run dev` (documented in `README.md`); it reads `.env` and defaults to port 3000.

These read-only checks were run successfully in this workspace:

- `npm run lint` — ESLint; completed with exit code 0.
- `npm run typecheck` — TypeScript check (`tsc`, `noEmit` is enabled); completed with exit code 0.
- `npm run format:check` — Prettier check; completed with exit code 0 (all matched files formatted).

`npm test` was not run. The Vitest global setup removes `test.db` and runs `prisma migrate deploy` against it (`vitest.global-setup.ts:4-11`), so it changes a database. Do not run it without explicit authorization and a suitable disposable test database. Do not run `npm run setup`, `npm run db:reset`, migrations, seed scripts, or formatting-write commands as routine checks: they install/generate files, alter databases, or rewrite files. `npm run db:reset` explicitly deletes and recreates the development database (`package.json:37-44`, `README.md:20-28`).

## Traps and invariants

- A media rating is an integer from 1 to 5 at schema level, but it is permitted only when the resulting status is `completed` (`src/media/media.schema.ts:9-16`, `src/media/completion-rule.ts:20-43`). Keep both layers consistent.
- `applyCompletionRule` sets `completedAt` when an item first becomes completed, preserves the existing date while it remains completed, and clears both rating and date when leaving completed (`src/media/completion-rule.ts:22-43`). The product owner has not yet specified any additional date policy; do not invent one.
- List pagination defaults to page 1 and 20 items, with `perPage` capped at 100; do not silently change the API contract (`src/media/media.schema.ts:31-35`).
- Authentication is cookie/session based. Never use a caller-supplied user ID to select another user's media (`src/middleware/authenticate.ts:19-47`, `src/media/media.service.ts:42-75`).
- `npm run dev` expects the configured `.env`; do not expose credentials in code or documentation.
- The repository contains tests under `src/`, but running them currently removes/recreates `test.db` through the global setup. Treat tests as database-mutating until that setup is changed or an isolated disposable environment is authorized.

## Docs

Read `PRD.md` when changing or reviewing user-visible behavior, media lifecycle rules, privacy/ownership, or authentication scope; it records the product decisions and unresolved product questions.

Read `ROADMAP.md` when choosing or starting a planned task.

Read the relevant feature specification in `specs/` before implementing or changing that feature. `docs/openapi.yaml` is the API contract and must match the code in the same change. Update it whenever you add, remove, or change a route, a query/path/body parameter, an allowed value or default, a response field, a status code, or an error response. This includes changes made only in a Zod schema in `src/**/*.schema.ts`, the service, or the error handler, because they change what clients see. Before you finish, check that the endpoint's parameters, responses, and descriptions in the file still match the code, and mention in your report that you updated it (or why no update was needed).
