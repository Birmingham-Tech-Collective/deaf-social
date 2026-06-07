"""
Cinema subtitled screening scraper for yourlocalcinema.com.

Tries JSON-LD structured data first, then falls back to HTML card parsing.
All showings that cannot be reliably parsed are flagged for human review.
"""
from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional
from zoneinfo import ZoneInfo

import requests
from bs4 import BeautifulSoup
from dateutil import parser as dtparser

logger = logging.getLogger(__name__)

LONDON_TZ = ZoneInfo("Europe/London")
UTC = timezone.utc

YOURLOCALCINEMA_BASE = "https://www.yourlocalcinema.com"

# Tried in order; scraping stops at the first URL that returns showings.
CANDIDATE_URLS = [
    f"{YOURLOCALCINEMA_BASE}/events/subtitled",
    f"{YOURLOCALCINEMA_BASE}/subtitled-screenings",
    f"{YOURLOCALCINEMA_BASE}/accessible-screenings",
    f"{YOURLOCALCINEMA_BASE}/search?type=subtitled",
]

SCRAPE_HEADERS = {
    "User-Agent": "DeafSocialBot/1.0 (https://deaf.social; subtitled-cinema-aggregator)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.5",
}

_POSTCODE_RE = re.compile(r"\b([A-Z]{1,2}\d{1,2}[A-Z]?\s*\d[A-Z]{2})\b", re.IGNORECASE)
_TIME_RE = re.compile(r"\b(\d{1,2}:\d{2}(?:\s*(?:am|pm))?)\b", re.IGNORECASE)
_DATE_RE = re.compile(
    r"\b(\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|"
    r"Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"
    r"(?:\s+\d{4})?)\b",
    re.IGNORECASE,
)
_ISO_DURATION_RE = re.compile(r"PT(?:(\d+)H)?(?:(\d+)M)?", re.IGNORECASE)


@dataclass
class ScrapedShowing:
    film_title: str
    cinema_name: str
    date_str: str
    time_str: str
    start_at_utc: Optional[datetime] = None
    postcode: Optional[str] = None
    address: Optional[str] = None
    duration_minutes: int = 120
    source_url: str = ""
    uncertain: bool = False
    uncertainty_reason: str = ""


def scrape_subtitled_showings() -> List[ScrapedShowing]:
    """Return subtitled showings from yourlocalcinema.com."""
    for url in CANDIDATE_URLS:
        try:
            resp = requests.get(url, headers=SCRAPE_HEADERS, timeout=30)
            resp.raise_for_status()
        except requests.RequestException as exc:
            logger.warning("Cannot fetch %s: %s", url, exc)
            continue

        showings = _parse_page(resp.text, url)
        if showings:
            logger.info("Scraped %d showing(s) from %s", len(showings), url)
            return showings
        logger.warning("Fetched %s but found no showings — trying next URL", url)

    logger.warning("No subtitled showings found from any candidate URL")
    return []


# ---------------------------------------------------------------------------
# Page parsing
# ---------------------------------------------------------------------------

def _parse_page(html: str, source_url: str) -> List[ScrapedShowing]:
    soup = BeautifulSoup(html, "lxml")
    results = _extract_json_ld(soup, source_url)
    if results:
        return results
    return _extract_from_cards(soup, source_url)


def _extract_json_ld(soup: BeautifulSoup, source_url: str) -> List[ScrapedShowing]:
    showings: List[ScrapedShowing] = []
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "")
        except (json.JSONDecodeError, TypeError):
            continue

        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict):
                continue
            if item.get("@type") not in ("ScreeningEvent", "Event", "SocialEvent"):
                continue
            showing = _json_ld_to_showing(item, source_url)
            if showing:
                showings.append(showing)

    return showings


def _json_ld_to_showing(item: dict, source_url: str) -> Optional[ScrapedShowing]:
    title = item.get("name", "").strip()
    if not title:
        return None

    loc = item.get("location") or {}
    if isinstance(loc, str):
        cinema_name = loc
        postcode = None
        address_str = None
    elif isinstance(loc, dict):
        cinema_name = loc.get("name", "").strip()
        addr = loc.get("address") or {}
        postcode = addr.get("postalCode") if isinstance(addr, dict) else None
        address_str = _format_address(addr)
    else:
        cinema_name = ""
        postcode = None
        address_str = None

    start_utc, date_str, time_str, uncertain, reason = _parse_start_date(item.get("startDate", ""))
    duration_minutes = _parse_iso_duration(item.get("duration", "")) or 120

    if not cinema_name:
        uncertain = True
        reason = "; ".join(filter(None, [reason, "missing cinema name"]))

    return ScrapedShowing(
        film_title=title,
        cinema_name=cinema_name or "Unknown Cinema",
        date_str=date_str,
        time_str=time_str,
        start_at_utc=start_utc,
        postcode=postcode,
        address=address_str,
        duration_minutes=duration_minutes,
        source_url=source_url,
        uncertain=uncertain,
        uncertainty_reason=reason,
    )


def _extract_from_cards(soup: BeautifulSoup, source_url: str) -> List[ScrapedShowing]:
    """Fallback: heuristic HTML card extraction when no JSON-LD is present."""
    selector_candidates = [
        ".event-card", ".event-item", ".event-listing",
        "article[class*='event']", "li[class*='event']", "div[class*='event']",
        ".showing", ".screening", "[class*='showing']", "[class*='screening']",
        ".film-item", ".film-card", "[class*='film']",
    ]
    cards = []
    for sel in selector_candidates:
        cards = soup.select(sel)
        if cards:
            break

    showings = []
    for card in cards:
        s = _card_to_showing(card, source_url)
        if s:
            showings.append(s)
    return showings


def _card_to_showing(card, source_url: str) -> Optional[ScrapedShowing]:
    text = card.get_text(" ", strip=True)
    if len(text) < 15:
        return None

    title_el = card.find(["h1", "h2", "h3", "h4"])
    title = title_el.get_text(strip=True) if title_el else text.split("\n")[0][:100].strip()
    if not title:
        return None

    cinema_name = ""
    for cls_hint in ("venue", "cinema", "location"):
        el = card.find(attrs={"class": re.compile(cls_hint, re.IGNORECASE)})
        if el:
            cinema_name = el.get_text(strip=True)
            break

    date_m = _DATE_RE.search(text)
    time_m = _TIME_RE.search(text)
    postcode_m = _POSTCODE_RE.search(text)

    date_str = date_m.group(0) if date_m else ""
    time_str = time_m.group(0) if time_m else ""
    postcode = postcode_m.group(0).upper() if postcode_m else None

    start_utc, date_out, time_out, uncertain, reason = _parse_start_date(
        f"{date_str} {time_str}".strip()
    )

    if not cinema_name:
        uncertain = True
        reason = "; ".join(filter(None, [reason, "missing venue name"]))

    return ScrapedShowing(
        film_title=title,
        cinema_name=cinema_name or "Unknown Cinema",
        date_str=date_out or date_str,
        time_str=time_out or time_str,
        start_at_utc=start_utc,
        postcode=postcode,
        duration_minutes=120,
        source_url=source_url,
        uncertain=uncertain,
        uncertainty_reason=reason,
    )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _parse_start_date(
    raw: str,
) -> tuple[Optional[datetime], str, str, bool, str]:
    """Return (utc_dt, date_str, time_str, uncertain, reason)."""
    if not raw or not raw.strip():
        return None, "", "", True, "no date provided"
    try:
        dt = dtparser.parse(raw, default=datetime(datetime.now().year, 1, 1))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=LONDON_TZ)
        utc = dt.astimezone(UTC)
        return utc, dt.strftime("%Y-%m-%d"), dt.strftime("%H:%M"), False, ""
    except Exception as exc:
        return None, raw, "", True, f"date parse failed: {exc}"


def _format_address(addr: dict) -> Optional[str]:
    if not isinstance(addr, dict):
        return None
    parts = [
        addr.get("streetAddress"),
        addr.get("addressLocality"),
        addr.get("addressRegion"),
        addr.get("postalCode"),
    ]
    joined = ", ".join(p for p in parts if p)
    return joined or None


def _parse_iso_duration(s: str) -> Optional[int]:
    """Parse ISO 8601 duration like PT1H30M → total minutes."""
    if not s:
        return None
    m = _ISO_DURATION_RE.search(s)
    if not m:
        return None
    hours = int(m.group(1) or 0)
    mins = int(m.group(2) or 0)
    total = hours * 60 + mins
    return total if total > 0 else None
