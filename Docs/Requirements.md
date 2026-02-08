# DeafSocial – Product Requirements Document (PRD)

## 1. Product Overview

**DeafSocial** is a community-first platform designed to help Deaf and hard-of-hearing people discover, create, and engage with Deaf‑friendly events, activities, and experiences.

The product prioritises **accessibility, visual communication (BSL), and trust**. It intentionally avoids payments and complex bookings in favour of lightweight social coordination and community discovery.

The long‑term vision is to reduce social isolation and accessibility friction by making Deaf‑friendly opportunities visible, searchable, and shareable.

---

## 2. Target Users

### Primary Users

* Deaf and hard‑of‑hearing individuals
* BSL users
* People seeking accessible social and cultural experiences

### Secondary Users

* Event organisers (clubs, meetups, cinemas, community groups)
* Deaf‑friendly organisations and venues

---

## 3. Core Principles (Non‑Goals Included)

### Principles

* **Accessibility-first**: visual communication over text where possible
* **Low friction**: minimal steps to find or share events
* **Trust & safety**: organisers are identifiable; content is moderated
* **Community-led**: discovery and participation over monetisation

### Explicit Non‑Goals

* No payments or ticketing
* No medical diagnosis or formal healthcare workflows (for now)
* No general social media feed or influencer mechanics

---

## 4. Core Features

### 4.1 Deaf‑Friendly Event Sharing

Users can discover events that are explicitly Deaf‑friendly, including:

* Clubs and meetups
* Social groups
* Community activities
* Organised outings

Each event includes:

* Title and description
* Location (map‑based)
* Date and time
* Accessibility notes (e.g. BSL, captions, hearing loop)
* Event organiser details

---

### 4.2 Event Creation & Management

**Event Organisers** can:

* Create and edit events
* Upload images
* Upload **BSL video content** (essential feature)
* See a list of attendees (names only)

Constraints:

* No payments
* No ticket limits initially
* Organisers must be authenticated

BSL videos are:

* Optional but strongly encouraged
* Limited to organisers only
* Used to explain events more naturally than text

---

### 4.3 Attendance (“I’m Going”)

Users can:

* Indicate they plan to attend an event
* Withdraw attendance

Organisers can:

* View a list of attendee names
* See approximate attendance numbers

No waitlists, approvals, or payments.

---

### 4.4 Search & Discovery

Users can search and filter events by:

* Location (map + radius search)
* Date / time
* Accessibility features
* Event type (social, cinema, meetup, etc.)

Search must be fast and location‑aware.

---

### 4.5 Event Notifications

Users can opt‑in to notifications for:

* Events they plan to attend
* Event updates (time/location changes)
* New events in selected areas

Delivery mechanisms:

* Push notifications (mobile)
* In‑app notifications

---

### 4.6 Cinema Listings with Subtitles

The app provides a dedicated view for **cinema screenings with subtitles**, ideally via a third‑party API.

Listings include:

* Film title
* Cinema location
* Screening times
* Subtitle / caption availability

If no API is available:

* Manual or semi‑automated data ingestion
* Crowdsourced corrections

---

## 5. Location & Maps

* Users select locations via map‑based search (Google Maps / Places)
* Events store precise coordinates for proximity search
* Locations include:

    * Name
    * Address
    * Coordinates

---

## 6. Media Support

### Images

* Multiple images per event
* One designated cover image
* Uploaded directly by organisers

### Video (BSL)

* Video upload is a **first‑class feature**
* Restricted to organisers
* Used to explain events accessibly
* Initially simple upload & playback (no live streaming)

---

## 7. Roles & Permissions

### User

* Browse events
* Search & filter
* Mark attendance
* Receive notifications

### Organiser

* Create and manage events
* Upload images and videos
* View attendee lists

---

## 8. Success Metrics (Early)

* Number of events created
* Number of Deaf‑friendly organisers onboarded
* Attendance interactions per event
* Repeat usage (event discovery → attendance)

---

## 9. Future Considerations (Out of Scope for MVP)

* GP / healthcare appointment accessibility
* Verified Deaf‑friendly service directories
* Payments or bookings
* Video moderation workflows
* Public API access

---

## 10. Summary

DeafSocial is intentionally focused: **discover, explain, and attend Deaf‑friendly events**, with BSL video as a core accessibility feature. The product avoids unnecessary complexity while laying foundations for richer accessibility‑focused services in the future.
