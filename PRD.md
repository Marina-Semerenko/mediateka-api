# Product Requirements Document

## Product and audience

Mediateka is a local REST API for one person to keep a personal list of books, movies, series, and games. Each account is private: a user can access only their own records; users do not see one another's entries. The project currently has no frontend and is intended to run locally.

## Core functionality

- Register and log in using email and password; authenticated requests use a session cookie.
- Create, list, update, and delete a user's media records.
- A record has a title, media type, status, optional rating, and completion date.
- List records with optional filtering by type and status, optional sorting by rating, and pagination.
- Media types: book, movie, series, game. Statuses: planned, in progress, completed.

## Product rules confirmed by the product owner

- Each account represents one person and owns a private list; there are no shared lists or public profiles.
- Ratings are whole numbers from 1 through 5, and exist only for completed items.
- No additional behavior is currently required for repeat readings/playthroughs or tracking seasons.
- No additional authentication/session features are currently required (for example, password recovery or logging out all devices).
- No additional search, filtering, or sorting features are currently required beyond the behavior already present in the API. Filtering by type and status and sorting by rating are present (see the list query rules below); filtering or sorting by other fields is not required.
- The product runs locally; no other special data-retention or deletion rules were specified.

## Open product questions

- What should the completion date mean and how should users control it? The current code assigns it when an item first becomes completed, preserves it while the item stays completed, and clears it when status changes away from completed. The product owner has not confirmed whether this is the intended date policy.
- Are any future requirements needed for multiple completions of the same work or per-season tracking? No additional rules were specified; current record shape represents a single item.

## Business rules present in the code

The following are implementation rules observed in code, not additional product decisions unless explicitly confirmed above:

- Auth email is validated and normalized to lowercase; registration requires a password of at least 8 characters, login requires a non-empty password, and unknown body fields are rejected: `src/auth/auth.schema.ts:3-13`.
- Media titles are trimmed and must contain 1–100 characters. Type and status are enums. New records default to `planned`. Rating must be an integer from 1 to 5: `src/media/media.schema.ts:4-16`.
- Updates must contain at least one recognized field; the strict object rejects unknown keys: `src/media/media.schema.ts:18-29`.
- A rating is rejected unless the resulting status is `completed`; a non-completed result clears rating and completion date. When transitioning to completed, completion date is set to the supplied current time; if already completed, the existing date is preserved: `src/media/completion-rule.ts:20-43`.
- List query supports an optional status filter; page defaults to 1, `perPage` defaults to 20 and is limited to 1–100: `src/media/media.schema.ts:31-45`.
- List query supports an optional filter by one media type, which can be combined with the status filter, sorting and pagination; totals count only matching items. Unknown values, other letter case, and empty or repeated values return `400`: `src/media/media.schema.ts:31-45`, `src/media/media.service.ts:46-74`. Behavior is specified in `specs/filter-by-type.md`.
- List query supports optional `sortBy=rating` and `order=asc|desc` (`desc` by default when `sortBy` is set). Items without a rating always come last; ties and unrated items stay newest first (`createdAt` descending, then `id` descending). Without `sortBy` the list is newest first. `order` without `sortBy`, other values or letter case, and empty or repeated values return `400`: `src/media/media.schema.ts:31-44`, `src/media/media.service.ts:44-60`. Behavior is specified in `specs/sort-by-rating.md`.
- Media IDs are coerced to positive integers no greater than 2,147,483,647: `src/media/media.schema.ts:46-48`.
- Media operations are scoped to the authenticated user's ID in the service layer: `src/media/media.service.ts:44-83`. Auth middleware resolves a session cookie and places the authenticated identity in request context: `src/middleware/authenticate.ts:19-47`.
- Session tokens are hashed before persistence: `src/helpers/hash-token.ts:3-5`.
- Deleting a user cascades to associated sessions and media items: `prisma/schema.prisma:33-53`.
