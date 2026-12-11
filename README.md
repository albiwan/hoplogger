# Hoplogger 🍻

**Hoplogger** is an automated craft beer social publisher that bridges **Untappd**, **Bluesky**, and **Instagram**. It monitors check-ins from Untappd account `@albwan` (`Albiwan`), extracts the beer name, brewery, style, venue, star rating, personal tasting comments, and check-in photography, converts the review into engaging, natural-language social copy using **Gemini AI**, and broadcasts the posts to Bluesky (`hoplogger.bsky.social`) and Instagram (`hoplogger101@gmail.com`).

---

## 🌟 Architecture & Pipeline

```text
[Untappd Check-in (@albwan)]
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
    "username": "albwan",
    "password": "Alexander1",
    "profileUrl": "https://untappd.com/home",
    "displayName": "Albiwan",
    "autoScrape": true
  },
  "bluesky": {
    "identifier": "hoplogger.bsky.social",
    "password": "Alexander1",
    "service": "https://bsky.social",
    "enabled": true
  },
  "instagram": {
    "username": "hoplogger101@gmail.com",
    "password": "Alexander1",
    "enabled": true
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

## ⏱️ Polling Engine & Agent Loop

Hoplogger includes a background cron/interval runner (`server.ts`) that runs continuously:
- **Default Interval**: Every 30 minutes (configurable from 5m to 1440m).
- **Loop Sequence**:
  1. Polls `https://untappd.com/user/albwan`.
  2. Extracts the newest beer check-in, star rating, review comment, and photo.
  3. Checks deduplication table to avoid double-posting the same check-in ID.
  4. Calls Gemini AI (`gemini-4-hydrogen`) with tasting notes, venue, and score.
  5. Publishes post to Bluesky ATProto XRPC endpoint (`com.atproto.repo.createRecord`).
  6. Dispatches media post to Instagram with full hashtags and conversational prompt.
  7. Appends full execution details to `data/agent_logs.json` and updates `data/checkins.json`.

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
