"""Deaf Social API client."""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import requests

from scraper import ScrapedShowing

logger = logging.getLogger(__name__)


class DeafSocialClient:
    def __init__(self, base_url: str, access_token: str) -> None:
        self._base = base_url.rstrip("/")
        self._session = requests.Session()
        self._session.headers.update(
            {
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            }
        )

    def search_events(
        self,
        search_text: str,
        start_after: Optional[datetime] = None,
        start_before: Optional[datetime] = None,
    ) -> List[Dict[str, Any]]:
        payload: Dict[str, Any] = {
            "searchText": search_text,
            "page": 1,
            "pageSize": 100,
        }
        if start_after:
            payload["startAfter"] = _fmt_utc(start_after)
        if start_before:
            payload["startBefore"] = _fmt_utc(start_before)

        resp = self._session.post(f"{self._base}/events/search", json=payload, timeout=30)
        resp.raise_for_status()
        return resp.json().get("events", [])

    def create_event(self, payload: Dict[str, Any]) -> str:
        resp = self._session.post(f"{self._base}/events", json=payload, timeout=30)
        resp.raise_for_status()
        return str(resp.json())

    @staticmethod
    def build_payload(showing: ScrapedShowing) -> Dict[str, Any]:
        if showing.start_at_utc is None:
            raise ValueError(f"No parsed start time for: {showing.film_title!r}")

        h, rem = divmod(showing.duration_minutes, 60)
        duration_str = f"{h:02d}:{rem:02d}:00"

        return {
            "title": f"{showing.film_title} (Subtitled)",
            "description": (
                f"Subtitled screening of {showing.film_title} "
                f"at {showing.cinema_name}. "
                "This showing includes English subtitles for Deaf and hard of hearing audiences."
            ),
            "startAtUtc": _fmt_utc(showing.start_at_utc),
            "duration": duration_str,
            "maxCapacity": None,
            "tags": ["cinema", "subtitled", "deaf-friendly", "captioned"],
            "accessibilityInformation": (
                "Subtitled/captioned screening. English subtitles are displayed on screen "
                "throughout the film. Suitable for Deaf, hard of hearing, and all audiences."
            ),
            "timezone": "Europe/London",
            "location": {
                "locationType": 0,  # InPerson
                "locationName": showing.cinema_name,
                "locationDescription": showing.address or None,
                "placeId": None,
                "onlineUrl": None,
                "postcode": showing.postcode,
                "latitude": None,
                "longitude": None,
            },
        }


def _fmt_utc(dt: datetime) -> str:
    """Format a datetime as a UTC ISO 8601 string with Z suffix."""
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
