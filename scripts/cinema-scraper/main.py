#!/usr/bin/env python3
"""
Cinema Subtitled Screening Scraper — Deaf Social

Scrapes subtitled showings from yourlocalcinema.com, deduplicates against
existing events via the Deaf Social API, posts new ones, and writes a JSON
report flagging anything that needs human review.

Required environment variables:
  DEAF_SOCIAL_API_BASE_URL   API Gateway base URL (no trailing slash)
  COGNITO_USER_POOL_ID       e.g. eu-west-2_WrkaIbGZT
  COGNITO_BOT_CLIENT_ID      cinema-bot Cognito app client ID
  COGNITO_BOT_EMAIL          bot user email
  COGNITO_BOT_PASSWORD       bot user password

Optional:
  DRY_RUN                    set to 'true' to scrape without posting (default: false)
  AWS_REGION                 defaults to eu-west-2
"""
from __future__ import annotations

import json
import logging
import os
import sys
from datetime import datetime, timedelta, timezone
from typing import List, Tuple

from api_client import DeafSocialClient
from auth import get_access_token
from scraper import ScrapedShowing, scrape_subtitled_showings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)-8s %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%SZ",
)
logger = logging.getLogger(__name__)

REPORT_PATH = "cinema-scraper-report.json"


def main() -> int:
    api_url = os.environ["DEAF_SOCIAL_API_BASE_URL"]
    dry_run = os.environ.get("DRY_RUN", "false").lower() in ("1", "true", "yes")

    logger.info("Cinema subtitled scraper starting (dry_run=%s)", dry_run)

    # ── 1. Scrape ────────────────────────────────────────────────────────────
    logger.info("Scraping yourlocalcinema.com for subtitled showings…")
    showings = scrape_subtitled_showings()
    logger.info("Found %d raw showing(s)", len(showings))

    if not showings:
        logger.warning("Nothing scraped — writing empty report and exiting")
        _write_report([], [], [])
        return 0

    # ── 2. Authenticate ──────────────────────────────────────────────────────
    logger.info("Authenticating with Deaf Social API…")
    token = get_access_token()
    client = DeafSocialClient(api_url, token)

    # ── 3. Triage: confident vs needs human review ───────────────────────────
    confident: List[ScrapedShowing] = []
    needs_review: List[ScrapedShowing] = []
    for s in showings:
        if s.uncertain or s.start_at_utc is None:
            needs_review.append(s)
        else:
            confident.append(s)

    logger.info("Confident=%d, needs_review=%d", len(confident), len(needs_review))

    # ── 4. Deduplicate against existing events ───────────────────────────────
    to_post: List[ScrapedShowing] = []
    skipped: List[ScrapedShowing] = []
    for s in confident:
        if _event_exists(client, s):
            logger.info("Duplicate — skipping %r @ %s", s.film_title, s.cinema_name)
            skipped.append(s)
        else:
            to_post.append(s)

    logger.info("To post=%d, duplicates=%d", len(to_post), len(skipped))

    # ── 5. Post new events ───────────────────────────────────────────────────
    posted: List[Tuple[ScrapedShowing, str]] = []
    failed: List[Tuple[ScrapedShowing, str]] = []

    for s in to_post:
        try:
            payload = DeafSocialClient.build_payload(s)
            if dry_run:
                logger.info("[DRY RUN] Would post: %s", payload["title"])
                posted.append((s, "dry-run"))
            else:
                event_id = client.create_event(payload)
                logger.info("Posted event %s: %s", event_id, payload["title"])
                posted.append((s, event_id))
        except Exception as exc:  # noqa: BLE001
            logger.error("Failed to post %r: %s", s.film_title, exc)
            failed.append((s, str(exc)))

    # ── 6. Report ────────────────────────────────────────────────────────────
    _write_report(posted, needs_review, failed)

    if needs_review:
        logger.warning(
            "%d showing(s) need human review — see %s", len(needs_review), REPORT_PATH
        )
    if failed:
        logger.error("%d event(s) failed to post", len(failed))
        return 1

    logger.info(
        "Done. posted=%d, skipped=%d, review=%d",
        len(posted),
        len(skipped),
        len(needs_review),
    )
    return 0


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _event_exists(client: DeafSocialClient, s: ScrapedShowing) -> bool:
    """Return True if a matching event already exists in the Deaf Social API.

    Searches for events with a matching title within a ±3-hour window around
    the scraped start time. Fails open (returns False) on API errors so a
    transient failure doesn't silently drop events.
    """
    assert s.start_at_utc is not None
    window = timedelta(hours=3)
    try:
        existing = client.search_events(
            search_text=s.film_title,
            start_after=s.start_at_utc - window,
            start_before=s.start_at_utc + window,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning(
            "Dedup search failed for %r: %s — will attempt post", s.film_title, exc
        )
        return False

    for ev in existing:
        ev_title: str = ev.get("title", "").lower()
        ev_venue: str = ev.get("location", {}).get("locationName", "").lower()
        if s.film_title.lower() in ev_title and s.cinema_name.lower() in ev_venue:
            return True
    return False


def _write_report(
    posted: List[Tuple[ScrapedShowing, str]],
    needs_review: List[ScrapedShowing],
    failed: List[Tuple[ScrapedShowing, str]],
) -> None:
    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "summary": {
            "posted": len(posted),
            "needs_review": len(needs_review),
            "failed": len(failed),
        },
        "posted": [
            {
                "title": s.film_title,
                "cinema": s.cinema_name,
                "start_at_utc": s.start_at_utc.isoformat() if s.start_at_utc else None,
                "event_id": eid,
            }
            for s, eid in posted
        ],
        "needs_human_review": [
            {
                "title": s.film_title,
                "cinema": s.cinema_name,
                "raw_date": s.date_str,
                "raw_time": s.time_str,
                "reason": s.uncertainty_reason,
                "source_url": s.source_url,
            }
            for s in needs_review
        ],
        "failed": [
            {"title": s.film_title, "cinema": s.cinema_name, "error": err}
            for s, err in failed
        ],
    }

    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, default=str)

    logger.info("Report written to %s", REPORT_PATH)


if __name__ == "__main__":
    sys.exit(main())
