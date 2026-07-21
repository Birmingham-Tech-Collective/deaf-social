# Social event scraping (AI-generated event payloads)

Generates draft event payloads from external event listing pages, for review before
they're ever sent to the real `POST /events` API. Nothing in this directory writes to
the database or calls the API — it only produces JSON files for a human to review.

## How it works

1. `sources.json` lists the pages to check (name, platform, url). Add or remove
   entries here — no code changes needed.
2. The `scrape-deaf-events` skill (`.claude/skills/scrape-deaf-events/SKILL.md`) reads
   `sources.json`, fetches each page, finds individual event listings, and extracts
   structured event data.
3. One JSON file per newly-found event is written to `pending/`. Dedup is by the
   event's source URL: if a file with that `_meta.sourceUrl` already exists anywhere
   under `pending/`, it's skipped.
4. A weekly routine runs the skill automatically and commits any new files.

## Payload shape

Each file in `pending/` mirrors `CreateEvent.CreateEventRequest`
(`src/DeafSocial.Backend/DeafSocial.Application/Events/CreateEvent.cs`) plus a
`_meta` block that isn't part of the real request yet:

```json
{
  "title": "BSL Coffee Morning",
  "description": "Drop-in social morning with BSL interpreters present.",
  "startAtUtc": "2026-08-02T10:00:00Z",
  "duration": "02:00:00",
  "maxCapacity": null,
  "tags": ["social", "bsl"],
  "accessibilityInformation": "BSL interpreters present. Step-free access.",
  "location": {
    "locationType": "InPerson",
    "locationName": "Action Deafness, Leicester",
    "locationDescription": null,
    "placeId": null,
    "onlineUrl": null,
    "postcode": null,
    "latitude": null,
    "longitude": null
  },
  "timezone": "Europe/London",
  "videoUrl": null,
  "_meta": {
    "sourceUrl": "https://actiondeafness.org.uk/en/events/bsl-coffee-morning",
    "sourcePlatform": "website",
    "extractedAtUtc": "2026-07-21T12:00:00Z",
    "confidence": 0.9,
    "notes": "Date/time inferred from page copy; no explicit end time given so duration defaulted to 2h."
  }
}
```

`_meta` fields (`sourceUrl`, `sourcePlatform`, confidence, etc.) aren't columns on
`Event` yet — that requires the schema migration discussed separately (adding
`SourceUrl`, `SourcePlatform`, `IsAiDetected`, `AiConfidenceScore`) before any of this
can be POSTed to the real API. Until then, this directory is a review-only staging
area.

## Reviewing / promoting a payload

Nothing here is automatic. To act on a generated file, a human reviews it, and only
once the API integration is built does anything get submitted for real. Rejected or
already-imported files should be moved out of `pending/` (e.g. to `rejected/` or
`imported/`) so they don't get regenerated.
