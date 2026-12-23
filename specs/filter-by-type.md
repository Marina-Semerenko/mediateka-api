# Filter Media List by Type

## Goal

Let a user narrow their own media list to one media type, so they can see, for example, only their books or only their games.

## Done when…

- The media list accepts an optional `type` query parameter. Allowed values are `book`, `movie`, `series`, and `game`.
- With `type` given, the list returns only items of that type.
- When `type` is not given, the list works as before and returns items of all types.
- Only one type can be given per request.
- `type` works with the existing `status` filter. An item must match both: `?type=book&status=completed` returns only completed books.
- `type` works with sorting. `sortBy=rating` and `order` apply to the filtered items. Without `sortBy`, the filtered list keeps the current order: newest items first.
- Pagination applies after filtering and sorting. `totalItems` and `totalPages` count only the items that match the filters.
- The list still returns only the authenticated user's own items.
- A request with an unknown `type` value (for example `?type=music`) is rejected with `400`.
- `type` is case-sensitive. Other casing (for example `?type=Book`) is rejected with `400`.
- An empty value (`?type=`) is rejected with `400`.
- A repeated parameter (for example `?type=book&type=movie` or `?type=book&type=book`) is rejected with `400`.
- All new `400` responses use the project's standard validation error format.
- The new parameter is documented in `docs/openapi.yaml`, including the `400` cases.

## Edge cases

- When no items match the filters, the response is `200` with an empty `items` list, and `totalItems` and `totalPages` are `0`. It is not an error.
- When the requested page is past the last page, the response is `200` with an empty `items` list. `totalItems` and `totalPages` still show the real totals for the filtered list.

## Out of scope

- Selecting several types in one request.
- Excluding a type, such as "everything except games".
- New media types beyond `book`, `movie`, `series`, and `game`.
- Filtering by other fields, such as title, rating, or date.
- Sorting by type.
- Item counts per type in the response.
- Changes to the response format, pagination defaults, rating rules, or completion-state rules.
- Changes to the behavior of the `status` filter.

## Decisions

- `PRD.md` says that no additional filtering is currently required. This conflicts with the roadmap task. `ROADMAP.md` takes priority, as it did for sorting by rating. `PRD.md` will be updated after this feature is done.
