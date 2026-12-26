# Hoplogger — Technical Design, Architecture & Operations Guide

> **Status:** Living technical reference and operational runbook  
> **Language:** British English  
> **Default Branch:** `main` (`https://github.com/albiwan/hoplogger`)

---

## 1. Overview & Purpose

**Hoplogger** is a full-stack craft beer social publishing and community engagement application that connects **Untappd**, **Bluesky**, **Instagram**, and **Facebook**. It monitors a user's Untappd check-ins, drafts natural British English social posts with **Google Gemini**, searches Bluesky for official brewery accounts to `@mention`, publishes posts with live verification and duplicate guards, monitors replies on the user's Bluesky posts, and discovers community beer check-ins across Bluesky for researched, human-reviewed replies.

### Core Capabilities

- **Untappd Check-in Ingestion:** Pulls recent check-ins (beer name, brewery, style, ABV, IBU, venue, rating, notes, photo URL) via public HTML scraping (`cheerio`) and resolves venue geographic locations.
- **AI Social Copy Generation:** Generates distinct first-person British English posts for Bluesky, Instagram, and Facebook with tone presets, optional character personalities, anti-repetition creative angles, world-location translation, and venue/brewery hashtags.
- **Brewery Bluesky `@mention` Lookup:** Searches Bluesky for matching official brewery accounts, naturally `@` mentions them in Bluesky drafts, and encodes real ATProto mention facets on publish.
- **Multi-Platform Publishing & Verification:** Publishes to Bluesky (ATProto XRPC with image blob uploads), Instagram (Meta Graph API), and Facebook (Meta Graph API), with live verification and duplicate-post tracking.
- **Bluesky Comment Monitoring & Replies:** Tracks comments on the user's own Bluesky posts, looks up beer/brewery/venue details, weaves in favourites from Untappd history, and drafts or posts replies.
- **Discover Beer (Community Engagement):** Scans Bluesky hashtags over a configurable lookback window (default 48 hours) on an hourly schedule or on demand, learns new beer hashtags over time, researches each beer, drafts replies for manual review, and blocks duplicate replies via permanent history and live Bluesky checks.
- **Photo Serving & Vessel Inspection:** Uses Gemini Vision to inspect check-in and community photos so replies accurately identify cans (including volume where visible), bottles, half pints, thirds, schooners, tasting flights, or stemmed glasses instead of assuming every drink is a pint.

---

## 2. System Architecture

### High-Level Diagram

```text
                           ┌──────────────────────────────────────┐
                           │         React 19 SPA (Vite 8)        │
                           │  Tailwind CSS v4 · Lucide Icons      │
                           │  src/App.tsx + 11 UI Components      │
                           └──────────────────┬───────────────────┘
                                              │ REST / JSON (/api/*)
                                              ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│                     Express 4 Server (server.ts, Port 3000)                      │
│  ┌─────────────────────┐  ┌──────────────────────┐  ┌─────────────────────────┐  │
│  │ Background Timers   │  │ AI & Vision Pipeline │  │ Persistence Layer       │  │
│  │ • Untappd Poll      │  │ • @google/genai SDK  │  │ • data/*.json files     │  │
│  │ • BSky Comment Poll │  │ • Primary/Fallback   │  │ • In-memory TTL caches  │  │
│  │ • BSky Discover 1h  │  │ • Search Grounding   │  │ • Concurrency locks     │  │
│  └─────────────────────┘  └──────────────────────┘  └─────────────────────────┘  │
└───────┬─────────────────────┬──────────────────────┬────────────────────┬────────┘
        │                     │                      │                    │
        ▼                     ▼                      ▼                    ▼
┌───────────────┐     ┌───────────────┐     ┌────────────────┐   ┌────────────────┐
│    Untappd    │     │  Google Gemini │     │    Bluesky     │   │  Meta Graph    │
│ (Public HTML  │     │ (Text, Search, │     │  ATProto XRPC  │   │  API (IG & FB) │
│   & Cheerio)  │     │  Photo Vision) │     │ & Public AppView│  │                │
└───────────────┘     └───────────────┘     └────────────────┘   └────────────────┘
```

### Technology Stack

| Layer | Package / Tool | Version (`package.json`) | Purpose |
| :--- | :--- | :--- | :--- |
| Runtime | Node.js + `tsx` | `tsx ^4.21.0` | Runs `server.ts` directly in dev (`tsx server.ts`) and prod (`node server.ts`). |
| Backend | `express` | `^4.21.2` | REST API, static legal docs, Vite middleware mounting in development. |
| Frontend | `react` / `react-dom` | `^19.0.1` | Single-page management console. |
| Build Tool | `vite` / `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | Dev bundling and production build to `dist/`. |
| Styling | `tailwindcss` / `@tailwindcss/vite` | `^4.3.3` | Utility styling via `@import "tailwindcss";`. |
| Icons / Motion | `lucide-react` / `motion` | `^0.546.0` / `^12.23.24` | UI iconography and subtle transitions. |
| AI SDK | `@google/genai` | `^3.9.0` | Text generation, Interactions API, Google Search grounding, photo vision. |
| Scraping | `cheerio` | `^1.2.0` | Parsing public Untappd check-in feeds and venue metadata. |
| Env Config | `dotenv` | `^17.2.3` | Loads `.env` variables at server start. |
| Type Checking | `typescript` | `^7.0.2` | Static checking via `npm run lint` (`tsc --noEmit`). |

### Repository Layout

| Path | Responsibility |
| :--- | :--- |
| `server.ts` | Complete Express server, integrations, AI pipeline, schedulers, persistence helpers, and REST routes. |
| `src/App.tsx` | Top-level SPA state, API calls, toast notifications, tab navigation, and layout orchestration. |
| `src/types.ts` | Shared TypeScript interfaces for check-ins, credentials, personalities, comments, Discover posts, serving inspection, and taste profiles. |
| `src/components/Navbar.tsx` | Sticky navigation bar with section badges, **Run Agent**, **Credentials File**, and theme toggle. |
| `src/components/AgentRunner.tsx` | Controls to run the end-to-end Untappd → AI Draft pipeline and adjust polling schedule. |
| `src/components/PulledCheckinsList.tsx` | Selectable list of scraped/staged Untappd check-ins awaiting drafting or publishing. |
| `src/components/CheckinViewer.tsx` | Main review & publish editor for Bluesky (including brewery `@mention` match indicator), Instagram, and Facebook drafts, tone/personality selectors, and repost override. |
| `src/components/BlueskyCommentsPanel.tsx` | Review, regenerate, and reply interface for comments on the user's own Bluesky posts, showing spotted serving size and Untappd taste references. |
| `src/components/BlueskyDiscoverPanel.tsx` | **Discover Beer** community console: scan schedule, **Review Box**, **Replied**, **Dismissed**, and adaptive **Hashtags** tabs, showing beer research, spotted serving size, and Untappd taste references. |
| `src/components/PostedBeersTracker.tsx` | Tracker of already-published check-ins across platforms to prevent accidental reposts. |
| `src/components/CheckinsHistory.tsx` | Historical archive view of processed check-ins. |
| `src/components/AgentLogs.tsx` | Chronological audit log viewer (`data/agent_logs.json`). |
| `src/components/CredentialsModal.tsx` | In-app editor for `data/credentials.json`, legal URL checks, and Meta connection testers. |
| `src/components/NewCheckinModal.tsx` | Manual check-in entry modal. |
| `docs/*.html` | Hosted static legal pages (`/legal`, `/privacy-policy`, `/terms-of-service`, `/data-deletion`). |
| `docs/DESIGN.md` | This document. |
| `data/*.json` | Runtime JSON storage files (never commit real credentials or personal data). |
| `.env.example` | Environment variable template (placeholders only). |
| `metadata.json` | App name, description, and declared runtime capabilities. |

---

## 3. Core Workflows & Technical Design

### 3.1 Untappd Check-in Scraping & Venue Enrichment

1. Fetches the configured Untappd profile (`credentials.untappd.profileUrl`) and parses check-in entries using `cheerio`.
2. Extracts beer name, brewery, style, ABV, IBU, venue name/URL, star rating, tasting notes, and photo URL.
3. Calls `resolveVenueLocationForCheckin` to populate city/country venue context when available.
4. Supports optional `checkFromDate` filtering in `credentials.polling` so only check-ins after a chosen timestamp are ingested.
5. Maintains an authoritative Untappd taste profile (`buildUntappdTasteProfile`) combining `data/untappd_history.json` with live public profile refreshes, ranking highest-rated beers and favourite breweries for reuse in Bluesky replies.

### 3.2 AI Social Copy Generation (`generateSocialPosts`)

Generates three distinct British English posts per check-in — Bluesky, Instagram, and Facebook — plus `hookTitle` and `tastingSummary`:

- **Tone Presets (`POST_TONE_GUIDES`):** `vibrant`, `funny`, `informative`, `casual`, `connoisseur`, and `short`.
- **Optional Character Personalities:** Loaded from `data/personalities.json` (including a built-in Edmund Blackadder profile and user-researched custom personas via `POST /api/personalities/research`).
- **Anti-Repetition Variety Engine:**
  - Inspects up to 8 recent Bluesky posts (`getRecentBlueskyPosts`) to avoid repeating opening words, rhythm, or phrasing.
  - Selects a rotating creative angle from `BLUESKY_CREATIVE_ANGLES` (e.g. *Flavour Punch First*, *Pub Postcard*, *Verdict First*, *Cheeky Pub Banter*, *Expectation vs Reality*, *Brewery Spotlight*, *Rhetorical Question*, *Dry Understatement*).
  - Replaces wooden clichés (`"I've just been served"`, `"I was served"`, `"I ordered"`, etc.) via `breakClichéBlueskyOpener`.
  - Distinguishes venue check-ins from at-home check-ins via `sanitizeServedPhrasing`, avoiding `"I poured"` when served at a pub/bar.
- **Strict Language & Location Rules:** First-person British English exclusively (no American spellings, no third-person self-references). Local country names (e.g. *België*) are normalised to natural British English (*Belgium*).
- **Bluesky Length Guard:** Prompt targets `< 285` characters (hard ATProto ceiling is `300` characters).

### 3.3 Bluesky Brewery Account Search & ATProto Mentions

Before generating copy for a check-in, `findBlueskyBreweryAccount(breweryName)`:

1. Normalises the brewery name and generates up to 3 search queries (full name, stripped core name, and `<core> brewery` / `<core> brewing` for short single-word names).
2. Calls `https://public.api.bsky.app/xrpc/app.bsky.actor.searchActors?q=...&limit=8`.
3. Scores every candidate using `scoreBlueskyBreweryCandidate`:
   - Positive signals: exact display name, core token coverage, custom domain handles (e.g. `.co`, `.com`, `.beer`), brewery/brewing keywords in bio/handle, and `"official"` marker.
   - Guardrails: requires at least one beer/brewery signal; applies heavy penalties to unofficial/fan/parody/bot/review-blog accounts and venue-only accounts.
   - Threshold: rejects scores `< 60` (`60–84`: `medium` confidence, `>= 85`: `high` confidence).
4. Caches results in `breweryBlueskyCache` (24h hit / 6h miss) and populates `blueskyHandleDidCache` (24h).
5. When a match is found:
   - Bluesky drafts naturally `@mention` the brewery handle (via prompt guidance + `ensureBlueskyMention` fallback) and omit the redundant `#BreweryTag`, while keeping `#VenueTag`.
   - Instagram and Facebook remain hashtag-only (no Bluesky handles leak across platforms).
   - Match metadata is saved in `blueskyPost.breweryMention` and shown beneath the Bluesky draft editor.
6. When publishing (`publishToBluesky` and `publishBlueskyReply`), `buildBlueskyFacets` computes **UTF-8 byte offsets** for both `#hashtag` facets (`app.bsky.richtext.facet#tag`) and `@handle` mention facets (`app.bsky.richtext.facet#mention`), resolving DIDs via cache or `com.atproto.identity.resolveHandle`. If a handle cannot be resolved, the post still publishes safely as plain text with a warning log.

### 3.4 Multi-Platform Publishing, Verification & Duplicate Guards

- **Bluesky (`publishToBluesky`):** Authenticates via `com.atproto.server.createSession`, uploads check-in photos via `com.atproto.repo.uploadBlob` (enforcing Bluesky's 976 KB blob ceiling), creates `app.bsky.feed.post` with `langs: ['en-GB']` and facets, then verifies live availability via `verifyBlueskyPostLive` (AppView `getPosts` with PDS `getRecord` fallback).
- **Instagram (`publishToInstagram`):** Publishes via Meta Graph API. Skips check-ins without real photos (never synthesises artificial images).
- **Facebook (`publishToFacebook`):** Publishes photo or text updates to the configured Facebook Page via Meta Graph API.
- **Duplicate Protection & Repost Override:** Tracks published check-ins in `data/posted_checkins.json` and syncs with live Bluesky posts on boot. Re-publishing an already-posted Bluesky item is blocked unless the user explicitly sends `allowRepost: true`.

### 3.5 Own-Post Bluesky Comment Replies

- `monitorBlueskyComments` runs on a configurable timer (`commentPollIntervalMinutes`, default 5m) and via `POST /api/bluesky/comments/check`.
- Fetches recent top-level posts via `getAuthorFeed` and walks reply trees (`getPostThread`, depth 6).
- Matches each root post back to its Untappd check-in (`matchCheckinForBlueskyPost`), extracts `rootPostPhotoUrl` / `rootPostAltText`, runs `lookupBeerBreweryVenueDetails`, runs `inspectDrinkServingFromPhoto`, and invokes `generateBlueskyCommentReply` (weaving in `selectRelevantUntappdFavourites`).
- Already-answered comments on Bluesky are detected live and marked `status: 'replied'`.
- Users can review, edit, regenerate (`POST /api/bluesky/comments/generate-reply`), or post manually (`POST /api/bluesky/comments/reply`).

### 3.6 Discover Beer (Community Scanning & Adaptive Hashtags)

- **Starter Hashtags (`STARTER_DISCOVER_HASHTAGS`):** `#beer`, `#craftbeer`, `#ipa`, `#beersky`, `#untappd`, `#nowdrinking`, `#realale`, `#caskale`, `#stout`, `#paleale`.
- **Scan Strategy (`scanBlueskyDiscover`):**
  - Runs hourly by default (`intervalMinutes: 60`, configurable 15–1440m) and manually via `POST /api/bluesky/discover/scan`.
  - Rotates up to 12 least-recently-scanned active tags per run over a configurable lookback window (default `48` hours, up to `168` hours).
  - Filters out self-posts, replies, non-English posts (when `langs` is specified), and obvious spam/promotional posts (`DISCOVER_SPAM_REGEX`).
  - Ranks candidates heuristically (`untappd.com` links, check-in cues, photos, community tags) and sends the top 20 to Gemini (`classifyAndExtractBeerPosts`) to confirm genuine beer check-ins and extract beer/brewery/style/venue fields.
- **Adaptive Hashtag Learning:** Extracts co-occurring tags from confirmed check-ins, filters stopwords (`DISCOVER_TAG_STOPWORDS`), tracks `seenCount`/`hitCount`/`approvedCount`, and automatically promotes AI-verified beer hashtags up to 36 active tags.
- **Research & Draft Review Box:** Top matches (up to `maxDraftsPerScan`, default 3) are auto-researched (`researchDiscoveredBeer`), photo-inspected (`inspectDrinkServingFromPhoto`), and drafted (`generateDiscoverReplyDraft`) with Untappd favourites context. Posts are **never** auto-posted in Discover Beer — every reply requires explicit user approval.
- **Multi-Layer Duplicate Reply Prevention:**
  1. **Permanent `repliedHistory`:** Stored separately from the 250-item `posts` queue (up to 2,000 entries) so replied URIs survive queue trimming. Automatically backfilled on load from any `status: 'replied'` entries.
  2. **Queue Preservation:** `saveBlueskyDiscoverState` keeps replied posts (up to 150) ahead of non-replied posts when trimming `posts` to 250.
  3. **Live Author-Feed Sync (`syncRepliedPostsFromBluesky`):** Runs at the start of every Discover scan, paginating up to 3 pages (~300 posts/replies) of the user's own Bluesky `getAuthorFeed?filter=posts_with_replies`. Ignores self-replies on the user's own posts, records external parent/root URIs in `repliedHistory`, and auto-promotes matching queued Discover items straight to `replied`.
  4. **Pre-Post Live Thread Guard (`findExistingOwnReplyInThread`):** Right before `POST /api/bluesky/discover/reply` calls `publishBlueskyReply`, it checks `repliedHistory` and fetches `getPostThread?depth=10` to confirm our DID has not already replied anywhere under the post. Duplicates return `HTTP 409` with `{ duplicateBlocked: true, post }` so the UI moves the card directly to the **Replied** tab.

### 3.7 Photo Serving & Vessel Inspection

- `inspectDrinkServingFromPhoto(photoUrl, postText, altText, options)` fetches the photo safely (`fetchImageInlinePart`: HTTP(S) only, 8s `AbortController` timeout, 4 MB cap) and passes it as `inlineData` to Gemini Vision.
- Classifies into 14 vessel types: `pint`, `half_pint`, `third_or_taster`, `schooner_or_small_glass`, `can`, `can_and_glass`, `bottle`, `bottle_and_glass`, `tulip_or_chalice`, `stemware_or_snifter`, `flight`, `growler_or_crowler`, `other_glass`, `unclear`.
- Extracts printed volumes (e.g. `330ml`, `440ml`, `500ml`, `750ml`) when visible.
- Sets `isPint: true` **only** when the photo/text clearly depicts a full pint glass (~568ml).
- Falls back cleanly to `inferServingFromText` if no photo exists or image fetching/vision fails.
- Enforces accuracy via prompt instructions (`buildServingGuidanceBlock`) and a post-check guardrail (`sanitizeWrongPintWord`) that rewrites stray standalone `"pint"` mentions (preserving legitimate fractions like `"half pint"` or `"third of a pint"`).
- Displays `Serving spotted: <label> (from photo)` subtly beneath the reply draft boxes in both `BlueskyCommentsPanel` and `BlueskyDiscoverPanel`.

---

## 4. AI Models & Prompt Strategy

| Constant | Model ID | Usage |
| :--- | :--- | :--- |
| `PRIMARY_TEXT_MODEL` | `gemini-3.5-flash-lite` | Primary model for social copy, beer classification, research, reply drafting, personality research, and photo vessel inspection (free-tier friendly). |
| `FALLBACK_TEXT_MODEL` | `gemini-helium` | Automatic fallback when the primary model fails or hits transient throttling. |

### Key Implementation Patterns

- **SDK APIs Used:**
  - `ai.models.generateContent` with `responseMimeType: 'application/json'`, strict `responseSchema`, and `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }` for structured outputs (post drafts, comment replies, personality profiles, photo vision).
  - `ai.interactions.create` with `store: false` and optional `tools: [{ type: 'google_search' }]` for grounded beer research and Discover reply drafting, with automatic fallback to non-grounded synthesis if search grounding is throttled.
- **Retry Handling:** Transient errors (`429`, `503`, `UNAVAILABLE`, `RESOURCE_EXHAUSTED`) retry with exponential backoff or fall back across `PRIMARY_TEXT_MODEL` → `FALLBACK_TEXT_MODEL`.
- **Voice Consistency:** All prompts enforce British English spelling/phrasing, first-person perspective, zero fabricated tasting notes/ratings, and factual beer references only.

---

## 5. Data Persistence & Caching Reference

All persistent state lives under `data/` as UTF-8 JSON files:

| File | Purpose | Retention / Notes |
| :--- | :--- | :--- |
| `data/credentials.json` | Account credentials, API tokens, content defaults, polling & Bluesky monitor config, legal URLs. | Sensitive — **never commit**. Managed via **Credentials File** modal or direct edit. |
| `data/checkins.json` | Staged and processed Untappd check-ins, generated drafts, publish metadata, and `blueskyPost.breweryMention`. | Updated on scrape, draft generation, and publish. |
| `data/posted_checkins.json` | Cross-platform published ledger used for duplicate-post blocking. | Synced with archive and live Bluesky posts on boot. |
| `data/agent_logs.json` | Structured audit logs (`info`, `success`, `warn`, `error`) shown in **Agent Logs**. | Read via `GET /api/logs`. |
| `data/personalities.json` | Built-in and custom researched writing personas. | Initialised with Edmund Blackadder on boot. |
| `data/untappd_history.json` | Historical Untappd ratings used to build the taste profile for Bluesky replies. | Supplemented by live public Untappd feed refreshes. |
| `data/bluesky_replies.json` | Tracked comments on the user's own Bluesky posts, drafts, `rootPostPhotoUrl`, `servingInspection`, and `tasteReferences`. | Persists `lastCheckedAt` and `lastError`. |
| `data/bluesky_discover.json` | Discover Beer `settings`, `hashtags` (max 60), `suggestedHashtags` (max 120), `posts` (max 250, prioritising up to 150 replied), and `repliedHistory` (max 2,000). | Backfilled automatically on read. |
| `data/deletion_requests.json` | Meta user data deletion request log for `/data-deletion` compliance. | Created when deletion callbacks arrive. |

### In-Memory Caches (Reset on Server Restart)

| Cache Map | Key | TTL | Purpose |
| :--- | :--- | :--- | :--- |
| `blueskyHandleDidCache` | Lowercase handle | 24 hours | Avoids redundant `resolveHandle` calls for `@mention` facets. |
| `breweryBlueskyCache` | Normalised brewery name | 24h hit / 6h miss | Prevents repeated `searchActors` calls while drafting. |
| `servingInspectionCache` | Sanitised photo URL | 24 hours | Avoids re-fetching and re-inspecting the same photo. |
| `beerLookupCache` | Normalised beer/brewery/venue key | Process lifetime | Caches researched beer details for comment replies. |

---

## 6. REST API Reference

### Credentials, Preferences & Scheduling

| Method & Route | Description |
| :--- | :--- |
| `GET /api/credentials` | Returns current credentials configuration and file path (`data/credentials.json`). |
| `PUT /api/credentials` | Updates `data/credentials.json` and refreshes schedulers. |
| `PATCH /api/preferences/tone` | Updates default post tone and custom tone notes. |
| `PATCH /api/preferences/personality` | Updates default writing personality ID. |
| `PATCH /api/preferences/schedule` | Updates Untappd polling interval, active flag, and `checkFromDate`. |
| `POST /api/polling/toggle` | Toggles Untappd background polling on/off. |
| `PATCH /api/preferences/bluesky-monitor` | Updates comment monitor interval and `autoReplyComments`. |
| `GET /api/logs` | Returns audit log entries for **Agent Logs**. |

### Untappd Check-ins, History & Pipeline

| Method & Route | Description |
| :--- | :--- |
| `GET /api/checkins` | Lists check-ins stored in `data/checkins.json`. |
| `POST /api/checkins/add` | Manually adds a check-in record. |
| `GET /api/posted-checkins` | Returns published-post tracker entries. |
| `GET /api/untappd/taste-profile` | Builds/returns top-rated beers and favourite breweries (`?refresh=true` supported). |
| `POST /api/agent/stage/scrape` | Scrapes latest Untappd check-ins without drafting or posting. |
| `POST /api/agent/run` | Runs the end-to-end check-in fetch and draft generation loop. |
| `POST /api/generate-post` | Generates Bluesky/Instagram/Facebook drafts for a check-in (supports `tone`, `personality`, `customToneNotes`, `saveDraft`). |

### Personalities

| Method & Route | Description |
| :--- | :--- |
| `GET /api/personalities` | Lists built-in and saved custom writing personalities. |
| `POST /api/personalities/research` | Uses Gemini to research and save a new writing persona profile. |
| `DELETE /api/personalities/:id` | Deletes a custom personality (built-in profile is protected). |

### Social Publishing, Verification & Brewery Lookup

| Method & Route | Description |
| :--- | :--- |
| `GET /api/bluesky/search-brewery?name=...` | Searches Bluesky for a matching official brewery account and returns confidence scoring. |
| `POST /api/publish/bluesky` | Publishes a post (with optional photo & `@mention`/hashtag facets) to Bluesky. Supports `allowRepost: true`. |
| `POST /api/publish/instagram` | Publishes a photo post to Instagram via Meta Graph API. |
| `POST /api/publish/facebook` | Publishes a photo/text post to Facebook Page via Meta Graph API. |
| `POST /api/verify-post` | Re-verifies a published post live on Bluesky, Instagram, or Facebook. |
| `POST /api/instagram/test` | Validates Meta Graph API token, inspects permissions, and attempts IG User ID discovery. |
| `POST /api/facebook/test` | Validates Facebook Page Access Token and discovers Page ID. |

### Bluesky Own-Post Comment Replies

| Method & Route | Description |
| :--- | :--- |
| `GET /api/bluesky/comments` | Returns tracked comments, last checked timestamp, and errors. |
| `POST /api/bluesky/comments/check` | Manually scans recent Bluesky posts for new comments (`autoReply`, `generateDrafts`). |
| `POST /api/bluesky/comments/generate-reply` | Looks up beer details, inspects photo serving size, and regenerates a reply draft. |
| `POST /api/bluesky/comments/reply` | Posts an approved reply live to a comment thread on Bluesky. |

### Discover Beer (Community Scanning)

| Method & Route | Description |
| :--- | :--- |
| `GET /api/bluesky/discover` | Returns Discover `settings`, `hashtags`, `suggestedHashtags`, `posts`, and `repliedHistoryCount`. |
| `POST /api/bluesky/discover/scan` | Manually runs a scan across active (or specified `tags`) hashtags and syncs past Bluesky replies. |
| `PATCH /api/bluesky/discover/settings` | Updates schedule (`enabled`, `intervalMinutes`, `lookbackHours`, `autoResearchTopMatches`, `maxDraftsPerScan`, `defaultPersonality`). |
| `POST /api/bluesky/discover/research` | Runs beer research, photo serving inspection, and reply drafting for one discovered post. |
| `POST /api/bluesky/discover/reply` | Runs duplicate guards (`repliedHistory` + live `getPostThread`) and posts an approved reply live. Returns `409` with updated `post` if already replied. |
| `PATCH /api/bluesky/discover/post-status` | Moves a non-replied post between `dismissed`, `draft`, and `new`. |
| `POST /api/bluesky/discover/hashtags` | Adds or promotes a hashtag into the active scan list. |
| `PATCH /api/bluesky/discover/hashtags/:tag` | Enables/disables or updates notes on a hashtag. |
| `DELETE /api/bluesky/discover/hashtags/:tag` | Removes a hashtag or dismisses a suggestion. |

### Legal & Compliance

| Method & Route | Description |
| :--- | :--- |
| `GET /legal` | Legal documentation landing page (`docs/index.html`). |
| `GET /privacy-policy` (`.html`) | Privacy policy (`docs/privacy-policy.html`). |
| `GET /terms-of-service` (`.html`) | Terms of service (`docs/terms-of-service.html`). |
| `GET /data-deletion` (`.html`) | Data deletion instructions (`docs/data-deletion.html`). |
| `POST /data-deletion` | Meta data deletion callback endpoint. |
| `GET /data-deletion/status` | Looks up status of a recorded deletion request. |
| `POST /api/legal/verify` | Verifies reachability of configured legal URLs. |

---

## 7. Background Schedulers & Concurrency Guards

On server boot (`server.ts`), Hoplogger runs initial archive/Bluesky syncs and activates three timers:

| Timer | Function | Default Cadence | Guard / Lock |
| :--- | :--- | :--- | :--- |
| Untappd Polling | `setupPolling` → `executeAgentLoop` | `30` minutes (configurable) | Enabled only when `credentials.polling.active` is `true`. |
| Bluesky Comment Monitor | `setupBlueskyCommentMonitor` → `monitorBlueskyComments` | `5` minutes (configurable) | `isCheckingBlueskyComments` boolean lock. |
| Discover Beer Scheduler | `setupBlueskyDiscoverScheduler` → `scanBlueskyDiscover` | `60` minutes (`15–1440m` range) | `isScanningBlueskyDiscover` boolean lock + `replyingDiscoverUris` `Set<string>` for in-flight reply sends. |

Publish endpoints also enforce per-item lock keys (`${checkinId}:bluesky`, etc.) to prevent accidental double clicks from creating duplicate posts.

---

## 8. Configuration, Running & Deployment

### Environment Variables (`.env.example`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes | Server-side Gemini API key (configured via Secrets panel or `.env`). Never expose client-side. |
| `APP_URL` | Optional | Public base URL of the running instance (used for self-referential & legal links). |
| `GITHUB_TOKEN` | Optional | Personal Access Token for automated PR creation (`Settings > Secrets`). Never hardcode in code or commit to Git. |
| `PORT` | Optional | HTTP port (defaults to `3000`). |

### NPM Scripts

| Command | Action |
| :--- | :--- |
| `npm install` | Install dependencies. |
| `npm run dev` | Start Express + Vite dev server on port `3000` (`tsx server.ts`). |
| `npm run lint` | Run TypeScript type check (`tsc --noEmit`). |
| `npm run build` | Build production frontend assets into `dist/`. |
| `npm start` | Start production server (`node server.ts`). |
| `npm run preview` | Preview built Vite bundle locally. |
| `npm run clean` | Remove build outputs (`dist`, `server.js`). |

### Account Setup Checklist

1. **Untappd:** Set `username` and public `profileUrl` in `data/credentials.json` (via **Credentials File** modal).
2. **Bluesky:** Generate an **App Password** at `bsky.app/settings/app-passwords` (required if 2FA is active) and enter it with your handle (`service: https://bsky.social`).
3. **Instagram / Facebook (Optional):** Provide a Meta Graph API User/Page Access Token and IDs, then click the built-in tester buttons inside **Credentials File**.
4. **Gemini:** Confirm `GEMINI_API_KEY` is configured in the host environment / Secrets panel.

### `data/credentials.json` Template (Placeholders Only)

```json
{
  "untappd": {
    "username": "YOUR_UNTAPPD_USERNAME",
    "password": "",
    "profileUrl": "https://untappd.com/user/YOUR_UNTAPPD_USERNAME",
    "displayName": "YOUR_DISPLAY_NAME",
    "autoScrape": true
  },
  "bluesky": {
    "identifier": "your-handle.bsky.social",
    "password": "YOUR_BLUESKY_APP_PASSWORD",
    "service": "https://bsky.social",
    "enabled": true,
    "autoReplyComments": false,
    "commentPollIntervalMinutes": 5
  },
  "instagram": {
    "username": "",
    "igUserId": "",
    "accessToken": "",
    "enabled": false
  },
  "facebook": {
    "username": "",
    "pageId": "",
    "accessToken": "",
    "enabled": false
  },
  "content": {
    "defaultTone": "vibrant",
    "defaultPersonality": "none",
    "customToneNotes": ""
  },
  "polling": {
    "intervalMinutes": 30,
    "active": true,
    "checkFromDate": null
  }
}
```

---

## 9. User Guide

| Tab | What You Do There |
| :--- | :--- |
| **Live Review & Post** | Pull Untappd check-ins, choose tone/personality, generate drafts, inspect matched brewery `@handle` on Bluesky, edit copy, and publish (with repost override if intentionally resubmitting). |
| **Bluesky Replies** | Review comments on your own Bluesky posts, check the spotted serving size and Untappd taste references, regenerate drafts, or post approved replies. |
| **Discover Beer** | Trigger manual scans or manage hourly schedules, review researched community check-ins in **Review Box**, see already-answered posts in **Replied**, dismiss off-topic items, and manage starter/learned **Hashtags**. |
| **Posted Tracker** | Confirm which Untappd check-ins have already gone live on each network. |
| **Check-ins Feed** | Browse the full local archive of ingested check-ins. |
| **Agent Logs** | Inspect timestamped activity, model fallbacks, brewery lookup scores, photo inspection notes, and duplicate-guard events. |

---

## 10. Operations, Support & Troubleshooting Runbook

| Symptom | Likely Cause | Resolution |
| :--- | :--- | :--- |
| Draft/research fails with `429` or `RESOURCE_EXHAUSTED` | Gemini free-tier quota or rate limit hit. | Wait briefly and retry individually; confirm `PRIMARY_TEXT_MODEL` is set to `gemini-3.5-flash-lite` and check **Agent Logs** for fallback details. |
| Bluesky login/posting fails (`Authentication failed`) | Expired/incorrect App Password or 2FA main password used. | Generate a fresh Bluesky App Password and update it in **Credentials File**. |
| Discover reply returns `HTTP 409` | Post was already replied to (either in `repliedHistory` or live on Bluesky). | Expected safety guard — the UI automatically moves the card into the **Replied** tab. |
| Discover shows no reply draft after clicking **Research & Draft** | Network hiccup, quota limit, or stale local textarea state. | Check **Agent Logs** for the exact error, click **Reset to AI draft** if editing an older draft, and retry. |
| Reply mentions a wrong vessel/size | Unclear photo angle or missing photo. | Check the `Serving spotted:` line beneath the draft; edit the reply before posting, or re-run **Research & Draft** (`forceResearch: true`) to re-inspect the image. |
| Brewery `@mention` not appearing on Bluesky draft | No candidate scored `>= 60` (e.g. brewery not on Bluesky or short ambiguous name). | Verify via `GET /api/bluesky/search-brewery?name=<Brewery>`; drafts intentionally fall back to `#BreweryHashtag` rather than tagging the wrong account. |
| Instagram post marked `skipped` | Check-in has no real photo URL. | Expected behaviour — Hoplogger does not generate synthetic images for Instagram. |
| Meta Graph API permission errors | Token expired or missing `instagram_content_publish` / `pages_manage_posts`. | Regenerate token in Meta Graph API Explorer and re-test in **Credentials File**. |
| `GITHUB_TOKEN` missing when attempting PRs | Secret not set in hosting environment. | Add `GITHUB_TOKEN` in **Settings > Secrets** (never paste tokens into source files). |
| After deploying code updates, old behaviour persists | Server process needs restart. | Restart the Node.js server (`restart_dev_server` in AI Studio, or restart the service/container in self-hosted setups). |

### Routine Maintenance & Backups

- Back up `data/` regularly if you want to preserve `checkins.json`, `posted_checkins.json`, `bluesky_discover.json` (especially learned hashtags and `repliedHistory`), `personalities.json`, and `untappd_history.json` — keep backups private because `data/credentials.json` holds secrets.
- Verify health quickly with:
  - `npm run lint` (`tsc --noEmit`)
  - `npm run build` (`vite build`)
  - `GET /api/logs` for recent runtime warnings/errors.
  - `GET /api/bluesky/discover` to confirm `repliedHistoryCount` and `settings.nextScanAt`.

---

## 11. Security & Privacy Notes

- **Secrets Handling:** Keep `GEMINI_API_KEY` and `GITHUB_TOKEN` in environment variables/Secrets only; never commit `data/credentials.json`, `.env`, or PAT tokens.
- **Input & URL Safety:** External links and avatar/photo URLs are sanitised (`http(s)://` only) before rendering or fetching; photo inspection enforces an 8s timeout and 4 MB maximum payload.
- **Static Legal Compliance:** `/legal`, `/privacy-policy`, `/terms-of-service`, and `/data-deletion` (plus Meta deletion callback `POST /data-deletion`) are served directly by Express and checkable via `POST /api/legal/verify`.
- **Single-User Model:** Hoplogger stores credentials and state in flat local JSON files intended for a single trusted operator. If exposing publicly to multiple users, add authentication, move secrets to a dedicated secret manager, and migrate `data/*.json` to a multi-user database.

---

## 12. Known Limitations & Roadmap Notes

- **Single-Instance File Persistence:** `data/*.json` storage assumes a single Node.js process and ephemeral in-memory caches (`breweryBlueskyCache`, `blueskyHandleDidCache`, `servingInspectionCache`, `beerLookupCache`).
- **Untappd Public HTML Coupling:** Scraping relies on Untappd's public markup; layout changes on Untappd may require selector updates in `server.ts`.
- **Bluesky Author Feed Sync Depth:** `syncRepliedPostsFromBluesky` scans up to 3 pages (~300 posts/replies) per Discover scan; older replies remain guarded by `repliedHistory` and the live `getPostThread` pre-post check.
- **Related Documentation:** Keep `README.md` aligned as features land on `main`. Note that feature branches should be reviewed alongside any open PRs (such as Untappd favourites / reply fixes and brewery `@mentions`) before merging.
