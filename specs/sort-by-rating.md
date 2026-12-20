# Sort Media List by Rating

## Goal

Let a user order their own media list by rating, so they can see their best-rated or worst-rated items first.

## Done when…

- The media list accepts an optional `sortBy` query parameter. The only allowed value is `rating`.
- The media list accepts an optional `order` query parameter. Allowed values are `asc` and `desc`. When `sortBy` is given and `order` is not, the order is `desc`.
- With `sortBy=rating` and `order=desc`, items with higher ratings come first.
- With `sortBy=rating` and `order=asc`, items with lower ratings come first.
- Items without a rating always come last, for both `asc` and `desc`.
- Items with the same rating, and items without a rating, are ordered newest first (`createdAt` descending, then `id` descending). This is the same as the order without sorting.
- When `sortBy` is not given, the list keeps its current order: newest items first.
- Sorting works with the existing `status` filter. Filter and sort apply independently, and pagination applies after both. `?status=planned&sortBy=rating` is a valid request and returns no error.
- Sorting does not change the response format, the pagination defaults (page 1, 20 items per page, `perPage` at most 100), or the rating rules (a rating is a whole number from 1 to 5 and exists only on completed items).
- The list still returns only the authenticated user's own items.
- A request with `order` but without `sortBy` is rejected with `400`.
- A request with a `sortBy` value other than `rating` is rejected with `400`.
- A request with an `order` value other than `asc` or `desc` is rejected with `400`.
- `sortBy` and `order` are case-sensitive. Only the exact values `rating`, `asc`, and `desc` are accepted. Other casing (for example `Rating` or `ASC`) is rejected with `400`.
- An empty value (`?sortBy=` or `?order=`) is rejected with `400`.
- A repeated parameter (for example `?sortBy=rating&sortBy=rating`) is rejected with `400`.
- All new `400` responses use the project's standard validation error format.
- The new parameters are documented in `docs/openapi.yaml`, including the `400` cases.

## Edge cases

- Most items have no rating, because only completed items can have one. With `status=planned` or `status=in progress`, no item has a rating, so the list keeps its current order.
- `order` without `sortBy` is an error. It is not ignored.
- Items that have no rating stay at the end for both sort directions. `asc` does not move them to the start.

## Out of scope

- Sorting by any field other than rating, such as title, date, or type.
- Filtering by media type. This is a separate roadmap task.
- Changes to the response format, pagination, or default values.
- Changes to the rating rules or the completion-state rules.

## Decisions

- `PRD.md` says that no additional sorting is currently required. This conflicts with the roadmap task. `ROADMAP.md` takes priority. `PRD.md` will be updated after this feature is done.
