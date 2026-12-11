# Hoplogger 🍻

**Hoplogger** is an automated craft beer social publisher that bridges **Untappd**, **Bluesky**, and **Instagram**. It monitors check-ins from Untappd account `@Albiwan`, extracts the beer name, brewery, style, venue, star rating, personal tasting comments, and check-in photography, converts the review into engaging, natural-language social copy in your chosen tone using **Gemini AI**, and broadcasts the posts to Bluesky (`hoplogger.bsky.social`) and Instagram (`hoplogger101@gmail.com`).

---

## 🌟 Architecture & Pipeline

```text
[Untappd Check-in (@Albiwan)]
          │
          ▼
 [Cheerio Scraper / Feed Engine]
          │
          ▼
 [Gemini 4 AI Copy Converter] ──> Crafts natural, fun posts (Bluesky <= 300 chars, Instagram rich caption)
          │
    ┌─────┴─────────────────────┐
    ▼                           ▼
[Bluesky Publisher]      [Instagram Publisher]
(ATProto XRPC Service)   (Media & Caption Dispatcher)
    │                           │
    └─────────────┬─────────────┘
                  ▼
   [Local History & Audit Logs]
```

---

## 📸 Assets Guide & Maintenance

All visual photography assets reside in `src/assets/images/`:

| Asset File | Purpose & Usage | Maintenance Instructions |
| :--- | :--- | :--- |
| `hoplogger_hero_banner_*.jpg` | Taproom craft beer tasting flight on oak wood with filament lighting. Used as the main header visual and fallback tasting flight photo. | 16:9 ratio. Replace with any high-resolution horizontal brewery photo. |
| `hoplogger_beer_checkin_*.jpg` | Crisp hazy double IPA in glassware on a sunlit brewery patio with condensation beads. Primary check-in image for Pale Ales & NEIPAs. | 4:3 ratio. Optimal for feed cards and Instagram square/4:3 crops. |
| `hoplogger_craft_pour_*.jpg` | Fresh imperial dark stout pour with velvety tan head and rustic pub backdrop. Used for stouts, porters, and evening winter check-ins. | 1:1 ratio. Optimal for avatars, square Instagram posts, and dark ales. |

### How to Maintain & Update Assets
- **Adding New Photos**: Drop high-resolution `.jpg` or `.png` files into `src/assets/images/`.
- **Referencing in Code**: Always reference unbundled assets using root-relative path strings (e.g. `src="/src/assets/images/my_photo.jpg"`).
- **Vite Bundler Sync**: `vite.config.ts` includes a build hook (`copy-unbundled-src-assets`) that automatically syncs `src/assets/images/` to `dist/src/assets/images/` during production builds.

---

## 🔑 Credentials Configuration

Hoplogger stores account credentials in a separate, isolated JSON file as specified in system requirements:

📁 **Location**: `data/credentials.json`

```json
{
  "untappd": {
    "username": "Albiwan",
    "password": "<YOUR_UNTAPPD_PASSWORD>",
    "profileUrl": "https://untappd.com/user/Albiwan",
    "displayName": "Albiwan",
    "autoScrape": true
  },
  "bluesky": {
    "identifier": "hoplogger.bsky.social",
    "password": "<YOUR_BLUESKY_APP_PASSWORD>",
    "service": "https://bsky.social",
    "enabled": true
  },
  "instagram": {
    "username": "hoplogger101@gmail.com",
    "password": "<YOUR_INSTAGRAM_PASSWORD>",
    "enabled": true
  },
  "content": {
    "defaultTone": "vibrant",
    "customToneNotes": ""
  },
  "polling": {
    "intervalMinutes": 30,
    "active": true
  }
}
```

### Modifying Credentials
You can update credentials in two ways:
1. **Via UI**: Click **Credentials File** in the top navigation bar to open the in-app credentials editor and save changes directly to disk.
2. **Via File**: Edit `data/credentials.json` directly. The server automatically re-reads the configuration and restarts the polling timer.

> **Note on Bluesky Authentication**: If your Bluesky account has 2FA enabled or restricts direct password sign-in, create an **App Password** at [bsky.app/settings/app-passwords](https://bsky.app/settings/app-passwords) and enter it in `data/credentials.json`.

---

## ⏱️ Polling Engine, Deduplication & Photo Policy

Hoplogger includes an automated polling engine and agent pipeline (`server.ts`) operating under strict production rules:
- **Latest Check-in Only**: The agent inspects strictly the topmost/latest check-in from Albiwan's Untappd feed.
- **Deduplication Registry (`data/posted_checkins.json`)**: Tracks every check-in ID that has ever been published. If the latest check-in was already posted, the agent logs an audit note and skips execution to **never repeat a post**.
- **Strict No-Photo Policy**: If an Untappd check-in does not include a photo, Hoplogger **never creates or fabricates an artificial picture**. In this case:
  - **Bluesky**: Publishes as an authentic, high-engagement text-only post.
  - **Instagram**: Since Instagram requires media, Instagram posting is cleanly skipped with an audit log entry.
- **Selectable Post Tones**: Choose the style of every post — **Vibrant**, **Funny**, **Informative**, **Casual**, **Connoisseur**, or **Short & Punchy** — plus an optional custom direction note. Set a saved default tone for scheduled polls and agent runs in the dashboard toolbar or credentials modal, or switch tone on any individual check-in to regenerate and save fresh copy.
- **Default Polling Cadence**: Every 30 minutes (configurable from 5m to 1440m via UI or `data/credentials.json`).
- **Loop Sequence**:
  1. Polls `https://untappd.com/user/Albiwan` and inspects the single latest check-in.
  2. Queries `data/posted_checkins.json` — skips if already posted.
  3. If new, extracts beer, brewery, venue, rating, comment notes, and authentic photo (if present).
  4. Calls Gemini AI (`gemini-4-hydrogen`) using the selected tone and any optional style notes.
  5. Broadcasts to Bluesky ATProto XRPC endpoint (`com.atproto.repo.createRecord`).
  6. Dispatches to Instagram (only if an authentic photo exists).
  7. Records check-in ID in `data/posted_checkins.json` and updates `data/agent_logs.json`.

You can also trigger the loop immediately on demand via the **Execute Full Agent Loop** button in the dashboard or via `POST /api/agent/run`.

---

## 🛠️ Local Development & Deployment

### Prerequisites
- Node.js >= 20.0.0
- npm >= 9.0.0
- Gemini API Key set in environment: `GEMINI_API_KEY`

### Commands
```bash
# Install dependencies
npm install

# Start full-stack development server on port 3000 (Express + Vite)
npm run dev

# Compile TypeScript and build production bundle
npm run build

# Start production server
npm run start

# Type check codebase
npm run lint
```

---

## 📂 Project Structure

```text
├── data/
│   ├── credentials.json       # Stored credentials for Untappd, Bluesky & Instagram
│   ├── checkins.json          # Checked-in beers history and published posts
│   └── agent_logs.json        # Real-time agent loop execution audit logs
├── src/
│   ├── assets/images/         # High-resolution craft beer visual assets
│   ├── components/
│   │   ├── Navbar.tsx         # Top bar navigation & action controls
│   │   ├── AgentRunner.tsx    # Live pipeline progress & scheduler status
│   │   ├── CheckinViewer.tsx  # Side-by-side Untappd review vs. Social posts
│   │   ├── CheckinsHistory.tsx# Searchable feed of all past check-ins
│   │   ├── AgentLogs.tsx      # Terminal-style audit log console
│   │   ├── CredentialsModal.tsx# In-app editor for data/credentials.json
│   │   └── NewCheckinModal.tsx# Form to log/simulate fresh test check-ins
│   ├── App.tsx                # Main app layout and event coordination
│   ├── types.ts               # Core TypeScript interface definitions
│   └── index.css              # Tailwind CSS imports & typography
├── server.ts                  # Express backend with Untappd scraper, Gemini AI,
│                              # ATProto XRPC publisher & polling engine
├── vite.config.ts             # Vite bundler configuration & asset copy hook
└── package.json               # Full-stack dependencies and scripts
```

---

## 🍻 License & Credits
Crafted for **Albiwan** craft beer logs. Powered by Google AI Studio, Express, React, Tailwind CSS, Cheerio, and the AT Protocol.
