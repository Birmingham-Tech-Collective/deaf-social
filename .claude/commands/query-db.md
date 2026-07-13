Query the Neon database for deaf-social. Use the Neon MCP tools as follows:

## Setup

Before calling any Neon tool, load it with ToolSearch:
```
ToolSearch: "select:mcp__neon__run_sql"
```

**Project ID:** `noisy-pine-78119360`
**Region:** `aws-eu-west-2`
**Postgres version:** 17

## Running SQL

Use `mcp__neon__run_sql` with this shape — always pass `params` as an object:

```json
{
  "params": {
    "projectId": "noisy-pine-78119360",
    "sql": "SELECT * FROM users LIMIT 5;"
  }
}
```

## Key tables

| Table | Description |
|---|---|
| `users` | Registered users (id, email, name, cognito_sub, display_name, is_active, created_utc) |
| `events` | Events (id, title, description, location, starts_utc, ends_utc, organiser_id, is_cancelled) |
| `event_images` | Images per event (id, event_id, object_key, url, file_name, is_cover, sort_order) |
| `event_bookings` | User bookings (id, event_id, user_id, created_utc) |
| `guest_bookings` | Anonymous bookings (id, event_id, email, name, created_utc) |
| `pending_image_uploads` | In-flight presigned upload records |
| `__EFMigrationsHistory` | EF Core migration history |

Table names are **lowercase with underscores** — do not quote them with `"PascalCase"`.

## Listing tables

```
mcp__neon__get_database_tables: { "params": { "projectId": "noisy-pine-78119360" } }
```

## Other useful tools (load each with ToolSearch before use)

- `mcp__neon__list_projects` — list all projects
- `mcp__neon__run_sql_transaction` — run multiple statements atomically
- `mcp__neon__describe_table_schema` — inspect columns for a table
- `mcp__neon__list_slow_queries` — find slow queries

## Notes

- S3 image URLs follow the pattern: `https://deaf-social-dev-media.s3.eu-west-2.amazonaws.com/events/{event_id}/{hash}-{filename}`
- `is_cover = true` + `sort_order = 0` identifies the cover image for an event
- All timestamps are stored as UTC
