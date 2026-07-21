---
name: scrape-deaf-events
description: Scrape the configured external event listing pages (e.g. BID, Action Deafness) and generate draft Deaf Social event JSON payloads for review. Use when asked to check for new deaf community events, run the weekly event scrape, or pick up new events from the monitored sites.
---

Generate draft event payloads from the external sites listed in
`automation/social-events/sources.json`. This skill only writes JSON files for human
review — it never calls the Deaf Social API and never touches the database.

## Steps

1. Read `automation/social-events/sources.json` for the list of `{ name, platform, url }`
   sources to check.

2. Build the dedup set: read every `_meta.sourceUrl` already present in any `.json`
   file under `automation/social-events/pending/` (and `imported/`, `rejected/` if
   those directories exist). Any event whose detail-page URL is already in this set
   has been seen before — skip it.

3. For each source, fetch the listing page (`WebFetch`, or an MCP fetch tool if
   `WebFetch` is blocked by network policy — check `curl -sS "$HTTPS_PROXY/__agentproxy/status"`
   for `recentRelayFailures` if a fetch returns 403 with no page content, since that
   indicates the environment's outbound network policy is blocking the host rather
   than the site itself). Identify each individual event listed and its detail-page
   URL if there is one.

4. For each event not already in the dedup set, fetch its detail page (if separate
   from the listing) and extract:
   - `title` — required
   - `description` — a short plain-text summary
   - `startAtUtc` — the event's start date/time converted to UTC ISO-8601. The source
     sites are UK organisations, so assume `Europe/London` local time unless stated
     otherwise, and convert to UTC accounting for BST/GMT on that date.
   - `duration` — `"hh:mm:ss"` format. If no end time is given, default to `"02:00:00"`
     and say so in `_meta.notes`.
   - `maxCapacity` — `null` unless a capacity/limit is explicitly stated.
   - `tags` — short lowercase keywords (e.g. `["social", "bsl", "workshop"]`).
   - `accessibilityInformation` — required string (use `""` if the page states nothing,
     but prefer to note whatever access info is present: BSL interpreters, captioning,
     hearing loop, step-free access, etc. — this is the whole point of the field for
     this platform).
   - `location` — an object matching `CreateEvent.LocationRequest`:
     `locationType` (`"InPerson"` or `"Online"`), `locationName`, `locationDescription`,
     `placeId` (always `null` — not looked up here), `onlineUrl` (only for online
     events), `postcode`, `latitude`/`longitude` (`null` unless explicitly geocoded —
     do not guess coordinates).
   - `timezone` — `"Europe/London"` unless the source clearly indicates otherwise.
   - `videoUrl` — `null` unless the page links a YouTube/Instagram/Facebook video.

5. Skip anything that isn't really a scheduled event (e.g. a generic "get in touch"
   page, a past event, a recurring-service page with no date). If a page is ambiguous,
   still generate the payload but set `_meta.confidence` low (e.g. `0.4`) and explain
   the ambiguity in `_meta.notes` — do not silently drop uncertain cases.

6. Write one file per new event to
   `automation/social-events/pending/{source-slug}--{event-slug}.json`, where
   `source-slug` is a short slug of the source name (e.g. `bid-org-uk`,
   `actiondeafness-org-uk`) and `event-slug` is a short slug of the event title.
   Use the exact JSON shape documented in `automation/social-events/README.md`,
   including the `_meta` block:
   ```json
   {
     "sourceUrl": "<the event's own detail-page URL>",
     "sourcePlatform": "<platform from sources.json>",
     "extractedAtUtc": "<now, ISO-8601 UTC>",
     "confidence": <0.0-1.0>,
     "notes": "<anything a reviewer should know: assumptions made, missing fields, ambiguity>"
   }
   ```

7. When done, report a short summary: how many sources were checked, how many events
   were found total, how many were new vs already-seen, and the filenames written.
   Do not report success for a source that failed to fetch — say so explicitly and
   name the source.

## Committing

If run as part of the weekly routine (or otherwise asked to commit), stage only the
new files under `automation/social-events/pending/` and commit with a message like
`Add N draft event(s) from weekly scrape` — do not amend, do not touch unrelated
files, and follow the repo's normal git push guidance (push to the current branch).
If run as an ad-hoc check, leave the files uncommitted unless asked to commit them.
