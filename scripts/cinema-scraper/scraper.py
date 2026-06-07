"""
Cinema subtitled screening scraper for yourlocalcinema.com.

The site uses per-city static HTML pages (e.g. /manchester.html).
Each page lists cinemas as headings with film lines below in the format:
  Film Title (cert) · Fri 05 Jun 17:30, Mon 08 Jun 20:10, Sat 06 Jun 14:00

One ScrapedShowing is produced per (film, cinema, showtime) combination.

NOTE: The site returns HTTP 403 to datacenter/cloud IPs. The scraper uses a
browser-like User-Agent and Referer header; if 403 persists at runtime you
may need to run from a residential IP or contact the site for a data feed.
"""
from __future__ import annotations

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

BASE_URL = "https://www.yourlocalcinema.com"

SCRAPE_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9",
    "Referer": BASE_URL,
}

# Comprehensive list of known UK city slugs.
# Used as fallback when /locations.html cannot be fetched or parsed.
KNOWN_CITY_SLUGS = [
    "birmingham", "london.central", "manchester", "leeds", "edinburgh",
    "glasgow", "bristol", "sheffield", "cardiff", "exeter", "bath",
    "brighton", "cambridge", "liverpool", "nottingham", "oxford",
    "newcastle", "greenwich", "bromborough", "cheltenham", "reading",
    "southampton", "coventry", "leicester", "york", "portsmouth",
    "norwich", "hull", "stoke", "derby", "sunderland", "bolton",
    "belfast", "ireland",
]

# Matches one showtime token: "Fri 05 Jun 17:30"
_SHOWTIME_RE = re.compile(
    r"(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2})\s+"
    r"(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+"
    r"(\d{2}:\d{2})",
    re.IGNORECASE,
)

# Matches the film part before the · separator: "Film Title (15)"
# Cert is optional — some entries omit it.
_FILM_RE = re.compile(r"^(.+?)\s*(?:\([A-Z0-9]{1,3}\))?\s*[·•\-–—]", re.UNICODE)

# BBFC certificates used to strip from titles
_CERT_SUFFIX_RE = re.compile(r"\s*\([A-Z0-9]{1,3}\)\s*$")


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


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------

def scrape_subtitled_showings() -> List[ScrapedShowing]:
    """Return subtitled showings scraped from yourlocalcinema.com city pages."""
    city_urls = _discover_city_urls()
    logger.info("Will scrape %d city page(s)", len(city_urls))

    all_showings: List[ScrapedShowing] = []
    for url in city_urls:
        try:
            resp = requests.get(url, headers=SCRAPE_HEADERS, timeout=30)
            if resp.status_code == 403:
                logger.warning("403 Forbidden for %s — site may be blocking this IP", url)
                continue
            resp.raise_for_status()
        except requests.RequestException as exc:
            logger.warning("Cannot fetch %s: %s", url, exc)
            continue

        showings = _parse_city_page(resp.text, url)
        logger.info("  %s → %d showing(s)", url, len(showings))
        all_showings.extend(showings)

    logger.info("Total showings scraped: %d", len(all_showings))
    return all_showings


# ---------------------------------------------------------------------------
# City URL discovery
# ---------------------------------------------------------------------------

def _discover_city_urls() -> List[str]:
    """Fetch /locations.html to get all city page URLs; fall back to known list."""
    locations_url = f"{BASE_URL}/locations.html"
    try:
        resp = requests.get(locations_url, headers=SCRAPE_HEADERS, timeout=30)
        resp.raise_for_status()
        urls = _extract_city_urls_from_locations(resp.text)
        if urls:
            logger.info("Discovered %d city URLs from locations.html", len(urls))
            return urls
    except requests.RequestException as exc:
        logger.warning("Cannot fetch locations.html: %s — using known city list", exc)

    logger.info("Using hardcoded city slug list (%d cities)", len(KNOWN_CITY_SLUGS))
    return [f"{BASE_URL}/{slug}.html" for slug in KNOWN_CITY_SLUGS]


def _extract_city_urls_from_locations(html: str) -> List[str]:
    """Parse /locations.html and return all city page URLs found."""
    soup = BeautifulSoup(html, "lxml")
    urls = []
    for a in soup.find_all("a", href=True):
        href: str = a["href"]
        # City pages match pattern like "manchester.html" or "london.central.html"
        if re.match(r"^[\w.]+\.html$", href) and href not in (
            "locations.html", "about.html", "explain.html", "away.html",
            "more.html", "ad.about.html", "INTO.html",
        ):
            urls.append(f"{BASE_URL}/{href}")
    return list(dict.fromkeys(urls))  # deduplicate preserving order


# ---------------------------------------------------------------------------
# City page parsing
# ---------------------------------------------------------------------------

def _parse_city_page(html: str, source_url: str) -> List[ScrapedShowing]:
    """
    Parse a city page and return one ScrapedShowing per (film, cinema, showtime).

    Structure expected on the page:
      <h2> or <h3>: cinema name
      <p> or <li> beneath it: film lines like
        "Backrooms subtitled (15) · Fri 05 Jun 17:30, Mon 08 Jun 20:10"
    """
    soup = BeautifulSoup(html, "lxml")

    # Derive city name from <title> or <h1>
    page_title = soup.find("title")
    city_name = page_title.get_text(strip=True).split("–")[0].strip() if page_title else "Unknown City"

    showings: List[ScrapedShowing] = []

    # Walk all heading + sibling elements to pair cinema names with film lines
    for heading in soup.find_all(["h2", "h3"]):
        cinema_name = heading.get_text(strip=True)
        if not cinema_name or len(cinema_name) < 3:
            continue

        # Collect consecutive sibling paragraphs/list items until the next heading
        sibling = heading.find_next_sibling()
        while sibling and sibling.name not in ("h2", "h3"):
            if sibling.name in ("p", "li", "div"):
                line = sibling.get_text(" ", strip=True)
                if "·" in line or "•" in line:
                    showings.extend(
                        _parse_film_line(line, cinema_name, city_name, source_url)
                    )
            sibling = sibling.find_next_sibling()

    if showings:
        return showings

    # Fallback: scan the whole page for any line matching the film format
    for tag in soup.find_all(["p", "li", "td"]):
        line = tag.get_text(" ", strip=True)
        if "·" in line or "•" in line:
            # Try to get cinema context from a nearby heading
            heading_tag = tag.find_previous(["h2", "h3"])
            cinema = heading_tag.get_text(strip=True) if heading_tag else city_name
            showings.extend(_parse_film_line(line, cinema, city_name, source_url))

    return showings


# ---------------------------------------------------------------------------
# Film line parsing
# ---------------------------------------------------------------------------

def _parse_film_line(
    line: str, cinema_name: str, city_name: str, source_url: str
) -> List[ScrapedShowing]:
    """
    Parse one film line into a ScrapedShowing per showtime.

    E.g. "Backrooms subtitled (15) · Fri 05 Jun 17:30, Mon 08 Jun 20:10"
    → two ScrapedShowing objects.
    """
    # Split on the separator · or •
    parts = re.split(r"[·•]", line, maxsplit=1)
    if len(parts) < 2:
        return []

    raw_title = parts[0].strip()
    raw_dates = parts[1].strip()

    # Strip cert suffix from title
    film_title = _CERT_SUFFIX_RE.sub("", raw_title).strip()
    if not film_title:
        return []

    showtimes = _SHOWTIME_RE.findall(raw_dates)
    if not showtimes:
        # Flag as uncertain so a human can review
        return [
            ScrapedShowing(
                film_title=film_title,
                cinema_name=cinema_name,
                date_str=raw_dates,
                time_str="",
                source_url=source_url,
                uncertain=True,
                uncertainty_reason=f"Could not extract showtimes from: {raw_dates!r}",
            )
        ]

    results: List[ScrapedShowing] = []
    for day, dd, mon, hhmm in showtimes:
        raw = f"{dd} {mon} {hhmm}"
        start_utc, date_str, time_str, uncertain, reason = _parse_showtime(raw)
        results.append(
            ScrapedShowing(
                film_title=film_title,
                cinema_name=cinema_name,
                date_str=date_str,
                time_str=time_str,
                start_at_utc=start_utc,
                duration_minutes=120,
                source_url=source_url,
                uncertain=uncertain,
                uncertainty_reason=reason,
            )
        )
    return results


def _parse_showtime(raw: str) -> tuple[Optional[datetime], str, str, bool, str]:
    """
    Parse "05 Jun 17:30" → (utc_datetime, date_str, time_str, uncertain, reason).

    Assumes Europe/London local time when no timezone is present.
    Advances to next year if the parsed date is in the past by more than a day.
    """
    try:
        now = datetime.now(LONDON_TZ)
        dt = dtparser.parse(raw, default=datetime(now.year, 1, 1))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=LONDON_TZ)

        # If the date has already passed this year, try next year
        if dt.astimezone(UTC) < datetime.now(UTC).replace(hour=0, minute=0, second=0):
            dt = dt.replace(year=dt.year + 1)

        utc = dt.astimezone(UTC)
        return utc, dt.strftime("%Y-%m-%d"), dt.strftime("%H:%M"), False, ""
    except Exception as exc:
        return None, raw, "", True, f"date parse failed: {exc}"
