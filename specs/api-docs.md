# API Documentation

## Goal

Provide clear, interactive documentation for Mediateka's existing API so users can understand its current behavior and try requests, including authenticated requests, from Swagger UI.

## Done when…

- The existing API routes and their current behavior are documented in `docs/openapi.yaml` using the OpenAPI format.
- API documentation is updated alongside the code whenever an endpoint changes.
- The documentation covers registration and login with email and password, session-cookie authentication, and creating, listing, updating, and deleting a user's media records.
- The documentation describes the media record fields and the media types and statuses supported by the product, along with the existing status filtering and pagination behavior.
- The documentation describes all error responses returned by the endpoints.
- Swagger UI is available at `/docs`.
- A user can sign in as the demo user through the login endpoint from Swagger UI and then execute requests from that page.
- The demo user can use the same create, list, update, and delete behavior as any other user.
- Logging out without a valid session is treated as successful and returns `204`.
- Requests with a missing, invalid, or expired session receive the same `401 Unauthorized` response.
- Looking up a media record returns the same `404` response when the record does not exist and when it belongs to another user.
- Completion dates follow the current behavior: the date is set when an item first becomes completed, retained while it remains completed, and cleared when its status changes away from completed.
- Documentation covers only existing routes and current behavior; it does not describe planned filtering or sorting features or deployment instructions.

## Edge cases

- A request to log out with no valid session still succeeds with `204`.
- Missing, invalid, and expired sessions all receive the same `401 Unauthorized` response.
- A media record that is absent and one owned by another user both produce the same `404` response.
- The demo user's records are mutable through ordinary create, list, update, and delete requests.
- A completion date is preserved during updates that leave the item completed, and cleared when the item leaves that status.

## Out of scope

- Documentation for future filtering or sorting features.
- Deployment instructions.
- Additional behavior for repeated readings or playthroughs, or tracking seasons; the product requirements specify no additional behavior for these. The current record represents a single item, and any future requirements are tracked in `PRD.md`.
- Authentication or session features beyond the existing behavior, such as password recovery or logging out all devices.

## Decisions

- The error contract is the one recorded in `docs/openapi.yaml`, which lists the error responses of each endpoint. Validation errors (`400`) return `message` and `errors`, where `errors` maps each field to a list of messages. The other documented errors (`401`, `404`, `409`, `500`) return only `message`.
- The demo user is `demo@example.com` with the password `password123`. The account is created by the database seed (`prisma/seed.ts`). Users find the credentials in `README.md` and in the API description and the login endpoint in `docs/openapi.yaml`.
