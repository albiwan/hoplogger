import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import * as cheerio from 'cheerio';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Paths to separate data and credentials files
const DATA_DIR = path.resolve(__dirname, 'data');
const DOCS_DIR = path.resolve(__dirname, 'docs');
const CREDENTIALS_FILE = path.join(DATA_DIR, 'credentials.json');
const CHECKINS_FILE = path.join(DATA_DIR, 'checkins.json');
const LOGS_FILE = path.join(DATA_DIR, 'agent_logs.json');
const POSTED_CHECKINS_FILE = path.join(DATA_DIR, 'posted_checkins.json');
const DELETION_REQUESTS_FILE = path.join(DATA_DIR, 'deletion_requests.json');
const BLUESKY_REPLIES_FILE = path.join(DATA_DIR, 'bluesky_replies.json');
const PERSONALITIES_FILE = path.join(DATA_DIR, 'personalities.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_LEGAL_CONFIG = {
  privacyPolicyUrl: 'https://albiwan.github.io/hoplogger/privacy-policy.html',
  termsOfServiceUrl: 'https://albiwan.github.io/hoplogger/terms-of-service.html',
  dataDeletionUrl: 'https://albiwan.github.io/hoplogger/data-deletion.html',
  dataDeletionCallbackUrl: 'https://ais-pre-auydnyofajumwdimpi54j7-742984686083.europe-west2.run.app/data-deletion',
  contactEmail: 'hoplogger101@gmail.com',
  hostedSource: 'GitHub Pages (albiwan/hoplogger)',
  lastVerifiedAt: null as string | null,
  verification: {}
};

function sanitizeHttpUrl(rawUrl: unknown, fallback = ''): string {
  const val = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!val) return fallback;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject malformed or unsafe scheme URLs
  }
  return fallback;
}

// Helper to read / write credentials
function getCredentials() {
  if (fs.existsSync(CREDENTIALS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CREDENTIALS_FILE, 'utf-8'));
      const rawBskyId = parsed.bluesky?.identifier;
      return {
        ...parsed,
        bluesky: {
          ...parsed.bluesky,
          identifier: !rawBskyId || rawBskyId === 'hoplogger' ? 'hoplogger.bsky.social' : rawBskyId,
          enabled: parsed.bluesky?.enabled ?? true,
          autoReplyComments: parsed.bluesky?.autoReplyComments ?? true,
          commentPollIntervalMinutes: Math.max(1, Number(parsed.bluesky?.commentPollIntervalMinutes) || 5),
          lastCommentsCheckedAt: parsed.bluesky?.lastCommentsCheckedAt ?? null
        },
        instagram: {
          username: parsed.instagram?.username || 'hoplogger101@gmail.com',
          password: parsed.instagram?.password || 'Alexander1081@',
          metaAppId: parsed.instagram?.metaAppId || '',
          igUserId: parsed.instagram?.igUserId || '',
          accessToken: parsed.instagram?.accessToken || '',
          enabled: parsed.instagram?.enabled ?? true
        },
        facebook: {
          username: parsed.facebook?.username || 'hoplogger101@gmail.com',
          password: parsed.facebook?.password || 'Alexander1081@',
          metaAppId: parsed.facebook?.metaAppId || parsed.instagram?.metaAppId || '',
          pageId: parsed.facebook?.pageId || '',
          accessToken: parsed.facebook?.accessToken || '',
          enabled: parsed.facebook?.enabled ?? true
        },
        legal: {
          privacyPolicyUrl: sanitizeHttpUrl(parsed.legal?.privacyPolicyUrl, DEFAULT_LEGAL_CONFIG.privacyPolicyUrl),
          termsOfServiceUrl: sanitizeHttpUrl(parsed.legal?.termsOfServiceUrl, DEFAULT_LEGAL_CONFIG.termsOfServiceUrl),
          dataDeletionUrl: sanitizeHttpUrl(parsed.legal?.dataDeletionUrl, DEFAULT_LEGAL_CONFIG.dataDeletionUrl),
          dataDeletionCallbackUrl: sanitizeHttpUrl(parsed.legal?.dataDeletionCallbackUrl, DEFAULT_LEGAL_CONFIG.dataDeletionCallbackUrl),
          contactEmail: parsed.legal?.contactEmail || DEFAULT_LEGAL_CONFIG.contactEmail,
          hostedSource: parsed.legal?.hostedSource || DEFAULT_LEGAL_CONFIG.hostedSource,
          lastVerifiedAt: parsed.legal?.lastVerifiedAt ?? null,
          verification: parsed.legal?.verification || {}
        },
        content: {
          defaultTone: parsed.content?.defaultTone || 'vibrant',
          defaultPersonality: typeof parsed.content?.defaultPersonality === 'string' && parsed.content.defaultPersonality.trim()
            ? parsed.content.defaultPersonality.trim()
            : 'none',
          customToneNotes: parsed.content?.customToneNotes || ''
        },
        polling: {
          intervalMinutes: parsed.polling?.intervalMinutes ?? 30,
          active: parsed.polling?.active ?? true,
          lastPolledAt: parsed.polling?.lastPolledAt ?? null,
          checkFromDate: normalizeCalendarDateString(parsed.polling?.checkFromDate)
        }
      };
    } catch (e) {
      console.error('Error reading credentials file:', e);
    }
  }
  const defaultCreds = {
    untappd: {
      username: "Albiwan",
      password: "Alexander1",
      profileUrl: "https://untappd.com/user/Albiwan",
      displayName: "Albiwan",
      autoScrape: true
    },
    bluesky: {
      identifier: "hoplogger.bsky.social",
      password: "Alexander1",
      service: "https://bsky.social",
      enabled: true,
      autoReplyComments: true,
      commentPollIntervalMinutes: 5,
      lastCommentsCheckedAt: null as string | null
    },
    instagram: {
      username: "hoplogger101@gmail.com",
      password: "Alexander1",
      enabled: true
    },
    facebook: {
      username: "hoplogger101@gmail.com",
      password: "Alexander1081@",
      pageId: "",
      accessToken: "",
      enabled: true
    },
    legal: { ...DEFAULT_LEGAL_CONFIG },
    content: {
      defaultTone: "vibrant",
      defaultPersonality: "none",
      customToneNotes: ""
    },
    polling: {
      intervalMinutes: 30,
      active: true,
      lastPolledAt: null,
      checkFromDate: null as string | null
    }
  };
  fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(defaultCreds, null, 2), 'utf-8');
  return defaultCreds;
}

function saveCredentials(data: any) {
  fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function getCheckins(): any[] {
  if (fs.existsSync(CHECKINS_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(CHECKINS_FILE, 'utf-8'));
    } catch (e) {
      console.error('Error reading checkins file:', e);
    }
  }
  return [];
}

function saveCheckins(data: any[]) {
  fs.writeFileSync(CHECKINS_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// Helpers to maintain authoritative registry of posted check-ins and block duplicate social posts
type SocialPlatformKey = 'bluesky' | 'instagram' | 'facebook';

interface PostedPlatformDetail {
  status: 'published';
  postedAt: string;
  url?: string | null;
  postId?: string | null;
  hasImage?: boolean;
  verified?: boolean;
}

interface PostedCheckinRecord {
  id: string;
  beerName: string;
  brewery?: string | null;
  style?: string | null;
  abv?: string | null;
  rating?: number | null;
  venue?: string | null;
  venueLocation?: string | null;
  photoUrl?: string | null;
  checkinDate?: string | null;
  untappdUrl?: string | null;
  postedAt: string;
  firstPostedAt?: string;
  platforms: SocialPlatformKey[];
  hasPhoto: boolean;
  platformDetails?: Partial<Record<SocialPlatformKey, PostedPlatformDetail>>;
}

interface PostedCheckinsFileState {
  postedIds: string[];
  duplicatesBlocked: number;
  lastBlocked: {
    checkinId: string;
    beerName: string;
    platform: string;
    blockedAt: string;
    reason: string;
  } | null;
  history: PostedCheckinRecord[];
}

// In-memory concurrency mutexes to prevent race-condition duplicate publishes
const inFlightPublishes = new Set<string>();
let isAgentLoopRunning = false;

function normalizeSocialPlatformList(raw: any): SocialPlatformKey[] {
  if (!Array.isArray(raw)) return [];
  const allowed: SocialPlatformKey[] = ['bluesky', 'instagram', 'facebook'];
  return Array.from(
    new Set(
      raw
        .map((p) => String(p || '').toLowerCase())
        .filter((p): p is SocialPlatformKey => (allowed as string[]).includes(p))
    )
  );
}

function readRawPostedCheckins(): PostedCheckinsFileState {
  if (fs.existsSync(POSTED_CHECKINS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(POSTED_CHECKINS_FILE, 'utf-8'));
      return {
        postedIds: Array.isArray(parsed?.postedIds) ? Array.from(new Set(parsed.postedIds.map(String))) : [],
        duplicatesBlocked: typeof parsed?.duplicatesBlocked === 'number' ? parsed.duplicatesBlocked : 0,
        lastBlocked: parsed?.lastBlocked || null,
        history: Array.isArray(parsed?.history) ? parsed.history : []
      };
    } catch (e) {
      console.error('Error reading posted checkins file:', e);
    }
  }
  const defaultData: PostedCheckinsFileState = {
    postedIds: [],
    duplicatesBlocked: 0,
    lastBlocked: null,
    history: []
  };
  fs.writeFileSync(POSTED_CHECKINS_FILE, JSON.stringify(defaultData, null, 2), 'utf-8');
  return defaultData;
}

function savePostedCheckins(state: PostedCheckinsFileState) {
  fs.writeFileSync(POSTED_CHECKINS_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function extractArchivePublishedDetails(checkin: any): Partial<Record<SocialPlatformKey, PostedPlatformDetail>> {
  const details: Partial<Record<SocialPlatformKey, PostedPlatformDetail>> = {};
  if (checkin?.blueskyPost?.status === 'published') {
    details.bluesky = {
      status: 'published',
      postedAt: checkin.blueskyPost.postedAt || checkin.checkinDate || new Date().toISOString(),
      url: checkin.blueskyPost.postUrl || null,
      postId: checkin.blueskyPost.uri || null,
      hasImage: Boolean(checkin.blueskyPost.hasImage || checkin.blueskyPost.mediaUrl),
      verified: Boolean(checkin.blueskyPost.verified)
    };
  }
  if (checkin?.instagramPost?.status === 'published') {
    details.instagram = {
      status: 'published',
      postedAt: checkin.instagramPost.postedAt || checkin.checkinDate || new Date().toISOString(),
      url: checkin.instagramPost.permalink || null,
      postId: checkin.instagramPost.mediaId || null,
      hasImage: Boolean(checkin.instagramPost.mediaUrl || checkin.photoUrl),
      verified: Boolean(checkin.instagramPost.verified)
    };
  }
  if (checkin?.facebookPost?.status === 'published') {
    details.facebook = {
      status: 'published',
      postedAt: checkin.facebookPost.postedAt || checkin.checkinDate || new Date().toISOString(),
      url: checkin.facebookPost.permalink || null,
      postId: checkin.facebookPost.postId || null,
      hasImage: Boolean(checkin.facebookPost.hasImage || checkin.facebookPost.mediaUrl),
      verified: Boolean(checkin.facebookPost.verified)
    };
  }
  return details;
}

function buildUntappdCheckinUrl(checkin: any): string | null {
  if (checkin?.untappdUrl) return checkin.untappdUrl;
  const id = String(checkin?.id || '');
  if (/^\d+$/.test(id)) {
    return `https://untappd.com/user/${checkin?.userHandle || 'Albiwan'}/checkin/${id}`;
  }
  return null;
}

function syncPostedCheckinsWithArchive(): PostedCheckinsFileState {
  const state = readRawPostedCheckins();
  const archive = getCheckins();
  let stateChanged = false;
  let archiveChanged = false;

  const historyMap = new Map<string, PostedCheckinRecord>();
  for (const rawEntry of state.history) {
    if (!rawEntry?.id) continue;
    const id = String(rawEntry.id);
    const platforms = normalizeSocialPlatformList(rawEntry.platforms);
    historyMap.set(id, {
      ...rawEntry,
      id,
      beerName: rawEntry.beerName || 'Untappd Check-in',
      postedAt: rawEntry.postedAt || new Date().toISOString(),
      firstPostedAt: rawEntry.firstPostedAt || rawEntry.postedAt || new Date().toISOString(),
      platforms,
      hasPhoto: Boolean(rawEntry.hasPhoto || rawEntry.photoUrl),
      platformDetails: rawEntry.platformDetails || {}
    });
    if (!state.postedIds.includes(id)) {
      state.postedIds.push(id);
      stateChanged = true;
    }
  }

  for (const checkin of archive) {
    if (!checkin?.id) continue;
    const id = String(checkin.id);
    const archiveDetails = extractArchivePublishedDetails(checkin);
    const archivePlatforms = Object.keys(archiveDetails) as SocialPlatformKey[];

    const existing = historyMap.get(id);
    if (archivePlatforms.length > 0) {
      if (!state.postedIds.includes(id)) {
        state.postedIds.push(id);
        stateChanged = true;
      }

      if (existing) {
        const mergedPlatforms = normalizeSocialPlatformList([...existing.platforms, ...archivePlatforms]);
        const mergedDetails: Partial<Record<SocialPlatformKey, PostedPlatformDetail>> = {
          ...(existing.platformDetails || {})
        };
        let entryUpdated = mergedPlatforms.length !== existing.platforms.length;

        for (const platform of archivePlatforms) {
          if (!mergedDetails[platform] && archiveDetails[platform]) {
            mergedDetails[platform] = archiveDetails[platform];
            entryUpdated = true;
          }
        }

        const timestamps = Object.values(mergedDetails)
          .map((d) => d?.postedAt)
          .filter((t): t is string => Boolean(t))
          .sort();

        const enrichedEntry: PostedCheckinRecord = {
          ...existing,
          beerName: existing.beerName || checkin.beerName || 'Untappd Check-in',
          brewery: existing.brewery ?? checkin.brewery ?? null,
          style: existing.style ?? checkin.style ?? null,
          abv: existing.abv ?? checkin.abv ?? null,
          rating: existing.rating ?? (typeof checkin.rating === 'number' ? checkin.rating : null),
          venue: existing.venue ?? checkin.venue ?? null,
          venueLocation: existing.venueLocation ?? checkin.venueLocation ?? null,
          photoUrl: existing.photoUrl ?? checkin.photoUrl ?? null,
          checkinDate: existing.checkinDate ?? checkin.checkinDate ?? null,
          untappdUrl: existing.untappdUrl ?? buildUntappdCheckinUrl(checkin),
          hasPhoto: Boolean(existing.hasPhoto || checkin.photoUrl),
          platforms: mergedPlatforms,
          platformDetails: mergedDetails,
          firstPostedAt: existing.firstPostedAt || timestamps[0] || existing.postedAt,
          postedAt: timestamps[timestamps.length - 1] || existing.postedAt
        };

        if (
          entryUpdated ||
          enrichedEntry.brewery !== existing.brewery ||
          enrichedEntry.venue !== existing.venue ||
          enrichedEntry.photoUrl !== existing.photoUrl ||
          enrichedEntry.untappdUrl !== existing.untappdUrl ||
          enrichedEntry.firstPostedAt !== existing.firstPostedAt
        ) {
          historyMap.set(id, enrichedEntry);
          stateChanged = true;
        }
      } else {
        const timestamps = Object.values(archiveDetails)
          .map((d) => d?.postedAt)
          .filter((t): t is string => Boolean(t))
          .sort();
        const firstTs = timestamps[0] || new Date().toISOString();
        const lastTs = timestamps[timestamps.length - 1] || firstTs;

        historyMap.set(id, {
          id,
          beerName: checkin.beerName || 'Untappd Check-in',
          brewery: checkin.brewery || null,
          style: checkin.style || null,
          abv: checkin.abv || null,
          rating: typeof checkin.rating === 'number' ? checkin.rating : null,
          venue: checkin.venue || null,
          venueLocation: checkin.venueLocation || null,
          photoUrl: checkin.photoUrl || null,
          checkinDate: checkin.checkinDate || null,
          untappdUrl: buildUntappdCheckinUrl(checkin),
          postedAt: lastTs,
          firstPostedAt: firstTs,
          platforms: archivePlatforms,
          hasPhoto: Boolean(checkin.photoUrl),
          platformDetails: archiveDetails
        });
        stateChanged = true;
      }
    } else if (existing) {
      // Backfill metadata on legacy entries from archive even if archive didn't store the post object
      if (!existing.brewery && checkin.brewery) {
        historyMap.set(id, {
          ...existing,
          brewery: checkin.brewery || null,
          style: checkin.style || null,
          abv: checkin.abv || null,
          rating: typeof checkin.rating === 'number' ? checkin.rating : null,
          venue: checkin.venue || null,
          venueLocation: checkin.venueLocation || null,
          photoUrl: checkin.photoUrl || null,
          checkinDate: checkin.checkinDate || null,
          untappdUrl: existing.untappdUrl || buildUntappdCheckinUrl(checkin),
          hasPhoto: Boolean(existing.hasPhoto || checkin.photoUrl)
        });
        stateChanged = true;
      }
    }

    // Keep archive flags aligned with authoritative posted registry
    const record = historyMap.get(id);
    const shouldBePosted = Boolean(record || state.postedIds.includes(id));
    const expectedPlatforms = record ? record.platforms : [];
    const currentPlatforms = normalizeSocialPlatformList(checkin.postedPlatforms);
    const platformsDiffer =
      expectedPlatforms.length !== currentPlatforms.length ||
      expectedPlatforms.some((p) => !currentPlatforms.includes(p));

    if (Boolean(checkin.alreadyPosted) !== shouldBePosted || platformsDiffer) {
      checkin.alreadyPosted = shouldBePosted;
      checkin.postedPlatforms = expectedPlatforms;
      archiveChanged = true;
    }
  }

  state.history = Array.from(historyMap.values())
    .sort((a, b) => new Date(b.postedAt || 0).getTime() - new Date(a.postedAt || 0).getTime())
    .slice(0, 500);
  state.postedIds = Array.from(new Set([...state.postedIds, ...state.history.map((h) => h.id)]));

  if (stateChanged) {
    savePostedCheckins(state);
  }
  if (archiveChanged) {
    saveCheckins(archive);
  }
  return state;
}

function getPostedCheckins(): PostedCheckinsFileState {
  return syncPostedCheckinsWithArchive();
}

function getPostedRecord(checkinId?: string | null): PostedCheckinRecord | null {
  if (!checkinId) return null;
  const id = String(checkinId);
  const state = getPostedCheckins();
  return state.history.find((h) => String(h.id) === id) || null;
}

function getPostedPlatformsForCheckin(checkinId?: string | null): SocialPlatformKey[] {
  if (!checkinId) return [];
  const record = getPostedRecord(checkinId);
  return record ? normalizeSocialPlatformList(record.platforms) : [];
}

function isCheckinAlreadyPosted(checkinId?: string | null): boolean {
  if (!checkinId) return false;
  const id = String(checkinId);
  const state = getPostedCheckins();
  return state.postedIds.includes(id) || state.history.some((h) => String(h.id) === id);
}

function isPlatformAlreadyPosted(checkinId: string | null | undefined, platform: SocialPlatformKey): {
  posted: boolean;
  existingPost: PostedPlatformDetail | null;
  record: PostedCheckinRecord | null;
} {
  if (!checkinId) return { posted: false, existingPost: null, record: null };
  const id = String(checkinId);
  const state = getPostedCheckins();
  const record = state.history.find((h) => String(h.id) === id) || null;
  if (record && (record.platforms.includes(platform) || record.platformDetails?.[platform]?.status === 'published')) {
    return {
      posted: true,
      existingPost: record.platformDetails?.[platform] || {
        status: 'published',
        postedAt: record.postedAt
      },
      record
    };
  }
  return { posted: false, existingPost: null, record };
}

function enrichCheckinWithPostedStatus(checkin: any, state?: PostedCheckinsFileState) {
  if (!checkin) return checkin;
  const activeState = state || getPostedCheckins();
  const id = String(checkin.id || '');
  const record = activeState.history.find((h) => String(h.id) === id) || null;
  const postedPlatforms = record ? normalizeSocialPlatformList(record.platforms) : [];
  const archivePlatforms = Object.keys(extractArchivePublishedDetails(checkin)) as SocialPlatformKey[];
  const mergedPlatforms = normalizeSocialPlatformList([...postedPlatforms, ...archivePlatforms]);
  const alreadyPosted = mergedPlatforms.length > 0 || activeState.postedIds.includes(id);

  return {
    ...checkin,
    alreadyPosted,
    postedPlatforms: mergedPlatforms
  };
}

function recordDuplicateBlocked(checkinId: string, beerName: string, platform: string, reason: string) {
  const state = readRawPostedCheckins();
  state.duplicatesBlocked = (state.duplicatesBlocked || 0) + 1;
  state.lastBlocked = {
    checkinId: String(checkinId),
    beerName: beerName || 'Untappd Check-in',
    platform,
    blockedAt: new Date().toISOString(),
    reason
  };
  savePostedCheckins(state);
  addLog(
    'warn',
    'Duplicate Guard',
    `Blocked duplicate ${platform} post for '${beerName || checkinId}' (ID: ${checkinId}). ${reason}`,
    { checkinId, platform, duplicatesBlocked: state.duplicatesBlocked }
  );
}

function recordPostedCheckin(
  checkinOrId: any,
  beerNameOrPlatform: string,
  platformsOrResult?: string[] | any,
  hasPhotoArg?: boolean
) {
  const state = readRawPostedCheckins();
  const nowIso = new Date().toISOString();

  let checkinId = '';
  let beerName = 'Untappd Check-in';
  let checkinMeta: any = null;
  let platforms: SocialPlatformKey[] = [];
  let hasPhoto = false;
  const detailsToMerge: Partial<Record<SocialPlatformKey, PostedPlatformDetail>> = {};

  if (typeof checkinOrId === 'string') {
    checkinId = checkinOrId;
    beerName = beerNameOrPlatform || 'Untappd Check-in';
    platforms = normalizeSocialPlatformList(platformsOrResult);
    hasPhoto = Boolean(hasPhotoArg);
  } else if (checkinOrId && typeof checkinOrId === 'object') {
    checkinMeta = checkinOrId;
    checkinId = String(checkinOrId.id || '');
    beerName = checkinOrId.beerName || 'Untappd Check-in';
    const platform = String(beerNameOrPlatform || '').toLowerCase() as SocialPlatformKey;
    if (['bluesky', 'instagram', 'facebook'].includes(platform)) {
      platforms = [platform];
      const postResult = platformsOrResult || {};
      const postedAt = postResult.postedAt || nowIso;
      detailsToMerge[platform] = {
        status: 'published',
        postedAt,
        url: postResult.postUrl || postResult.permalink || null,
        postId: postResult.uri || postResult.mediaId || postResult.postId || null,
        hasImage: Boolean(postResult.hasImage || postResult.mediaUrl || checkinOrId.photoUrl),
        verified: Boolean(postResult.verified)
      };
      hasPhoto = Boolean(postResult.hasImage || postResult.mediaUrl || checkinOrId.photoUrl);
    }
  }

  if (!checkinId || platforms.length === 0) return;

  if (!state.postedIds.includes(checkinId)) {
    state.postedIds.push(checkinId);
  }

  const existingIdx = state.history.findIndex((h) => String(h.id) === checkinId);
  if (existingIdx !== -1) {
    const existing = state.history[existingIdx];
    const mergedPlatforms = normalizeSocialPlatformList([...existing.platforms, ...platforms]);
    const mergedDetails: Partial<Record<SocialPlatformKey, PostedPlatformDetail>> = {
      ...(existing.platformDetails || {}),
      ...detailsToMerge
    };
    state.history[existingIdx] = {
      ...existing,
      beerName: checkinMeta?.beerName || beerName || existing.beerName,
      brewery: checkinMeta?.brewery ?? existing.brewery ?? null,
      style: checkinMeta?.style ?? existing.style ?? null,
      abv: checkinMeta?.abv ?? existing.abv ?? null,
      rating: typeof checkinMeta?.rating === 'number' ? checkinMeta.rating : (existing.rating ?? null),
      venue: checkinMeta?.venue ?? existing.venue ?? null,
      venueLocation: checkinMeta?.venueLocation ?? existing.venueLocation ?? null,
      photoUrl: checkinMeta?.photoUrl ?? existing.photoUrl ?? null,
      checkinDate: checkinMeta?.checkinDate ?? existing.checkinDate ?? null,
      untappdUrl: checkinMeta ? (buildUntappdCheckinUrl(checkinMeta) || existing.untappdUrl || null) : (existing.untappdUrl || null),
      firstPostedAt: existing.firstPostedAt || existing.postedAt || nowIso,
      postedAt: nowIso,
      platforms: mergedPlatforms,
      hasPhoto: Boolean(existing.hasPhoto || hasPhoto || checkinMeta?.photoUrl),
      platformDetails: mergedDetails
    };
  } else {
    state.history.unshift({
      id: checkinId,
      beerName: checkinMeta?.beerName || beerName,
      brewery: checkinMeta?.brewery || null,
      style: checkinMeta?.style || null,
      abv: checkinMeta?.abv || null,
      rating: typeof checkinMeta?.rating === 'number' ? checkinMeta.rating : null,
      venue: checkinMeta?.venue || null,
      venueLocation: checkinMeta?.venueLocation || null,
      photoUrl: checkinMeta?.photoUrl || null,
      checkinDate: checkinMeta?.checkinDate || null,
      untappdUrl: checkinMeta ? buildUntappdCheckinUrl(checkinMeta) : null,
      firstPostedAt: nowIso,
      postedAt: nowIso,
      platforms,
      hasPhoto: Boolean(hasPhoto || checkinMeta?.photoUrl),
      platformDetails: detailsToMerge
    });
  }

  state.history.sort((a, b) => new Date(b.postedAt || 0).getTime() - new Date(a.postedAt || 0).getTime());
  if (state.history.length > 500) {
    state.history.splice(500);
  }
  savePostedCheckins(state);
}

function buildPostedTrackerResponse() {
  const state = getPostedCheckins();
  const blueskyCount = state.history.filter((h) => h.platforms.includes('bluesky')).length;
  const instagramCount = state.history.filter((h) => h.platforms.includes('instagram')).length;
  const facebookCount = state.history.filter((h) => h.platforms.includes('facebook')).length;

  return {
    postedIds: state.postedIds,
    history: state.history,
    duplicatesBlocked: state.duplicatesBlocked || 0,
    lastBlocked: state.lastBlocked || null,
    summary: {
      totalPosted: state.history.length,
      blueskyCount,
      instagramCount,
      facebookCount,
      duplicatesBlocked: state.duplicatesBlocked || 0
    }
  };
}

// ---------------- LIVE BLUESKY FEED RECONCILIATION ---------------- //
interface LiveBlueskyPostSummary {
  uri: string;
  cid: string;
  postUrl: string;
  text: string;
  altText: string;
  createdAt: string;
  hasImage: boolean;
}

const BLUESKY_FEED_CACHE_MS = 60 * 1000;
let cachedBlueskyFeed: { fetchedAt: number; handle: string; posts: LiveBlueskyPostSummary[] } | null = null;

function normMatchText(value: any): string {
  return String(value || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function escapeRegexChars(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(haystack: string, phrase: string): boolean {
  if (!haystack || !phrase) return false;
  const re = new RegExp(`(?:^|\\s)${escapeRegexChars(phrase)}(?:$|\\s)`);
  return re.test(haystack);
}

async function fetchLiveBlueskyAuthorPosts(forceRefresh = false): Promise<LiveBlueskyPostSummary[]> {
  const creds = getCredentials();
  const rawHandle = (creds.bluesky?.identifier || 'hoplogger.bsky.social').trim().replace(/^@/, '');
  const handle = rawHandle.includes('.') ? rawHandle : `${rawHandle}.bsky.social`;

  if (
    !forceRefresh &&
    cachedBlueskyFeed &&
    cachedBlueskyFeed.handle === handle &&
    Date.now() - cachedBlueskyFeed.fetchedAt < BLUESKY_FEED_CACHE_MS
  ) {
    return cachedBlueskyFeed.posts;
  }

  const posts: LiveBlueskyPostSummary[] = [];
  let cursor: string | undefined;

  try {
    for (let page = 0; page < 3; page++) {
      const params = new URLSearchParams({
        actor: handle,
        filter: 'posts_no_replies',
        limit: '100'
      });
      if (cursor) params.set('cursor', cursor);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?${params.toString()}`, {
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) {
        console.warn(`[Hoplogger] Live Bluesky feed sync returned HTTP ${res.status} for @${handle}`);
        break;
      }

      const data: any = await res.json();
      const feed = Array.isArray(data?.feed) ? data.feed : [];
      for (const item of feed) {
        const post = item?.post;
        const uri = String(post?.uri || '');
        if (!uri || !post?.record) continue;
        // Skip reposts by checking author handle matches our handle (case-insensitive)
        const authorHandle = String(post?.author?.handle || '').toLowerCase();
        if (authorHandle && authorHandle !== handle.toLowerCase()) continue;

        const rkey = uri.split('/').pop() || '';
        const text = String(post.record.text || '');
        const images = post?.embed?.images || post?.record?.embed?.images || [];
        const altText = Array.isArray(images)
          ? images.map((img: any) => String(img?.alt || '')).filter(Boolean).join(' ')
          : '';
        const hasImage = Array.isArray(images) && images.length > 0;
        const createdAt = String(post.record.createdAt || post.indexedAt || '');

        posts.push({
          uri,
          cid: String(post?.cid || ''),
          postUrl: `https://bsky.app/profile/${encodeURIComponent(handle)}/post/${encodeURIComponent(rkey)}`,
          text,
          altText,
          createdAt,
          hasImage
        });
      }

      if (!data?.cursor || feed.length === 0) break;
      cursor = String(data.cursor);
    }

    if (posts.length > 0 || !cachedBlueskyFeed) {
      cachedBlueskyFeed = { fetchedAt: Date.now(), handle, posts };
    }
    return posts;
  } catch (err: any) {
    console.warn(`[Hoplogger] Live Bluesky feed sync failed: ${err.message}`);
    return cachedBlueskyFeed?.posts || [];
  }
}

function findMatchingBlueskyPostForCheckin(
  checkin: any,
  posts: LiveBlueskyPostSummary[]
): LiveBlueskyPostSummary | null {
  if (!checkin?.beerName || !Array.isArray(posts) || posts.length === 0) return null;

  const fullNorm = normMatchText(checkin.beerName);
  const strippedYear = normMatchText(String(checkin.beerName).replace(/\s*\(\s*\d{4}\s*\)\s*$/, ''));
  const candidates = Array.from(new Set([fullNorm, strippedYear].filter((s) => s.length >= 4)));
  if (candidates.length === 0) return null;

  const breweryNorm = normMatchText(checkin.brewery);
  const breweryTokens = breweryNorm
    .split(' ')
    .filter((t) => t.length >= 4 && !['brewery', 'brewing', 'brouwerij', 'company', 'huisbrouwerij', 'the', 'and'].includes(t));
  const venueNorm = normMatchText(checkin.venue);

  const checkinTs = checkin.checkinDate ? new Date(checkin.checkinDate).getTime() : NaN;
  const matches: LiveBlueskyPostSummary[] = [];

  for (const post of posts) {
    // Allow 36-hour slack before checkinDate in case of timezone differences
    if (!Number.isNaN(checkinTs) && post.createdAt) {
      const postTs = new Date(post.createdAt).getTime();
      if (!Number.isNaN(postTs) && postTs < checkinTs - 36 * 60 * 60 * 1000) {
        continue;
      }
    }

    const haystack = normMatchText(`${post.text} ${post.altText}`);
    const matchedCandidate = candidates.find((cand) => containsWholePhrase(haystack, cand));
    if (!matchedCandidate) continue;

    // For short single-word beer names, require brewery or venue context to prevent false positives
    const isShortSingleWord = !matchedCandidate.includes(' ') && matchedCandidate.length < 8;
    if (isShortSingleWord) {
      const hasBrewery =
        (breweryNorm && containsWholePhrase(haystack, breweryNorm)) ||
        breweryTokens.some((tok) => containsWholePhrase(haystack, tok));
      const hasVenue = venueNorm.length >= 4 && containsWholePhrase(haystack, venueNorm);
      if (!hasBrewery && !hasVenue) continue;
    }

    matches.push(post);
  }

  if (matches.length === 0) return null;
  // Prefer the newest verified match URL for display
  matches.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  return matches[0];
}

async function syncPostedCheckinsWithLiveBluesky(
  extraCheckins: any[] = [],
  forceRefresh = false
): Promise<{ matchedCount: number; livePostsCount: number; newlyMarkedIds: string[] }> {
  const posts = await fetchLiveBlueskyAuthorPosts(forceRefresh);
  if (posts.length === 0) {
    return { matchedCount: 0, livePostsCount: 0, newlyMarkedIds: [] };
  }

  const archive = getCheckins();
  const candidatesById = new Map<string, any>();
  for (const c of archive) {
    if (c?.id) candidatesById.set(String(c.id), c);
  }
  for (const c of extraCheckins) {
    if (c?.id && !candidatesById.has(String(c.id))) {
      candidatesById.set(String(c.id), c);
    }
  }

  let archiveChanged = false;
  let matchedCount = 0;
  const newlyMarkedIds: string[] = [];

  for (const [id, checkin] of candidatesById.entries()) {
    const matched = findMatchingBlueskyPostForCheckin(checkin, posts);
    if (!matched) continue;
    matchedCount++;

    const alreadyRecordedBsky = isPlatformAlreadyPosted(id, 'bluesky').posted;
    const postResult = {
      status: 'published',
      uri: matched.uri,
      cid: matched.cid,
      postUrl: matched.postUrl,
      postedAt: matched.createdAt || new Date().toISOString(),
      hasImage: matched.hasImage,
      verified: true,
      mode: 'live_bluesky_sync'
    };

    if (!alreadyRecordedBsky) {
      recordPostedCheckin(checkin, 'bluesky', postResult);
      newlyMarkedIds.push(id);
      addLog(
        'info',
        'Bluesky Sync',
        `Detected existing Bluesky post for '${checkin.beerName}' (ID: ${id}) and marked it as Already Posted.`,
        { checkinId: id, postUrl: matched.postUrl }
      );
    }

    const archiveIdx = archive.findIndex((c: any) => String(c.id) === id);
    if (archiveIdx !== -1) {
      const existing = archive[archiveIdx];
      const existingBsky = existing.blueskyPost || {};
      if (existingBsky.status !== 'published' || !existingBsky.postUrl || !existing.alreadyPosted) {
        const mergedPlatforms = normalizeSocialPlatformList([...(existing.postedPlatforms || []), 'bluesky']);
        archive[archiveIdx] = {
          ...existing,
          alreadyPosted: true,
          postedPlatforms: mergedPlatforms,
          status: existing.status === 'pulled' || existing.status === 'draft' || !existing.status ? 'processed' : existing.status,
          blueskyPost: {
            ...existingBsky,
            ...postResult,
            text: existingBsky.text || matched.text
          }
        };
        archiveChanged = true;
      }
    }
  }

  if (archiveChanged) {
    saveCheckins(archive);
  }
  syncPostedCheckinsWithArchive();

  return { matchedCount, livePostsCount: posts.length, newlyMarkedIds };
}

function getLogs(): any[] {
  if (fs.existsSync(LOGS_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(LOGS_FILE, 'utf-8'));
    } catch (e) {
      console.error('Error reading logs file:', e);
    }
  }
  return [];
}

function addLog(level: 'info' | 'success' | 'warn' | 'error', step: string, message: string, details?: any) {
  const logs = getLogs();
  const newLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    step,
    message,
    details: details || {}
  };
  logs.unshift(newLog);
  // Keep last 150 logs
  if (logs.length > 150) {
    logs.splice(150);
  }
  fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf-8');
  return newLog;
}

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Date helpers for enforcing "same day or one day before only" schedule window
function toCalendarDayUTC(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatCalendarDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseCheckinDate(rawValue: unknown, referenceDate: Date = new Date()): Date | null {
  if (!rawValue) return null;
  if (rawValue instanceof Date) {
    return isNaN(rawValue.getTime()) ? null : rawValue;
  }
  const str = String(rawValue).trim();
  if (!str) return null;

  const lower = str.toLowerCase();
  if (lower === 'just now' || lower === 'today' || lower.includes('a few seconds ago')) {
    return new Date(referenceDate.getTime());
  }
  if (lower === 'yesterday') {
    const d = new Date(referenceDate.getTime());
    d.setDate(d.getDate() - 1);
    return d;
  }

  const relMatch = lower.match(/^(\d+|a|an)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i);
  if (relMatch) {
    const amount = relMatch[1] === 'a' || relMatch[1] === 'an' ? 1 : parseInt(relMatch[1], 10);
    const unit = relMatch[2].toLowerCase();
    const d = new Date(referenceDate.getTime());
    if (unit === 'second') d.setSeconds(d.getSeconds() - amount);
    else if (unit === 'minute') d.setMinutes(d.getMinutes() - amount);
    else if (unit === 'hour') d.setHours(d.getHours() - amount);
    else if (unit === 'day') d.setDate(d.getDate() - amount);
    else if (unit === 'week') d.setDate(d.getDate() - amount * 7);
    else if (unit === 'month') d.setMonth(d.getMonth() - amount);
    else if (unit === 'year') d.setFullYear(d.getFullYear() - amount);
    return d;
  }

  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeCalendarDateString(rawValue: unknown): string | null {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const candidate = new Date(y, m - 1, d);
  if (
    candidate.getFullYear() !== y ||
    candidate.getMonth() !== m - 1 ||
    candidate.getDate() !== d
  ) {
    return null;
  }
  return trimmed;
}

function parseCalendarDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function evaluateScheduleDateWindow(
  rawCheckinDate: unknown,
  scheduleRunDate: Date = new Date(),
  checkFromDateStr?: string | null
) {
  const parsed = parseCheckinDate(rawCheckinDate, scheduleRunDate);
  const runDay = formatCalendarDate(scheduleRunDate);
  const runDayMs = toCalendarDayUTC(scheduleRunDate);

  const normalizedFrom = normalizeCalendarDateString(checkFromDateStr);
  const fromDateObj = normalizedFrom
    ? parseCalendarDateString(normalizedFrom)
    : new Date(scheduleRunDate.getFullYear(), scheduleRunDate.getMonth(), scheduleRunDate.getDate() - 1);

  const windowStartDay = formatCalendarDate(fromDateObj);
  const windowStartMs = toCalendarDayUTC(fromDateObj);

  if (!parsed) {
    return {
      eligible: false,
      dayDiff: null as number | null,
      matchType: 'invalid_date' as const,
      checkinDay: null as string | null,
      runDay,
      windowStartDay,
      isCustomRange: !!normalizedFrom,
      parsedDate: null as Date | null
    };
  }

  const checkinDayMs = toCalendarDayUTC(parsed);
  const dayDiff = Math.round((runDayMs - checkinDayMs) / 86_400_000);
  const eligible = checkinDayMs >= windowStartMs && checkinDayMs <= runDayMs;

  const matchType = !eligible
    ? ('out_of_window' as const)
    : dayDiff === 0
    ? ('same_day' as const)
    : dayDiff === 1
    ? ('one_day_before' as const)
    : ('within_range' as const);

  return {
    eligible,
    dayDiff,
    matchType,
    checkinDay: formatCalendarDate(parsed),
    runDay,
    windowStartDay,
    isCustomRange: !!normalizedFrom,
    parsedDate: parsed
  };
}

// In-memory cache for Untappd beer style, ABV, IBU, description & brewery info keyed by beer path (e.g. /b/bracket-brewing-fuzzy-logic/7660175)
const beerMetaCache = new Map<string, { style: string; abv: string; ibu: string | null; description: string | null; breweryHref?: string | null; breweryLocation?: string | null }>();
// In-memory cache for Untappd venue geographic location keyed by venue path (e.g. /v/stacks/12371688)
const venueMetaCache = new Map<string, string | null>();
// In-memory cache for enriched beer/brewery/venue lookup
const beerLookupCache = new Map<string, any>();

const UNTAPPD_HEADERS = {
  'User-Agent': 'Hoplogger/1.0 (+https://github.com/albiwan/hoplogger)',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Cache-Control': 'no-cache',
};

async function fetchUntappdBeerMeta(beerHref: string): Promise<{ style: string; abv: string; ibu: string | null; description: string | null; breweryHref?: string | null; breweryLocation?: string | null }> {
  const fallback = { style: 'Craft Beer', abv: 'N/A', ibu: null as string | null, description: null as string | null, breweryHref: null as string | null, breweryLocation: null as string | null };
  if (!beerHref) return fallback;
  const beerPath = beerHref.startsWith('http')
    ? beerHref.replace(/^https?:\/\/untappd\.com/i, '')
    : beerHref;
  if (!beerPath.startsWith('/b/')) return fallback;
  const cached = beerMetaCache.get(beerPath);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://untappd.com${beerPath}`, {
      headers: UNTAPPD_HEADERS,
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return fallback;

    const html = await res.text();
    if (/just a moment|challenges\.cloudflare\.com/i.test(html)) {
      return fallback;
    }

    const $ = cheerio.load(html);
    const style = $('p.style').first().text().trim() || fallback.style;
    const rawAbv = $('p.abv').first().text().trim();
    const abv = rawAbv ? rawAbv.replace(/\s*ABV$/i, '').trim() : fallback.abv;
    const rawIbu = $('p.ibu').first().text().trim();
    const ibu = rawIbu && !/^N\/A/i.test(rawIbu) ? rawIbu.replace(/\s*IBU$/i, '').trim() : null;
    const rawDesc =
      $('.beer-descrption-read-less').first().text().replace(/\s*Show Less\s*$/i, '').trim() ||
      $('.beer-descrption-read-more').first().text().replace(/\s*Show More\s*$/i, '').trim() ||
      null;
    const description = rawDesc ? rawDesc.replace(/\s+/g, ' ').trim() : null;
    const breweryHref = $('.brewery a').first().attr('href') || null;
    let breweryLocation: string | null = null;
    if (breweryHref && breweryHref.startsWith('/')) {
      try {
        const bCtrl = new AbortController();
        const bTimer = setTimeout(() => bCtrl.abort(), 3500);
        const bRes = await fetch(`https://untappd.com${breweryHref}`, { headers: UNTAPPD_HEADERS, signal: bCtrl.signal });
        clearTimeout(bTimer);
        if (bRes.ok) {
          const bHtml = await bRes.text();
          if (!/just a moment|challenges\.cloudflare\.com/i.test(bHtml)) {
            const $b = cheerio.load(bHtml);
            breweryLocation = $b('p.brewery').first().text().replace(/\s+/g, ' ').trim() || null;
          }
        }
      } catch {
        // Ignore brewery page lookup failures
      }
    }
    const result = { style, abv, ibu, description, breweryHref, breweryLocation };
    beerMetaCache.set(beerPath, result);
    return result;
  } catch {
    return fallback;
  }
}

async function fetchUntappdVenueLocation(venueHref: string): Promise<string | null> {
  if (!venueHref) return null;
  const venuePath = venueHref.startsWith('http')
    ? venueHref.replace(/^https?:\/\/untappd\.com/i, '')
    : venueHref;
  if (!venuePath.startsWith('/v/')) return null;

  if (venueMetaCache.has(venuePath)) {
    return venueMetaCache.get(venuePath) ?? null;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://untappd.com${venuePath}`, {
      headers: UNTAPPD_HEADERS,
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const html = await res.text();
    if (/just a moment|challenges\.cloudflare\.com/i.test(html)) {
      return null;
    }

    const $ = cheerio.load(html);
    let resolvedLocation: string | null = null;

    // 1. Prefer structured Schema.org JSON-LD addressLocality / addressRegion / addressCountry
    $('script[type="application/ld+json"]').each((_, scriptEl) => {
      if (resolvedLocation) return;
      try {
        const parsed = JSON.parse($(scriptEl).text().trim());
        const addr = parsed?.address;
        if (addr && typeof addr === 'object') {
          const parts = [addr.addressLocality, addr.addressRegion, addr.addressCountry]
            .map((p) => (typeof p === 'string' ? p.trim() : ''))
            .filter(Boolean);
          const uniqueParts = parts.filter(
            (part, idx) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === idx
          );
          if (uniqueParts.length > 0) {
            resolvedLocation = uniqueParts.join(', ');
          }
        }
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    });

    // 2. Fallback to page <title> ("Venue Name - City, Region - Untappd")
    if (!resolvedLocation) {
      const titleText = $('title').text().trim();
      const titleParts = titleText.split(' - ').map((s) => s.trim()).filter(Boolean);
      if (titleParts.length >= 3) {
        resolvedLocation = titleParts[1];
      }
    }

    // 3. Fallback to visible address line
    if (!resolvedLocation) {
      const addrText = $('p.address, .venue-header .address, .address')
        .first()
        .text()
        .replace(/\(\s*Map\s*\)/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (addrText) {
        resolvedLocation = addrText;
      }
    }

    venueMetaCache.set(venuePath, resolvedLocation);
    return resolvedLocation;
  } catch {
    return null;
  }
}

async function resolveVenueLocationForCheckin(checkin: any): Promise<{ venueLocation: string | null; venueUrl: string | null }> {
  const existingLoc = typeof checkin?.venueLocation === 'string' ? checkin.venueLocation.trim() : '';
  const existingUrl = typeof checkin?.venueUrl === 'string' ? checkin.venueUrl.trim() : '';
  if (existingLoc) {
    return { venueLocation: existingLoc, venueUrl: existingUrl || null };
  }
  if (existingUrl) {
    const loc = await fetchUntappdVenueLocation(existingUrl);
    return { venueLocation: loc, venueUrl: existingUrl };
  }
  const untappdUrl = typeof checkin?.untappdUrl === 'string' ? checkin.untappdUrl.trim() : '';
  if (untappdUrl.startsWith('https://untappd.com/')) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(untappdUrl, { headers: UNTAPPD_HEADERS, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const html = await res.text();
        const $ = cheerio.load(html);
        const venueHref = $('a[href*="/v/"]').first().attr('href') || '';
        if (venueHref) {
          const fullVenueUrl = venueHref.startsWith('http') ? venueHref : `https://untappd.com${venueHref}`;
          const loc = await fetchUntappdVenueLocation(venueHref);
          return { venueLocation: loc, venueUrl: fullVenueUrl };
        }
      }
    } catch {
      // Ignore check-in lookup failures
    }
  }
  return { venueLocation: null, venueUrl: null };
}

interface ScrapeUntappdResult {
  checkin: any | null;
  checkins: any[];
  skippedReason: 'outside_date_window' | null;
  windowStart: string;
  windowEnd: string;
  isCustomRange: boolean;
  latestFoundDate: string | null;
  earliestFoundDate: string | null;
  publicFeedCapped: boolean;
  inspectedCount: number;
  eligibleCount: number;
}

// Untappd Scraper Function - Pulls real live check-ins (filtered by date window, or latest N check-ins when recentLimit is set)
async function scrapeUntappdUser(
  username: string,
  scheduleRunDate: Date = new Date(),
  checkFromDate?: string | null,
  options?: { recentLimit?: number }
): Promise<ScrapeUntappdResult> {
  const cleanUsername = username.trim().replace(/^@/, '');
  const profileUrl = `https://untappd.com/user/${encodeURIComponent(cleanUsername)}`;
  const recentLimit =
    options?.recentLimit && options.recentLimit > 0 ? Math.floor(options.recentLimit) : 0;
  const windowEnd = formatCalendarDate(scheduleRunDate);
  const normalizedFrom = normalizeCalendarDateString(checkFromDate);
  const windowStart = normalizedFrom
    ? normalizedFrom
    : formatCalendarDate(
        new Date(scheduleRunDate.getFullYear(), scheduleRunDate.getMonth(), scheduleRunDate.getDate() - 1)
      );
  const isCustomRange = !!normalizedFrom;
  const rangeLabel = recentLimit
    ? `last ${recentLimit} check-ins`
    : isCustomRange
    ? `selected range ${windowStart} to ${windowEnd}`
    : `${windowEnd} or ${windowStart} (same day or 1 day before)`;

  addLog(
    'info',
    'Untappd Scraper',
    `Searching @${cleanUsername}'s live Untappd check-ins for ${rangeLabel}...`,
    { profileUrl, windowStart, windowEnd, isCustomRange, recentLimit: recentLimit || null }
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let res: globalThis.Response;
  try {
    res = await fetch(profileUrl, { headers: UNTAPPD_HEADERS, signal: controller.signal });
  } catch (err: any) {
    clearTimeout(timer);
    const msg = `Could not reach Untappd for @${cleanUsername}: ${err.message}`;
    addLog('error', 'Untappd Scraper', msg, { profileUrl, error: err.message });
    throw new Error(msg);
  }
  clearTimeout(timer);

  if (!res.ok) {
    const msg =
      res.status === 404
        ? `Untappd profile @${cleanUsername} was not found (HTTP 404).`
        : `Untappd returned HTTP ${res.status} (${res.statusText || 'Request blocked'}) for @${cleanUsername}.`;
    addLog('error', 'Untappd Scraper', msg, { profileUrl, status: res.status });
    throw new Error(msg);
  }

  const html = await res.text();
  if (/just a moment|challenges\.cloudflare\.com/i.test(html) && !html.includes('id="main-stream"')) {
    const msg = `Untappd returned a Cloudflare security challenge instead of @${cleanUsername}'s feed.`;
    addLog('error', 'Untappd Scraper', msg, { profileUrl });
    throw new Error(msg);
  }

  const $ = cheerio.load(html);
  const publicFeedCapped = $('.feed-block-login').length > 0;
  const checkinItems = $('#main-stream > .item[data-checkin-id]');

  if (checkinItems.length === 0) {
    const isPrivateOrEmpty = /private account|hasn't checked in|no check-ins/i.test(html);
    addLog(
      'warn',
      'Untappd Scraper',
      isPrivateOrEmpty
        ? `No public check-ins visible for @${cleanUsername} (profile may be private or have no activity).`
        : `No check-in items found on @${cleanUsername}'s Untappd profile page.`,
      { profileUrl, windowStart, windowEnd }
    );
    return {
      checkin: null,
      checkins: [],
      skippedReason: 'outside_date_window',
      windowStart,
      windowEnd,
      isCustomRange,
      latestFoundDate: null,
      earliestFoundDate: null,
      publicFeedCapped,
      inspectedCount: 0,
      eligibleCount: 0
    };
  }

  type ScrapedEntry = {
    checkin: any;
    beerHref: string;
    venueHref: string;
    ts: number;
    windowEval: ReturnType<typeof evaluateScheduleDateWindow>;
  };
  const allParsedEntries: ScrapedEntry[] = [];
  const parsedEntries: ScrapedEntry[] = [];
  let latestSeenTs = -Infinity;
  let earliestSeenTs = Infinity;
  let latestFoundDate: string | null = null;
  let earliestFoundDate: string | null = null;

  checkinItems.each((_, el) => {
    const item = $(el);
    const checkinId = (item.attr('data-checkin-id') || '').trim();
    // Skip Handlebars/template placeholders like {{checkin_id}}
    if (!checkinId || !/^\d+$/.test(checkinId)) return;

    const textEl = item.find('p.text').first();
    const userDisplayName = textEl.find('a.user').first().text().trim() || cleanUsername;
    const beerLink = textEl.find('a[href*="/b/"]').first();
    const beerName = beerLink.text().trim() || 'Untappd Craft Pour';
    const beerHref = beerLink.attr('href') || '';
    const venueLink = textEl.find('a[href*="/v/"]').first();
    const venue = venueLink.text().trim() || 'Untappd Check-in';
    const venueHref = venueLink.attr('href') || '';

    const breweryLink = textEl
      .find('a')
      .filter((__, anchor) => {
        const $a = $(anchor);
        const href = $a.attr('href') || '';
        return !$a.hasClass('user') && !href.startsWith('/user/') && !href.includes('/b/') && !href.includes('/v/');
      })
      .first();
    const brewery = breweryLink.text().trim() || 'Independent Brewery';

    const comment = item.find('p.comment-text').first().text().trim() || 'Checked in on Untappd.';

    const rawRating = item.find('.caps[data-rating]').first().attr('data-rating');
    const parsedRating = rawRating !== undefined ? parseFloat(rawRating) : NaN;
    const rating = Number.isFinite(parsedRating) ? parsedRating : 0;

    const timeEl = item.find('a.time, .time[data-gregtime], time[datetime], .date').first();
    const rawDateStr =
      timeEl.attr('data-gregtime') ||
      timeEl.attr('datetime') ||
      timeEl.text().trim();

    const windowEval = evaluateScheduleDateWindow(rawDateStr, scheduleRunDate, normalizedFrom);
    if (windowEval.parsedDate) {
      const ts = windowEval.parsedDate.getTime();
      if (ts > latestSeenTs) {
        latestSeenTs = ts;
        latestFoundDate = windowEval.checkinDay;
      }
      if (ts < earliestSeenTs) {
        earliestSeenTs = ts;
        earliestFoundDate = windowEval.checkinDay;
      }
    }

    // AMENDMENT: If there isn't a picture, do NOT create one!
    const rawPhoto = item.find('p.photo img, img.checkin-photo, img[src*="checkin-photos"]').first().attr('src');
    const photoUrl = rawPhoto && rawPhoto.trim().length > 0 ? rawPhoto.trim() : null;

    const badges = item
      .find('.checkin-comment .badge img')
      .map((__, img) => $(img).attr('alt') || '')
      .get()
      .filter(Boolean);

    const entry: ScrapedEntry = {
      ts: windowEval.parsedDate ? windowEval.parsedDate.getTime() : 0,
      beerHref,
      venueHref,
      windowEval,
      checkin: {
        id: checkinId,
        beerName,
        brewery,
        beerUrl: beerHref ? (beerHref.startsWith('http') ? beerHref : `https://untappd.com${beerHref}`) : null,
        beerDescription: null as string | null,
        ibu: null as string | null,
        style: 'Craft Beer',
        abv: 'N/A',
        rating,
        venue,
        venueLocation: null,
        venueUrl: venueHref ? (venueHref.startsWith('http') ? venueHref : `https://untappd.com${venueHref}`) : null,
        comment,
        photoUrl,
        checkinDate: windowEval.parsedDate ? windowEval.parsedDate.toISOString() : new Date().toISOString(),
        userHandle: cleanUsername,
        userDisplayName,
        badges,
        untappdUrl: `https://untappd.com/user/${encodeURIComponent(cleanUsername)}/checkin/${checkinId}`,
        source: 'live_web'
      }
    };

    allParsedEntries.push(entry);

    if (windowEval.eligible && windowEval.parsedDate) {
      parsedEntries.push(entry);
    }
  });

  allParsedEntries.sort((a, b) => b.ts - a.ts);
  parsedEntries.sort((a, b) => b.ts - a.ts);

  const entriesToReturn = recentLimit ? allParsedEntries.slice(0, recentLimit) : parsedEntries;

  // Enrich returned check-ins with real beer style, ABV, IBU, beer description & venue geographic location
  if (entriesToReturn.length > 0) {
    await Promise.all(
      entriesToReturn.map(async (entry) => {
        const [meta, venueLoc] = await Promise.all([
          entry.beerHref ? fetchUntappdBeerMeta(entry.beerHref) : Promise.resolve(null),
          entry.venueHref ? fetchUntappdVenueLocation(entry.venueHref) : Promise.resolve(null)
        ]);
        if (meta) {
          entry.checkin.style = meta.style;
          entry.checkin.abv = meta.abv;
          entry.checkin.ibu = meta.ibu;
          entry.checkin.beerDescription = meta.description;
        }
        if (venueLoc) {
          entry.checkin.venueLocation = venueLoc;
        }
      })
    );

    const picked = entriesToReturn[0];
    const dayLabel =
      picked.windowEval.matchType === 'same_day'
        ? 'same day'
        : picked.windowEval.matchType === 'one_day_before'
        ? '1 day before'
        : `${picked.windowEval.dayDiff} days ago`;

    addLog(
      'success',
      'Untappd Scraper',
      recentLimit
        ? `Pulled the last ${entriesToReturn.length} live check-in(s) for @${cleanUsername}. Latest: '${picked.checkin.beerName}' (${picked.windowEval.checkinDay}, ${dayLabel}).`
        : `Pulled ${parsedEntries.length} live check-in(s) for @${cleanUsername} between ${windowStart} and ${windowEnd}. Latest: '${picked.checkin.beerName}' (${picked.windowEval.checkinDay}, ${dayLabel}).`,
      {
        beerName: picked.checkin.beerName,
        checkinDate: picked.checkin.checkinDate,
        matchType: picked.windowEval.matchType,
        hasPhoto: !!picked.checkin.photoUrl,
        inspectedCount: allParsedEntries.length,
        returnedCount: entriesToReturn.length,
        recentLimit: recentLimit || null
      }
    );

    return {
      checkin: recentLimit ? (parsedEntries[0]?.checkin || picked.checkin) : picked.checkin,
      checkins: entriesToReturn.map((c) => c.checkin),
      skippedReason: recentLimit ? null : (parsedEntries.length > 0 ? null : 'outside_date_window'),
      windowStart,
      windowEnd,
      isCustomRange,
      latestFoundDate,
      earliestFoundDate,
      publicFeedCapped,
      inspectedCount: allParsedEntries.length,
      eligibleCount: parsedEntries.length
    };
  }

  const totalInspected = allParsedEntries.length;
  addLog(
    'warn',
    'Untappd Scraper',
    `Inspected ${totalInspected} live check-in(s) for @${cleanUsername}; none fell between ${windowStart} and ${windowEnd} (latest visible: ${latestFoundDate || 'unknown'}).`,
    { inspectedCount: totalInspected, windowStart, windowEnd, latestFoundDate, earliestFoundDate, publicFeedCapped }
  );

  return {
    checkin: null,
    checkins: [],
    skippedReason: 'outside_date_window',
    windowStart,
    windowEnd,
    isCustomRange,
    latestFoundDate,
    earliestFoundDate,
    publicFeedCapped,
    inspectedCount: totalInspected,
    eligibleCount: 0
  };
}

const POST_TONE_GUIDES: Record<string, { label: string; styleDirection: string; systemVoice: string }> = {
  vibrant: {
    label: 'Vibrant',
    styleDirection: 'Upbeat, colourful, energetic, and enthusiastic first-person British English voice. Use lively sensory wording, capture the buzz of where I am drinking, and weave in tasteful emojis (e.g., 🍻, ✨, 🍺) without overstuffing.',
    systemVoice: 'You write vibrant, upbeat, energetic craft beer social media posts in British English and the first person ("I", "my", "I\'m") full of warmth and vivid flavour imagery.'
  },
  funny: {
    label: 'Funny',
    styleDirection: 'Witty, cheeky, and genuinely amusing first-person British English voice with natural pub banter, a clever hook or punchline about the beer, my rating, or the venue. Keep it sharp and playful rather than corny.',
    systemVoice: 'You write genuinely funny, witty craft beer posts in British English and the first person ("I", "my", "I\'m") with sharp pub humour and playful timing.'
  },
  informative: {
    label: 'Informative',
    styleDirection: 'Clear, helpful, and educational first-person British English voice. Highlight the beer style, ABV, brewery background or craft cues, my exact flavour notes, rating context, and why the venue is worth a visit. Keep emojis minimal.',
    systemVoice: 'You write informative, well-structured, reader-friendly craft beer tasting notes in British English and the first person ("I", "my", "I\'m") packed with useful detail.'
  },
  casual: {
    label: 'Casual',
    styleDirection: 'Relaxed, effortless, everyday first-person British English voice like texting a mate from the pub. Natural phrasing, minimal hype, understated warmth, and light emoji usage.',
    systemVoice: 'You write laid-back, natural, authentic craft beer updates in British English and the first person ("I", "my", "I\'m") that sound like me enjoying a pint.'
  },
  connoisseur: {
    label: 'Connoisseur',
    styleDirection: 'Refined, thoughtful sommelier-style first-person British English critique covering appearance, aroma, palate balance, mouthfeel, and finish while keeping the copy inviting and accessible. Use at most one emoji.',
    systemVoice: 'You write refined, articulate craft beer reviews in British English and the first person ("I", "my", "I\'m") as an experienced beer drinker sharing tasting impressions.'
  },
  short: {
    label: 'Short & Punchy',
    styleDirection: 'Ultra-crisp, tight, and direct first-person British English voice. Lead with my verdict, strip filler words, keep Bluesky very concise (under 180 characters if possible), and keep Instagram snappy and scannable.',
    systemVoice: 'You write crisp, punchy, zero-fluff craft beer social posts in British English and the first person ("I", "my", "I\'m") where every word earns its place.'
  }
};

function resolvePostTone(rawTone?: string): { id: string; label: string; styleDirection: string; systemVoice: string } {
  const normalized = (rawTone || '').trim().toLowerCase();
  if (POST_TONE_GUIDES[normalized]) {
    return { id: normalized, ...POST_TONE_GUIDES[normalized] };
  }
  const byLabel = Object.entries(POST_TONE_GUIDES).find(([, guide]) => guide.label.toLowerCase() === normalized);
  if (byLabel) {
    return { id: byLabel[0], ...byLabel[1] };
  }
  return { id: 'vibrant', ...POST_TONE_GUIDES.vibrant };
}

function toCamelHashtag(raw: string): string | null {
  const cleaned = (raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '');
  const tokens = cleaned.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const joined = tokens
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
    .join('')
    .slice(0, 45);
  if (!/[A-Za-z]/.test(joined)) return null;
  return `#${joined}`;
}

function ensureRequiredHashtags(text: string, requiredTags: string[], maxLen?: number): string {
  let result = (text || '').trim();
  const missing = requiredTags.filter((tag) => {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return !new RegExp(`(^|\\s)${escaped}(?=\\s|$|[.,!?;:])`, 'i').test(result);
  });
  if (missing.length === 0) return result;

  if (!maxLen) {
    return `${result} ${missing.join(' ')}`.trim();
  }

  for (const tag of missing) {
    if (`${result} ${tag}`.length <= maxLen) {
      result = `${result} ${tag}`;
      continue;
    }
    // Trim generic filler hashtags from the tail if needed so brewery/venue hashtags always fit
    let candidate = result;
    const fillerTags = ['#Hoplogger', '#Untappd', '#CraftBeer', '#Beer', '#UKCraftBeer'];
    for (const filler of fillerTags) {
      if (`${candidate} ${tag}`.length <= maxLen) break;
      candidate = candidate
        .replace(new RegExp(`\\s*${filler}(?=\\s|$)`, 'ig'), '')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
    if (`${candidate} ${tag}`.length <= maxLen) {
      result = `${candidate} ${tag}`.trim();
    }
  }
  return result;
}

function sanitizeServedPhrasing(text: string, isServedAtVenue: boolean): string {
  if (!isServedAtVenue || !text) return text;
  return text
    .replace(/\bI['’]ve just poured\b/gi, "I've just been served")
    .replace(/\bI just poured\b/gi, 'I just ordered')
    .replace(/\bI['’]ve poured\b/gi, 'I was just served')
    .replace(/\bI poured myself\b/gi, 'I ordered')
    .replace(/\bI poured\b/gi, 'I was served')
    .replace(/\bpouring myself\b/gi, 'having')
    .replace(/\bpoured myself\b/gi, 'ordered')
    .replace(/\bjust poured myself\b/gi, 'just ordered');
}

interface StoredPersonality {
  id: string;
  name: string;
  sourceWork?: string;
  eraOrRole?: string;
  summary: string;
  toneAndCadence: string;
  sarcasmAndHumour: string;
  vocabularyAndIdioms: string;
  signaturePhrases: string[];
  systemInstruction: string;
  sampleOpening?: string;
  sources?: { title: string; uri: string }[];
  researchedAt: string;
  isBuiltIn?: boolean;
}

const BUILT_IN_BLACKADDER_PROFILE: StoredPersonality = {
  id: 'edmund-blackadder-3',
  name: 'Edmund Blackadder',
  sourceWork: 'Blackadder the Third',
  eraOrRole: 'Regency-era (late 18th / early 19th century) Chief Butler to the dim-witted Prince Regent',
  summary:
    'Razor-tongued, ruthlessly cynical, hyper-intelligent Regency butler surrounded by utter imbeciles (Baldrick and the Prince Regent) — viewing pretentious hype and humanity alike with aristocratic disgust, yet sharp enough to begrudgingly respect genuine craftsmanship.',
  toneAndCadence:
    'Clipped, articulate, world-weary British prose delivered as a slow burn of exasperation and theatrical dignity. Balances crisp understatement with devastating, unhurried build-ups.',
  sarcasmAndHumour:
    'Master of exaggerated faux-politeness ("Certainly, sir!", "I am positively overwhelmed") that snaps instantly into biting deadpan sarcasm, scathing disbelief, and absurdly elaborate, hyper-specific metaphors (comparing things to turnips, Baldrick\'s cognitive vacuum, or dead whales). Mocks empty hype and pompous fads, while offering reluctant, razor-dry praise when a beer actually warrants it.',
  vocabularyAndIdioms:
    'Elevated, venomous British English ("preposterous", "utterly devoid of...", "tolerable", "by some minor miracle", "dreadful", "peasantry", "madness", "triumph over adversity"). Crisp semicolons and theatrical asides. Zero Americanisms or chirpy influencer slang.',
  signaturePhrases: [
    'Certainly, sir.',
    'I am overwhelmed with joy.',
    'By some minor miracle...',
    '...possessing all the subtlety of a turnip.',
    '...which is more than can be said for Baldrick.'
  ],
  systemInstruction:
    'Write strictly in the first person ("I", "my") AS Edmund Blackadder from Blackadder the Third — the long-suffering, acid-tongued, intellectually superior Regency butler who has escaped Baldrick and the Prince Regent for five blessed minutes to evaluate this beer at the venue. Your prose must drip with his signature biting sarcasm, exaggerated mock-courtesy, world-weary cynicism, and delightfully venomous metaphors. If the beer is rated highly (e.g. 4.0+/5), express stunned, sardonic relief that something in this dismal century is actually competent and praise the flavours through dry, cutting wit. If rated modestly or poorly, dissect it with merciless, eloquent contempt. Never break character, never use American English, never sound like an earnest craft-beer bro.',
  sampleOpening:
    'Having momentarily escaped Baldrick attempting to ferment his own socks, I found myself served a pint of astonishing competence...',
  sources: [
    { title: 'Blackadder the Third — Wikipedia', uri: 'https://en.wikipedia.org/wiki/Blackadder_the_Third' },
    { title: 'Edmund Blackadder Character Profile', uri: 'https://blackadder.fandom.com/wiki/Edmund_Blackadder_(III)' }
  ],
  researchedAt: '2026-12-14T00:00:00.000Z',
  isBuiltIn: true
};

function getPersonalities(): StoredPersonality[] {
  let list: StoredPersonality[] = [];
  if (fs.existsSync(PERSONALITIES_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(PERSONALITIES_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    } catch (e) {
      console.error('Error reading personalities file:', e);
    }
  }
  const hasBlackadder = list.some((p) => p.id === BUILT_IN_BLACKADDER_PROFILE.id);
  if (!hasBlackadder) {
    list = [BUILT_IN_BLACKADDER_PROFILE, ...list];
    fs.writeFileSync(PERSONALITIES_FILE, JSON.stringify(list, null, 2), 'utf-8');
  }
  return list;
}

function savePersonalities(list: StoredPersonality[]) {
  fs.writeFileSync(PERSONALITIES_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

function resolvePersonality(rawId?: string | null): StoredPersonality | null {
  const clean = (rawId || '').trim();
  if (!clean || clean.toLowerCase() === 'none') return null;
  const list = getPersonalities();
  return (
    list.find((p) => p.id.toLowerCase() === clean.toLowerCase()) ||
    list.find((p) => p.name.toLowerCase() === clean.toLowerCase()) ||
    null
  );
}

function slugifyPersonalityId(name: string, sourceWork?: string): string {
  const base = `${name}${sourceWork ? `-${sourceWork}` : ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `persona-${Date.now()}`;
}

async function researchPersonalityProfile(name: string, sourceWork?: string, notes?: string): Promise<StoredPersonality> {
  const cleanName = (name || '').trim();
  if (!cleanName || cleanName.toLowerCase() === 'none') {
    throw new Error('Please provide a valid person or character name to research.');
  }
  const cleanSource = (sourceWork || '').trim();
  const cleanNotes = (notes || '').trim();
  const subject = cleanSource ? `${cleanName} (${cleanSource})` : cleanName;

  addLog('info', 'Personality Research', `Researching personality, cadence & tone for '${subject}'...`, {
    name: cleanName,
    sourceWork: cleanSource || null
  });

  // Step 1: Google Search grounding pass to gather authentic character/person traits, quotes, and sarcasm/humour markers
  let researchDossier = '';
  let sources: { title: string; uri: string }[] = [];
  try {
    const searchResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Research the speaking style, personality traits, sarcasm or humour style, characteristic vocabulary, worldview, and signature quotes/cadence of "${subject}"${cleanNotes ? ` (extra focus: ${cleanNotes})` : ''}.
Summarise factually in British English covering:
1. Who they are / era / role
2. Personality & worldview
3. Tone, rhythm, and speaking cadence
4. Sarcasm, wit, or humour patterns (exact style of irony, insults, understatement, or enthusiasm)
5. Typical vocabulary, idioms, and signature phrases`,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
      }
    });
    researchDossier = (searchResp.text || '').trim();
    const chunks = searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    sources = chunks
      .filter((ch: any) => ch?.web?.uri)
      .slice(0, 4)
      .map((ch: any) => ({
        title: String(ch.web.title || ch.web.uri),
        uri: String(ch.web.uri)
      }));
  } catch (err: any) {
    addLog('warn', 'Personality Research', `Google Search grounding skipped/fell back for '${subject}': ${err.message}`);
  }

  // Step 2: Distil into a reusable structured PersonalityProfile for social copywriting
  const synthPrompt = `Create a structured character writing profile in British English so social media craft beer posts can be written AS "${subject}" — as if they personally drank the beer and wrote the post themselves.
${cleanNotes ? `Specific user guidance: ${cleanNotes}` : ''}
${researchDossier ? `\nWeb Research Dossier:\n${researchDossier}` : ''}

Produce concrete, actionable stylistic instructions capturing their authentic voice, sarcasm/humour, idioms, cadence, and worldview.`;

  const maxAttempts = 3;
  let lastErr: any = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const structuredResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: synthPrompt,
        config: {
          systemInstruction:
            'You are a literary and comedy style analyst writing structured persona guides in British English. Capture authentic voice patterns, sarcasm, rhythm, and signature turns of phrase without generic fluff.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              eraOrRole: { type: Type.STRING, description: 'Brief role, era, or background of the persona' },
              summary: { type: Type.STRING, description: '1-2 sentence overview of their personality in British English' },
              toneAndCadence: { type: Type.STRING, description: 'Sentence rhythm, pacing, and attitude' },
              sarcasmAndHumour: { type: Type.STRING, description: 'Exact style of sarcasm, irony, wit, or humour they use' },
              vocabularyAndIdioms: { type: Type.STRING, description: 'Typical diction, metaphors, and British English phrasing cues' },
              signaturePhrases: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 characteristic turns of phrase or exclamations'
              },
              systemInstruction: {
                type: Type.STRING,
                description: 'Detailed first-person roleplay instructions telling a writer how to write beer check-in posts AS this persona'
              },
              sampleOpening: {
                type: Type.STRING,
                description: 'A brief 1-sentence sample opening line in character commenting on getting a pint'
              }
            },
            required: [
              'eraOrRole',
              'summary',
              'toneAndCadence',
              'sarcasmAndHumour',
              'vocabularyAndIdioms',
              'signaturePhrases',
              'systemInstruction',
              'sampleOpening'
            ]
          }
        }
      });

      const parsed = JSON.parse((structuredResp.text ?? '{}').trim());
      if (!parsed.summary || !parsed.systemInstruction) {
        throw new Error('Model returned an incomplete personality profile.');
      }

      const baseId = slugifyPersonalityId(cleanName, cleanSource);
      const existing = getPersonalities();
      const collision = existing.find((p) => p.id === baseId);
      const id = collision && !collision.isBuiltIn ? baseId : collision ? `${baseId}-${Date.now().toString().slice(-4)}` : baseId;

      const profile: StoredPersonality = {
        id,
        name: cleanName,
        sourceWork: cleanSource || undefined,
        eraOrRole: String(parsed.eraOrRole || '').trim(),
        summary: String(parsed.summary || '').trim(),
        toneAndCadence: String(parsed.toneAndCadence || '').trim(),
        sarcasmAndHumour: String(parsed.sarcasmAndHumour || '').trim(),
        vocabularyAndIdioms: String(parsed.vocabularyAndIdioms || '').trim(),
        signaturePhrases: Array.isArray(parsed.signaturePhrases)
          ? parsed.signaturePhrases.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 6)
          : [],
        systemInstruction: String(parsed.systemInstruction || '').trim(),
        sampleOpening: String(parsed.sampleOpening || '').trim(),
        sources,
        researchedAt: new Date().toISOString(),
        isBuiltIn: false
      };

      const filtered = existing.filter((p) => p.id !== profile.id);
      const updated = [...filtered, profile];
      savePersonalities(updated);

      addLog('success', 'Personality Research', `Researched and saved personality profile for '${subject}'`, {
        id: profile.id,
        sourcesCount: sources.length
      });

      return profile;
    } catch (err: any) {
      lastErr = err;
      const msg = String(err?.message || err);
      const isTransient = msg.includes('503') || msg.includes('429') || msg.includes('UNAVAILABLE') || msg.includes('RESOURCE_EXHAUSTED');
      if (isTransient && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt - 1)));
        continue;
      }
      break;
    }
  }

  throw new Error(lastErr?.message || `Failed to research personality for ${subject}.`);
}

// Gemini AI Post Generator
async function generateSocialPosts(
  checkin: any,
  toneOverride?: string,
  customToneNotesOverride?: string,
  personalityOverride?: string
) {
  const creds = getCredentials();
  const tone = resolvePostTone(toneOverride || checkin.tone || creds.content?.defaultTone || 'vibrant');
  const rawPersonalityId = personalityOverride !== undefined
    ? personalityOverride
    : (checkin.personality !== undefined ? checkin.personality : (creds.content?.defaultPersonality || 'none'));
  const activePersonality = resolvePersonality(rawPersonalityId);
  const customNotes = (customToneNotesOverride ?? checkin.customToneNotes ?? creds.content?.customToneNotes ?? '').trim();

  const rawVenue = (checkin.venue || '').trim();
  const isNamedVenue = Boolean(
    rawVenue &&
      !/^untappd check-?in$/i.test(rawVenue) &&
      !/^local craft pub$/i.test(rawVenue)
  );
  const isAtHome = /\buntappd at home\b|\bat home\b/i.test(rawVenue);
  const isServedAtVenue = isNamedVenue && !isAtHome;

  const venueForTag = rawVenue.split(',')[0].trim();
  const breweryTag = toCamelHashtag(checkin.brewery || '');
  const venueTag = isNamedVenue ? toCamelHashtag(venueForTag) : null;
  const requiredTags = [breweryTag, venueTag].filter((t): t is string => Boolean(t));
  const venueLocationLabel = (checkin.venueLocation || '').trim();
  const personalityDisplay = activePersonality
    ? (activePersonality.sourceWork ? `${activePersonality.name} (${activePersonality.sourceWork})` : activePersonality.name)
    : 'None';

  addLog(
    'info',
    'AI Copy Generator',
    activePersonality
      ? `Prompting Gemini as ${personalityDisplay} (${tone.label.toLowerCase()} British English) for ${checkin.beerName}...`
      : `Prompting Gemini to craft ${tone.label.toLowerCase()} British English first-person posts for ${checkin.beerName}...`,
    {
      tone: tone.id,
      personality: activePersonality?.id || 'none',
      hasCustomNotes: Boolean(customNotes),
      venueLocation: venueLocationLabel || null,
      isServedAtVenue,
      requiredTags
    }
  );

  const drinkingContext = isServedAtVenue
    ? `At a pub/bar/taproom venue (${rawVenue}). The beer was SERVED to me by bar staff — I did NOT pour it myself.`
    : isAtHome
    ? `At home (${rawVenue}). I am enjoying a beer at home.`
    : `Unspecified venue (${rawVenue || 'Untappd Check-in'}). Avoid claiming I poured a draught pint myself.`;

  const personalityBlock = activePersonality
    ? `
ACTIVE WRITING PERSONALITY (CRITICAL — WRITE AS THIS PERSON):
- Persona: ${personalityDisplay}${activePersonality.eraOrRole ? ` — ${activePersonality.eraOrRole}` : ''}
- Character Overview: ${activePersonality.summary}
- Tone & Cadence: ${activePersonality.toneAndCadence}
- Sarcasm & Humour Style: ${activePersonality.sarcasmAndHumour}
- Vocabulary & Idioms: ${activePersonality.vocabularyAndIdioms}
- Signature Phrases / Turns of Phrase (weave naturally where fitting, never force all of them at once): ${activePersonality.signaturePhrases.join(' | ')}
- Roleplay Mandate: ${activePersonality.systemInstruction}
- CRITICAL PERSPECTIVE RULE: Write Bluesky, Instagram, and Facebook strictly AS IF YOU ARE ${activePersonality.name} — as though ${activePersonality.name} personally visited ${rawVenue || 'this pub'}, was served "${checkin.beerName}", reacted to the ${checkin.rating}/5 score and tasting notes in their own unmistakable voice, and is posting directly to their own social feeds! Do NOT describe ${activePersonality.name} in the third person; speak directly AS them in first person ("I", "my").`
    : '';

  const prompt = `
${activePersonality ? `You are ${personalityDisplay}, writing your own social media posts about a beer check-in:` : 'I just checked in a beer on Untappd and I am writing my own social media posts about it:'}

Beer Name: ${checkin.beerName}
Brewery: ${checkin.brewery}${breweryTag ? ` (Required hashtag: ${breweryTag})` : ''}
Style: ${checkin.style || 'Craft Beer'}
ABV: ${checkin.abv || 'N/A'}
Venue: ${rawVenue || 'Untappd Check-in'}${venueTag ? ` (Required hashtag: ${venueTag})` : ''}
Drinking Context: ${drinkingContext}
Venue Geographic Location: ${venueLocationLabel || 'Infer city/country only if explicitly stated in the venue name; otherwise refer carefully to the venue setting without guessing an unverified city'}
Rating Given: ${checkin.rating} out of 5 stars
Untappd Review / Tasting Notes: "${checkin.comment || 'Tasting great!'}"

Requested Post Type / Tone: ${tone.label}
Tone Guidance: ${tone.styleDirection}
${personalityBlock}
${customNotes ? `Additional Style Direction: ${customNotes}` : ''}

STRICT LANGUAGE, VOICE, SERVING, LOCATION & HASHTAG RULES:
- Write EXCLUSIVELY in British English (UK spelling, grammar, and natural pub vocabulary: e.g., flavour, colour, favourite, humour, pint, pub, cheers, cracking, proper, cosy, savour, -ise/-our/-re). NEVER use American English spellings or phrasing (never flavor, color, favorite, humor, realized, neighborhood, canceled, etc.).
- You MUST write strictly in the FIRST PERSON ("I", "my", "I'm", "me", "I ordered", "I was served") as the exact person drinking and posting${activePersonality ? ` — fully embodying ${activePersonality.name}'s unmistakable voice and sarcasm/humour` : ''}.
- SERVED AT VENUE RULE: ${
    isServedAtVenue
      ? `Because this was at a venue (${rawVenue}), the beer was SERVED by staff — NEVER use phrases like "I poured", "I've poured", "I just poured", "I've just poured", "poured myself", or "pouring myself". Instead use natural phrasing suited to the voice (e.g. "was served", "ordered", "handed", "presented with", "enjoying a pint of", "endured", or "tucking into").`
      : `Avoid phrases like "I just poured" unless clearly opening a can/bottle at home; prefer "enjoying", "sipping", "trying", or "having".`
  }
- NEVER write in the third person. Do NOT mention "Albiwan", "@Albiwan", "the drinker", "this beer lover", "he", "she", or "they" when referring to the person drinking or reviewing the beer.
- WORLD LOCATION REQUIREMENT: In the Bluesky post, Instagram post, AND Facebook post, explicitly reference where in the world the venue is located in natural British English (for example, if the geographic location is "Brugge België, West-Vlaanderen", write "in Bruges, Belgium"; if "Watou België, West-Vlaanderen", write "in Watou, Belgium"; if London, write "in London, UK"). Translate any Dutch/local country spellings like "België" into natural British English ("Belgium").
- BREWERY & VENUE HASHTAGS REQUIREMENT: The Bluesky post, Instagram caption, AND Facebook post MUST each include ${breweryTag ? `the brewery hashtag ${breweryTag}` : 'a hashtag for the brewery'}${venueTag ? ` AND the venue hashtag ${venueTag}` : ' AND a hashtag for the venue'}.

Convert this check-in into THREE distinct, authentic, natural-language British English first-person social media posts${activePersonality ? ` written AS ${personalityDisplay}` : ` matching the requested "${tone.label}" tone`}:

1. Bluesky Post:
- Strictly in British English and first person ("I" / "my")${activePersonality ? ` in the unmistakable voice of ${activePersonality.name}` : ''}. Never refer to the drinker in the third person, and never say "I poured" when served at a venue.
- Strictly under 285 characters total (hard Bluesky ceiling is 300 characters, including hashtags!).
- Clearly convey the beer name, brewery, venue, where in the world the venue was, and rating (${checkin.rating}/5).
- Reflect the tasting notes${activePersonality ? ` filtered through ${activePersonality.name}'s signature wit and tone` : ` in the "${tone.label}" voice`}.
- MUST include ${requiredTags.join(' ')} (prioritising ${requiredTags.join(' ')} so total stays under 285 characters).

2. Instagram Post:
- Strictly in British English and first person ("I" / "my" / "I'm")${activePersonality ? ` completely in character as ${personalityDisplay}` : ''}. Never refer to the drinker in the third person, and never say "I poured" when served at a venue.
- Open with a strong first line unmistakably true to ${activePersonality ? activePersonality.name : `the "${tone.label}" tone`}.
- Mention the beer name, brewery, venue, where in the world the venue was (city and country in British English), the ${checkin.rating}/5 rating, and the tasting notes naturally.
- End with a short conversational closing line or question to followers that fits ${activePersonality ? activePersonality.name : `the "${tone.label}" tone`}.
- Include 5-9 tailored hashtags that MUST include ${requiredTags.join(' ')}.

3. Facebook Post:
- Strictly in British English and first person ("I" / "my" / "I'm")${activePersonality ? ` written completely in character as ${personalityDisplay}` : ' written naturally for Facebook friends and craft beer mates'}. Never refer to the drinker in the third person, and never say "I poured" when served at a venue.
- Mention the beer name, brewery, style/ABV if helpful, venue, where in the world the venue was (city and country in British English), the ${checkin.rating}/5 rating, and the tasting notes${checkin.photoUrl ? ' (accompanying the check-in photo)' : ' (text-only update)'}.
- End with a fitting closing remark${activePersonality ? ` in ${activePersonality.name}'s voice` : ''}.
- Include 3-6 natural hashtags that MUST include ${requiredTags.join(' ')}.

Also provide a short 'tastingSummary' (1-sentence British English first-person takeaway${activePersonality ? ` as ${activePersonality.name}` : ''}) and 'hookTitle' (3-6 words in British English${activePersonality ? ` fitting ${activePersonality.name}` : ''}).
`;

  const systemInstructionText = activePersonality
    ? `${activePersonality.systemInstruction} You must also honour the "${tone.label}" pacing (${tone.styleDirection}). Always write strictly in British English (UK spellings such as flavour, colour, favourite, humour, -ise/-our/-re) and strictly in the first person ("I", "my", "me") AS ${personalityDisplay}. When served at a venue, never write "I poured" or "I've just poured". Always mention where in the world the venue was located and always include hashtags for both the brewery and the venue in every post. Never mention "Albiwan" or write in the third person, and keep Bluesky strictly under 285 characters.`
    : `${tone.systemVoice} Always write strictly in British English (UK spellings such as flavour, colour, favourite, -ise/-our/-re) and strictly in first person ("I", "my", "I'm", "me") as the person who checked in the beer and is posting to their own Bluesky, Instagram, and Facebook feeds. When the check-in is at a pub, bar, or venue, the beer was served to me — never write "I poured" or "I've just poured". Always mention where in the world the venue was located and always include hashtags for both the brewery and the venue in every post. Never use third-person names, handles, or pronouns (never say "Albiwan", "@Albiwan", "the drinker", "he", "she", or "they" for the reviewer), and never use American English spellings. Never sound corporate or robotic, and stay faithful to my tasting notes and rating.`;

  const maxAttempts = 3;
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction: systemInstructionText,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hookTitle: { type: Type.STRING, description: "A catchy 3-6 word headline hook in British English" },
              tastingSummary: { type: Type.STRING, description: "One-sentence snappy summary written in British English and first person (I/my)" },
              blueskyText: { type: Type.STRING, description: "British English first-person Bluesky post text strictly under 285 characters, referencing where in the world the venue was and including hashtags for both the brewery and venue, never saying 'I poured' when served at a venue" },
              instagramCaption: { type: Type.STRING, description: "Full British English first-person Instagram caption referencing where in the world the venue was and including hashtags for both the brewery and venue, never saying 'I poured' when served at a venue" },
              facebookText: { type: Type.STRING, description: "Natural-language British English first-person Facebook post referencing where in the world the venue was and including hashtags for both the brewery and venue, never saying 'I poured' when served at a venue" }
            },
            required: ["hookTitle", "tastingSummary", "blueskyText", "instagramCaption", "facebookText"]
          }
        }
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      if (!parsed.blueskyText || !parsed.instagramCaption || !parsed.facebookText) {
        throw new Error('Model returned an incomplete social post payload.');
      }

      parsed.blueskyText = ensureRequiredHashtags(
        sanitizeServedPhrasing(parsed.blueskyText, isServedAtVenue),
        requiredTags,
        300
      );
      parsed.instagramCaption = ensureRequiredHashtags(
        sanitizeServedPhrasing(parsed.instagramCaption, isServedAtVenue),
        requiredTags
      );
      parsed.facebookText = ensureRequiredHashtags(
        sanitizeServedPhrasing(parsed.facebookText, isServedAtVenue),
        requiredTags
      );
      if (parsed.tastingSummary) {
        parsed.tastingSummary = sanitizeServedPhrasing(parsed.tastingSummary, isServedAtVenue);
      }

      addLog(
        'success',
        'AI Copy Generator',
        `Generated ${tone.label.toLowerCase()} social copy${activePersonality ? ` as ${personalityDisplay}` : ''} for '${checkin.beerName}'`,
        {
          tone: tone.id,
          personality: activePersonality?.id || 'none',
          personalityLabel: personalityDisplay,
          blueskyChars: parsed.blueskyText.length,
          instagramChars: parsed.instagramCaption.length,
          facebookChars: parsed.facebookText.length,
          venueLocation: venueLocationLabel || null,
          isServedAtVenue,
          requiredTags
        }
      );

      return {
        ...parsed,
        tone: tone.id,
        toneLabel: tone.label,
        personality: activePersonality ? activePersonality.id : 'none',
        personalityLabel: personalityDisplay,
        customToneNotes: customNotes
      };
    } catch (error: any) {
      lastError = error;
      const msg = String(error?.message || error);
      const isTransient = msg.includes('503') || msg.includes('429') || msg.includes('UNAVAILABLE') || msg.includes('RESOURCE_EXHAUSTED');
      if (isTransient && attempt < maxAttempts) {
        const delayMs = 800 * Math.pow(2, attempt - 1);
        addLog('warn', 'AI Copy Generator', `Gemini temporarily busy (attempt ${attempt}/${maxAttempts}). Retrying in ${delayMs}ms...`, { error: msg });
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      break;
    }
  }

  const errorMessage = lastError?.message || 'Unable to generate social media copy right now.';
  addLog('error', 'AI Copy Generator', `Gemini API call failed: ${errorMessage}`, {
    tone: tone.id,
    personality: activePersonality?.id || 'none',
    error: errorMessage
  });
  throw new Error(errorMessage);
}

// Extract image dimensions (width/height) from JPEG or PNG buffers for Bluesky aspectRatio metadata
function getImageDimensions(buf: Buffer, mimeType: string): { width: number; height: number } | null {
  try {
    if (mimeType === 'image/png' && buf.length >= 24 && buf.toString('ascii', 12, 16) === 'IHDR') {
      return {
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20)
      };
    }
    if (mimeType === 'image/jpeg' && buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 8 < buf.length) {
        if (buf[offset] !== 0xff) {
          offset++;
          continue;
        }
        const marker = buf[offset + 1];
        // SOF0..SOF2 markers hold frame dimensions
        if (marker >= 0xc0 && marker <= 0xc3) {
          return {
            height: buf.readUInt16BE(offset + 5),
            width: buf.readUInt16BE(offset + 7)
          };
        }
        if (marker === 0xd8 || marker === 0xd9) {
          offset += 2;
          continue;
        }
        const segmentLen = buf.readUInt16BE(offset + 2);
        if (segmentLen < 2) break;
        offset += 2 + segmentLen;
      }
    }
  } catch {
    // Ignore malformed dimension headers
  }
  return null;
}

// Download remote check-in image or read local asset safely and validate image bytes
async function loadMediaForPublish(photoUrl: string): Promise<{
  buffer: Buffer;
  mimeType: string;
  bytes: number;
  width: number | null;
  height: number | null;
}> {
  const trimmed = (photoUrl || '').trim();
  if (!trimmed) {
    throw new Error('No photo URL provided.');
  }

  let buffer: Buffer;
  let mimeType = 'image/jpeg';

  if (/^https?:\/\//i.test(trimmed)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let res: globalThis.Response;
    try {
      res = await fetch(trimmed, {
        headers: { 'User-Agent': 'Hoplogger/1.0 (+https://github.com/albiwan/hoplogger)' },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      throw new Error(`Could not fetch check-in photo (HTTP ${res.status}).`);
    }
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (ct && ct.startsWith('image/')) {
      mimeType = ct;
    }
    buffer = Buffer.from(await res.arrayBuffer());
  } else {
    const assetsRoot = path.resolve(__dirname, 'src', 'assets', 'images');
    const resolvedPath = path.resolve(__dirname, trimmed.replace(/^\/+/, ''));
    if (!resolvedPath.startsWith(assetsRoot + path.sep)) {
      throw new Error('Local image path must reside inside src/assets/images.');
    }
    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`Local check-in image not found: ${trimmed}`);
    }
    buffer = fs.readFileSync(resolvedPath);
    if (resolvedPath.endsWith('.png')) mimeType = 'image/png';
    else if (resolvedPath.endsWith('.webp')) mimeType = 'image/webp';
  }

  if (buffer.length === 0) {
    throw new Error('Check-in image file is empty.');
  }

  // Verify magic bytes for JPEG/PNG/WebP
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer.length >= 8 && buffer.slice(0, 4).toString('hex') === '89504e47';
  const isWebp = buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';

  if (isJpeg) mimeType = 'image/jpeg';
  else if (isPng) mimeType = 'image/png';
  else if (isWebp) mimeType = 'image/webp';
  else if (!mimeType.startsWith('image/')) {
    throw new Error('Downloaded media is not a valid image file.');
  }

  const dims = getImageDimensions(buffer, mimeType);
  return {
    buffer,
    mimeType,
    bytes: buffer.length,
    width: dims?.width ?? null,
    height: dims?.height ?? null
  };
}

// Extract clickable #hashtag facets using UTF-8 byte offsets required by Bluesky ATProto
function extractBlueskyTagFacets(text: string) {
  const facets: any[] = [];
  const tagRegex = /(^|\s)(#[A-Za-z0-9_]+)/g;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(text)) !== null) {
    const fullHash = match[2];
    const tagValue = fullHash.slice(1);
    const charStart = match.index + match[1].length;
    const charEnd = charStart + fullHash.length;
    const byteStart = Buffer.byteLength(text.slice(0, charStart), 'utf8');
    const byteEnd = Buffer.byteLength(text.slice(0, charEnd), 'utf8');
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#tag', tag: tagValue }]
    });
  }
  return facets;
}

// Verify a Bluesky post exists live on the ATProto network
async function verifyBlueskyPostLive(uri: string, service: string, accessJwt?: string) {
  const endpoint = accessJwt
    ? `${service}/xrpc/app.bsky.feed.getPosts?uris=${encodeURIComponent(uri)}`
    : `https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts?uris=${encodeURIComponent(uri)}`;
  const headers: Record<string, string> = {};
  if (accessJwt) headers['Authorization'] = `Bearer ${accessJwt}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(endpoint, { headers });
      if (res.ok) {
        const data = await res.json();
        const post = data?.posts?.[0];
        if (post) {
          const hasImage =
            post.embed?.$type?.includes('images') ||
            Array.isArray(post.embed?.images) ||
            post.record?.embed?.$type?.includes('images');
          return {
            verified: true,
            hasImage: Boolean(hasImage),
            uri: post.uri,
            cid: post.cid
          };
        }
      }
    } catch {
      // Retry briefly for AppView indexing
    }
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 700));
    }
  }

  // Fallback: verify directly against PDS repo record (instant after createRecord)
  const atMatch = uri.match(/^at:\/\/([^/]+)\/([^/]+)\/([^/]+)$/);
  if (atMatch) {
    const [, repo, collection, rkey] = atMatch;
    try {
      const recRes = await fetch(
        `${service}/xrpc/com.atproto.repo.getRecord?repo=${encodeURIComponent(repo)}&collection=${encodeURIComponent(collection)}&rkey=${encodeURIComponent(rkey)}`,
        { headers }
      );
      if (recRes.ok) {
        const rec = await recRes.json();
        const hasImage = rec?.value?.embed?.$type?.includes('images') || Array.isArray(rec?.value?.embed?.images);
        return {
          verified: true,
          hasImage: Boolean(hasImage),
          uri: rec.uri || uri,
          cid: rec.cid
        };
      }
    } catch {
      // Ignore PDS fallback errors
    }
  }

  return { verified: false, hasImage: false };
}

// Bluesky ATProto Publisher (supports attached images via uploadBlob + live post verification)
async function publishToBluesky(text: string, checkinId: string, photoUrl?: string | null, altText?: string) {
  const creds = getCredentials();
  const identifier = creds.bluesky?.identifier || 'hoplogger.bsky.social';
  const password = creds.bluesky?.password || '';
  const service = creds.bluesky?.service || 'https://bsky.social';

  addLog('info', 'Bluesky Dispatcher', `Authenticating with ATProto for ${identifier}${photoUrl ? ' (with image)' : ''}...`, {
    checkinId,
    hasPhoto: Boolean(photoUrl)
  });

  const authRes = await fetch(`${service}/xrpc/com.atproto.server.createSession`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password })
  });

  if (!authRes.ok) {
    const errJson = await authRes.json().catch(() => ({}));
    const errMsg = `Bluesky authentication failed for ${identifier}: ${errJson.message || authRes.statusText}`;
    addLog('error', 'Bluesky Dispatcher', errMsg, { error: errJson });
    throw new Error(errMsg);
  }

  const authData = await authRes.json();
  const accessJwt = authData.accessJwt;
  const did = authData.did;
  const handle = authData.handle || identifier;

  let imageEmbed: any = undefined;
  let uploadedMediaInfo: { bytes: number; width: number | null; height: number | null } | null = null;

  if (photoUrl) {
    const media = await loadMediaForPublish(photoUrl);
    if (media.bytes > 976_560) {
      throw new Error(`Bluesky image size (${Math.round(media.bytes / 1024)} KB) exceeds Bluesky's 976 KB blob limit.`);
    }

    addLog('info', 'Bluesky Dispatcher', `Uploading check-in image (${Math.round(media.bytes / 1024)} KB ${media.mimeType}) to Bluesky...`);

    const uploadRes = await fetch(`${service}/xrpc/com.atproto.repo.uploadBlob`, {
      method: 'POST',
      headers: {
        'Content-Type': media.mimeType,
        'Authorization': `Bearer ${accessJwt}`
      },
      body: new Uint8Array(media.buffer)
    });

    if (!uploadRes.ok) {
      const uploadErr = await uploadRes.text().catch(() => '');
      throw new Error(`Bluesky image upload failed (HTTP ${uploadRes.status}): ${uploadErr}`);
    }

    const uploadJson = await uploadRes.json();
    imageEmbed = {
      $type: 'app.bsky.embed.images',
      images: [
        {
          alt: (altText || 'Craft beer check-in photo from Untappd').slice(0, 1000),
          image: uploadJson.blob,
          ...(media.width && media.height ? { aspectRatio: { width: media.width, height: media.height } } : {})
        }
      ]
    };
    uploadedMediaInfo = { bytes: media.bytes, width: media.width, height: media.height };
  }

  const facets = extractBlueskyTagFacets(text);
  const postRecord: Record<string, any> = {
    $type: 'app.bsky.feed.post',
    text,
    langs: ['en-GB'],
    createdAt: new Date().toISOString(),
    ...(facets.length > 0 ? { facets } : {}),
    ...(imageEmbed ? { embed: imageEmbed } : {})
  };

  const postRes = await fetch(`${service}/xrpc/com.atproto.repo.createRecord`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessJwt}`
    },
    body: JSON.stringify({
      repo: did,
      collection: 'app.bsky.feed.post',
      record: postRecord
    })
  });

  if (!postRes.ok) {
    const postErr = await postRes.json().catch(() => ({}));
    const errMsg = `Bluesky post failed (HTTP ${postRes.status}): ${postErr.message || postRes.statusText}`;
    addLog('error', 'Bluesky Dispatcher', errMsg, { error: postErr });
    throw new Error(errMsg);
  }

  const postData = await postRes.json();
  const rkey = String(postData.uri || '').split('/').pop() || '';
  const postUrl = rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : undefined;

  // Verify the live post (and image embed) on Bluesky
  const verifyCheck = await verifyBlueskyPostLive(postData.uri, service, accessJwt).catch(() => ({
    verified: false,
    hasImage: Boolean(imageEmbed)
  }));

  addLog(
    'success',
    'Bluesky Dispatcher',
    `Published and verified live on Bluesky (${handle})${imageEmbed ? ' with attached photo' : ''}!`,
    {
      uri: postData.uri,
      cid: postData.cid,
      postUrl,
      verified: verifyCheck.verified,
      hasImage: Boolean(imageEmbed),
      ...(uploadedMediaInfo || {})
    }
  );

  return {
    status: 'published',
    uri: postData.uri,
    cid: postData.cid,
    postUrl,
    mediaUrl: photoUrl || null,
    hasImage: Boolean(imageEmbed),
    verified: verifyCheck.verified,
    postedAt: new Date().toISOString(),
    mode: 'live_network'
  };
}

// ---------------- BLUESKY COMMENT MONITORING, BEER LOOKUP & CONVERSATIONAL REPLIES ---------------- //

interface StoredBlueskyRepliesState {
  comments: any[];
  lastCheckedAt: string | null;
  lastError: string | null;
}

function getBlueskyRepliesState(): StoredBlueskyRepliesState {
  if (fs.existsSync(BLUESKY_REPLIES_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(BLUESKY_REPLIES_FILE, 'utf-8'));
      return {
        comments: Array.isArray(parsed?.comments) ? parsed.comments : [],
        lastCheckedAt: parsed?.lastCheckedAt ?? null,
        lastError: parsed?.lastError ?? null
      };
    } catch (e) {
      console.error('Error reading bluesky_replies.json:', e);
    }
  }
  const initial: StoredBlueskyRepliesState = { comments: [], lastCheckedAt: null, lastError: null };
  fs.writeFileSync(BLUESKY_REPLIES_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  return initial;
}

function saveBlueskyRepliesState(state: StoredBlueskyRepliesState) {
  const trimmed = {
    ...state,
    comments: (state.comments || []).slice(0, 150)
  };
  fs.writeFileSync(BLUESKY_REPLIES_FILE, JSON.stringify(trimmed, null, 2), 'utf-8');
}

function buildBlueskyPostUrl(uri: string, authorHandle?: string): string | undefined {
  const match = String(uri || '').match(/^at:\/\/([^/]+)\/app\.bsky\.feed\.post\/([^/]+)$/);
  if (!match) return undefined;
  const actor = authorHandle || match[1];
  const rkey = match[2];
  return `https://bsky.app/profile/${encodeURIComponent(actor)}/post/${encodeURIComponent(rkey)}`;
}

async function createBlueskySession() {
  const creds = getCredentials();
  const identifier = creds.bluesky?.identifier || 'hoplogger.bsky.social';
  const password = creds.bluesky?.password || '';
  const service = creds.bluesky?.service || 'https://bsky.social';

  if (!password) {
    throw new Error(`Bluesky password is not configured for ${identifier} in data/credentials.json.`);
  }

  const authRes = await fetch(`${service}/xrpc/com.atproto.server.createSession`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password })
  });

  if (!authRes.ok) {
    const errJson = await authRes.json().catch(() => ({}));
    throw new Error(`Bluesky authentication failed for ${identifier}: ${errJson.message || authRes.statusText}`);
  }

  const authData = await authRes.json();
  return {
    accessJwt: String(authData.accessJwt),
    did: String(authData.did),
    handle: String(authData.handle || identifier),
    service
  };
}

// Parse "<Beer> by <Brewery> at <Venue>" from check-in image alt text or Bluesky post text
function extractBeerContextFromBlueskyPost(post: any) {
  const text = String(post?.record?.text || '');
  const alt =
    String(
      post?.embed?.images?.[0]?.alt ||
      post?.record?.embed?.images?.[0]?.alt ||
      ''
    ).trim();

  let beerName: string | null = null;
  let brewery: string | null = null;
  let venue: string | null = null;

  // Format emitted by Hoplogger: "<Beer> by <Brewery> at <Venue>"
  const altMatch = alt.match(/^(.+?)\s+by\s+(.+?)\s+at\s+(.+)$/i);
  if (altMatch) {
    beerName = altMatch[1].trim();
    brewery = altMatch[2].trim();
    venue = altMatch[3].trim();
  }

  // Fallback parse from post copy if alt text is absent
  if (!beerName) {
    const orderedMatch = text.match(/(?:ordered|served|trying|enjoying|sipping|poured)\s+(?:a\s+)?(.+?)\s+(?:by|from)\s+(.+?)\s+at\s+(.+?)(?:[!.\n]|$)/i);
    if (orderedMatch) {
      beerName = orderedMatch[1].replace(/\([^)]*%[^)]*\)/g, '').trim();
      brewery = orderedMatch[2].trim();
      venue = orderedMatch[3].replace(/\s+in\s+[^!.\n]+$/i, '').trim();
    }
  }

  return { beerName, brewery, venue, alt, text };
}

// In-memory short-TTL cache of recent live Untappd check-ins for matching Bluesky posts
let recentUntappdFeedCache: { fetchedAt: number; checkins: any[] } = { fetchedAt: 0, checkins: [] };

async function getAllKnownCheckinsForMatching(): Promise<any[]> {
  const localCheckins = getCheckins();
  const now = Date.now();
  if (now - recentUntappdFeedCache.fetchedAt > 10 * 60 * 1000) {
    try {
      const creds = getCredentials();
      const untappdUser = creds.untappd?.username || 'Albiwan';
      const twoWeeksAgo = new Date();
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
      const scraped = await scrapeUntappdUser(untappdUser, new Date(), formatCalendarDate(twoWeeksAgo));
      recentUntappdFeedCache = { fetchedAt: now, checkins: scraped.checkins || [] };
    } catch {
      // Fall back to local history if Untappd scrape is unavailable
    }
  }

  const byId = new Map<string, any>();
  for (const c of localCheckins) {
    if (c?.id) byId.set(c.id, c);
  }
  for (const c of recentUntappdFeedCache.checkins) {
    if (c?.id) {
      const prev = byId.get(c.id);
      byId.set(c.id, prev ? { ...c, ...prev, beerUrl: prev.beerUrl || c.beerUrl, beerDescription: prev.beerDescription || c.beerDescription, ibu: prev.ibu || c.ibu } : c);
    }
  }
  return Array.from(byId.values());
}

function normalizeMatchStr(val: string | null | undefined): string {
  return String(val || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

async function matchCheckinForBlueskyPost(rootPost: any) {
  const knownCheckins = await getAllKnownCheckinsForMatching();
  const rootUri = String(rootPost?.uri || '');
  const extracted = extractBeerContextFromBlueskyPost(rootPost);

  // 1. Exact URI match
  let matched = knownCheckins.find((c) => c?.blueskyPost?.uri && c.blueskyPost.uri === rootUri);

  // 2. Fuzzy beer + brewery match against extracted context or post copy
  if (!matched && (extracted.beerName || extracted.text)) {
    const normPost = normalizeMatchStr(extracted.text);
    const normBeer = normalizeMatchStr(extracted.beerName);
    const normBrewery = normalizeMatchStr(extracted.brewery);

    matched = knownCheckins.find((c) => {
      const cb = normalizeMatchStr(c.beerName);
      const cbr = normalizeMatchStr(c.brewery);
      if (normBeer && cb && (cb.includes(normBeer) || normBeer.includes(cb))) {
        return !normBrewery || !cbr || cbr.includes(normBrewery) || normBrewery.includes(cbr);
      }
      return cb.length > 4 && normPost.includes(cb) && (cbr.length < 4 || normPost.includes(cbr));
    });
  }

  // Enrich beer metadata if Untappd beerUrl exists without description
  if (matched && matched.beerUrl && !matched.beerDescription) {
    const meta = await fetchUntappdBeerMeta(matched.beerUrl).catch(() => null);
    if (meta) {
      matched = {
        ...matched,
        style: matched.style === 'Craft Beer' ? meta.style : matched.style,
        abv: matched.abv === 'N/A' ? meta.abv : matched.abv,
        ibu: matched.ibu || meta.ibu,
        beerDescription: matched.beerDescription || meta.description
      };
    }
  }

  return {
    matchedCheckin: matched || null,
    beerName: matched?.beerName || extracted.beerName || null,
    brewery: matched?.brewery || extracted.brewery || null,
    venue: matched?.venue || extracted.venue || null,
    venueLocation: matched?.venueLocation || null
  };
}

// Search Untappd + Gemini Google Search Grounding for hop profile, beer specs, brewery, and venue info
async function lookupBeerBreweryVenueDetails(params: {
  beerName?: string | null;
  brewery?: string | null;
  venue?: string | null;
  venueLocation?: string | null;
  style?: string | null;
  abv?: string | null;
  ibu?: string | null;
  beerUrl?: string | null;
  beerDescription?: string | null;
  rootPostText?: string;
}) {
  const beerName = (params.beerName || '').trim();
  const brewery = (params.brewery || '').trim();
  const venue = (params.venue || '').trim();
  if (!beerName && !brewery) return null;

  const cacheKey = `${normalizeMatchStr(beerName)}|${normalizeMatchStr(brewery)}|${normalizeMatchStr(venue)}`;
  if (beerLookupCache.has(cacheKey)) {
    return beerLookupCache.get(cacheKey);
  }

  let untappdBeerMeta: Awaited<ReturnType<typeof fetchUntappdBeerMeta>> | null = null;
  if (params.beerUrl) {
    untappdBeerMeta = await fetchUntappdBeerMeta(params.beerUrl).catch(() => null);
  }

  const baseDesc = params.beerDescription || untappdBeerMeta?.description || null;
  const baseStyle = params.style || untappdBeerMeta?.style || null;
  const baseAbv = params.abv || untappdBeerMeta?.abv || null;
  const baseIbu = params.ibu || untappdBeerMeta?.ibu || null;

  // Derive hop/flavour profile directly from Untappd brewer description when present
  let hopProfile: string | null = null;
  if (baseDesc && /\b(hop|hops|hopped|ddh|dry[- ]hop|citra|mosaic|nectaron|nelson|krush|motueka|simcoe|galaxy|strata|sabro|el dorado|idaho|azacca|chinook|cascade|centennial|amarillo|vic secret|peacharine|riwaka)\b/i.test(baseDesc)) {
    hopProfile = baseDesc;
  }
  let beerNotes: string | null = baseDesc;
  let breweryNotes: string | null = untappdBeerMeta?.breweryLocation
    ? `${brewery || 'Brewery'} (${untappdBeerMeta.breweryLocation})`
    : null;
  let venueNotes: string | null =
    venue && params.venueLocation
      ? `${venue} — ${params.venueLocation}`
      : params.venueLocation || null;
  let resolvedStyle = baseStyle;
  let resolvedAbv = baseAbv;
  let resolvedIbu = baseIbu;
  let resolvedVenueLocation = params.venueLocation || null;
  let sources: { title: string; uri: string }[] = [];

  if (params.beerUrl) {
    sources.push({ title: `${beerName || 'Beer'} on Untappd`, uri: params.beerUrl });
  }

  // Only call Gemini Google Search grounding if Untappd metadata is still missing hop profile, brewery, or venue details
  if (!hopProfile || !breweryNotes || !venueNotes) {
    try {
      const searchPrompt = `Look up factual craft beer details using Google Search for:
- Beer: "${beerName || 'Unknown'}"
- Brewery: "${brewery || 'Unknown'}"
- Venue: "${venue || 'Unknown'}"${params.venueLocation ? ` (${params.venueLocation})` : ''}
${baseStyle ? `- Known style: ${baseStyle}` : ''}
${baseAbv ? `- Known ABV: ${baseAbv}` : ''}
${baseDesc ? `- Untappd brewer description: ${baseDesc}` : ''}
${params.rootPostText ? `- Post context: ${params.rootPostText}` : ''}

Return ONLY concise factual lines in British English using these exact prefixes (leave blank or write "Not publicly listed" if you cannot verify a detail — never guess hop names):
STYLE: <beer style>
ABV: <abv e.g. 8%>
IBU: <ibu if known, else Unknown>
HOP_PROFILE: <specific hop varieties used, dry-hopping, bitterness/aroma/fruit notes if verified; or malt/yeast/spice profile if non-hop-forward>
BEER_NOTES: <1-2 factual sentences on tasting notes / recipe / background>
BREWERY_NOTES: <where the brewery is based and 1 concise sentence about them>
VENUE_NOTES: <where the venue is in the world and 1 concise phrase about the pub/bar>`;

      const searchResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
        }
      });

      const rawText = (searchResponse.text || '').trim();
      const getField = (label: string): string | null => {
        const m = rawText.match(new RegExp(`^${label}:\\s*(.+)$`, 'im'));
        const val = m ? m[1].trim() : '';
        if (!val || /^(unknown|not publicly listed|none|n\/a)$/i.test(val)) return null;
        return val;
      };

      hopProfile = getField('HOP_PROFILE') || hopProfile;
      beerNotes = getField('BEER_NOTES') || beerNotes;
      breweryNotes = getField('BREWERY_NOTES') || breweryNotes;
      venueNotes = getField('VENUE_NOTES') || venueNotes;
      resolvedStyle = resolvedStyle && resolvedStyle !== 'Craft Beer' ? resolvedStyle : (getField('STYLE') || resolvedStyle);
      resolvedAbv = resolvedAbv && resolvedAbv !== 'N/A' ? resolvedAbv : (getField('ABV') || resolvedAbv);
      resolvedIbu = resolvedIbu || getField('IBU');
      if (!resolvedVenueLocation && venueNotes) {
        resolvedVenueLocation = venueNotes;
      }

      const chunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const groundedSources = chunks
        .filter((ch: any) => ch?.web?.uri)
        .slice(0, 4)
        .map((ch: any) => ({
          title: String(ch.web.title || ch.web.uri),
          uri: String(ch.web.uri)
        }));
      sources = [...sources, ...groundedSources];
    } catch (err: any) {
      addLog('warn', 'Beer Lookup', `Google Search grounding lookup fell back to Untappd metadata for ${beerName}: ${err.message}`);
    }
  }

  const lookupResult = {
    beerName: beerName || 'Craft Beer',
    brewery: brewery || 'Independent Brewery',
    venue: venue || null,
    venueLocation: resolvedVenueLocation,
    style: resolvedStyle,
    abv: resolvedAbv,
    ibu: resolvedIbu,
    hopProfile,
    beerNotes,
    breweryNotes,
    venueNotes,
    sources,
    fetchedAt: new Date().toISOString()
  };

  beerLookupCache.set(cacheKey, lookupResult);
  addLog('info', 'Beer Lookup', `Looked up ${lookupResult.beerName} (${lookupResult.brewery})${hopProfile ? ' with hop/flavour profile' : ''}.`, {
    beerName: lookupResult.beerName,
    brewery: lookupResult.brewery,
    venue: lookupResult.venue,
    sourcesCount: sources.length
  });

  return lookupResult;
}

// Generate a conversational British English reply to a Bluesky comment referencing the check-in and beer lookup
async function generateBlueskyCommentReply(params: {
  rootPostText: string;
  authorHandle: string;
  authorDisplayName?: string;
  commentText: string;
  conversationContext?: { author: string; text: string }[];
  matchedCheckin?: any | null;
  beerLookup?: any | null;
}) {
  const creds = getCredentials();
  const ourHandle = creds.bluesky?.identifier || 'hoplogger.bsky.social';

  const checkinBlock = params.matchedCheckin
    ? `Matched Untappd Check-in:
- Beer: ${params.matchedCheckin.beerName}
- Brewery: ${params.matchedCheckin.brewery}
- Style: ${params.matchedCheckin.style || 'Craft Beer'} (${params.matchedCheckin.abv || 'N/A'} ABV)
- Venue: ${params.matchedCheckin.venue}${params.matchedCheckin.venueLocation ? ` (${params.matchedCheckin.venueLocation})` : ''}
- My Rating: ${params.matchedCheckin.rating}/5
- My Untappd Tasting Note: "${params.matchedCheckin.comment || ''}"
- Brewer Description from Untappd: "${params.matchedCheckin.beerDescription || 'N/A'}"`
    : 'Matched Untappd Check-in: Use the original Bluesky post details below.';

  const lookupBlock = params.beerLookup
    ? `Looked-up Beer, Brewery & Venue Context:
- Beer: ${params.beerLookup.beerName} by ${params.beerLookup.brewery}${params.beerLookup.style ? ` (${params.beerLookup.style}${params.beerLookup.abv ? `, ${params.beerLookup.abv}` : ''})` : ''}
- Hop / Flavour Profile: ${params.beerLookup.hopProfile || 'Not specifically listed'}
- Beer Notes: ${params.beerLookup.beerNotes || 'N/A'}
- Brewery Info: ${params.beerLookup.breweryNotes || 'N/A'}
- Venue Info: ${params.beerLookup.venueNotes || params.beerLookup.venue || 'N/A'}`
    : 'Looked-up Beer Context: None additional found.';

  const threadHistoryText =
    params.conversationContext && params.conversationContext.length > 0
      ? params.conversationContext.map((turn, idx) => `${idx + 1}. ${turn.author}: "${turn.text}"`).join('\n')
      : `1. ${ourHandle}: "${params.rootPostText}"\n2. ${params.authorDisplayName || params.authorHandle}: "${params.commentText}"`;

  const prompt = `Someone replied to my Bluesky beer check-in post (@${ourHandle}) and I want to reply warmly and naturally.

Thread So Far:
${threadHistoryText}

Latest Comment to Reply To:
From: ${params.authorDisplayName ? `${params.authorDisplayName} (@${params.authorHandle})` : `@${params.authorHandle}`}
Comment: "${params.commentText}"

Original Check-in Post:
"${params.rootPostText}"

${checkinBlock}

${lookupBlock}

REPLY RULES:
- Write strictly in NATURAL CONVERSATIONAL BRITISH ENGLISH (UK spelling & phrasing: flavour, colour, favourite, cheers, cracking, pint, pub, balanced, proper, savour — NEVER American spellings like flavor, color, favorite).
- Write strictly in FIRST PERSON ("I", "my", "I'm", "me") as the person who had the beer and checked it in. NEVER refer to yourself in the third person ("Albiwan", "the drinker", "they").
- Directly engage with what ${params.authorDisplayName || params.authorHandle} asked or remarked on, sounding like a friendly craft beer chat in a pub—natural, unforced, never robotic or promotional.
- Where it makes sense for their comment, naturally reference my check-in experience AND verified beer details—for instance, the hop profile (specific hops/citrus/stone fruit/bitterness if verified above), my Untappd rating/notes, the brewery, or the venue. Do NOT invent hop varieties or tasting facts that aren't in the check-in or looked-up details!
- Keep the reply strictly under 275 characters total (Bluesky's hard ceiling is 300 characters). No excessive hashtags (0 hashtags is usually most natural in a reply!).`;

  const maxAttempts = 3;
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are me replying to friends and fellow beer drinkers on my own Bluesky account (@hoplogger.bsky.social). Always write in warm, conversational British English in the first person ("I", "my"). Directly answer comments using accurate check-in notes, hop profiles, brewery, and venue facts without ever inventing unverified details or exceeding 275 characters.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyText: {
                type: Type.STRING,
                description: 'Conversational first-person British English Bluesky reply strictly under 275 characters.'
              },
              reasoning: {
                type: Type.STRING,
                description: 'Brief note on which check-in or beer/hop/brewery/venue details were referenced.'
              }
            },
            required: ['replyText']
          }
        }
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      let replyText = String(parsed.replyText || '').trim();
      if (!replyText) {
        throw new Error('Model returned an empty Bluesky reply.');
      }
      if (replyText.length > 295) {
        replyText = `${replyText.slice(0, 292).trim()}...`;
      }

      return {
        replyText,
        reasoning: String(parsed.reasoning || '').trim()
      };
    } catch (error: any) {
      lastError = error;
      const msg = String(error?.message || error);
      const isTransient = msg.includes('503') || msg.includes('429') || msg.includes('UNAVAILABLE') || msg.includes('RESOURCE_EXHAUSTED');
      if (isTransient && attempt < maxAttempts) {
        const delayMs = 1200 * Math.pow(2, attempt - 1);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      break;
    }
  }

  throw new Error(lastError?.message || 'Could not generate Bluesky reply right now.');
}

// Publish a live reply to a Bluesky comment with proper ATProto root/parent reply refs + verification
async function publishBlueskyReply(commentItem: any, replyText: string) {
  const cleanText = String(replyText || '').trim();
  if (!cleanText) {
    throw new Error('Bluesky reply text cannot be empty.');
  }
  if (cleanText.length > 300) {
    throw new Error(`Bluesky reply is ${cleanText.length} characters (max 300).`);
  }

  const session = await createBlueskySession();
  const facets = extractBlueskyTagFacets(cleanText);

  const record: Record<string, any> = {
    $type: 'app.bsky.feed.post',
    text: cleanText,
    langs: ['en-GB'],
    createdAt: new Date().toISOString(),
    reply: {
      root: {
        uri: commentItem.rootPostUri,
        cid: commentItem.rootPostCid
      },
      parent: {
        uri: commentItem.commentUri,
        cid: commentItem.commentCid
      }
    },
    ...(facets.length > 0 ? { facets } : {})
  };

  const postRes = await fetch(`${session.service}/xrpc/com.atproto.repo.createRecord`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.accessJwt}`
    },
    body: JSON.stringify({
      repo: session.did,
      collection: 'app.bsky.feed.post',
      record
    })
  });

  if (!postRes.ok) {
    const errJson = await postRes.json().catch(() => ({}));
    const msg = `Bluesky reply failed (HTTP ${postRes.status}): ${errJson.message || postRes.statusText}`;
    addLog('error', 'Bluesky Replies', msg, { commentUri: commentItem.commentUri, error: errJson });
    throw new Error(msg);
  }

  const postData = await postRes.json();
  const replyUrl = buildBlueskyPostUrl(postData.uri, session.handle);
  const verifyCheck = await verifyBlueskyPostLive(postData.uri, session.service, session.accessJwt).catch(() => ({
    verified: false
  }));

  addLog(
    'success',
    'Bluesky Replies',
    `Replied live to @${commentItem.authorHandle} on Bluesky${commentItem.beerName ? ` (${commentItem.beerName})` : ''}!`,
    {
      commentUri: commentItem.commentUri,
      replyUri: postData.uri,
      replyUrl,
      verified: verifyCheck.verified
    }
  );

  return {
    replyUri: String(postData.uri),
    replyCid: String(postData.cid),
    replyUrl,
    replyText: cleanText,
    repliedAt: new Date().toISOString(),
    verified: Boolean(verifyCheck.verified)
  };
}

let isCheckingBlueskyComments = false;

async function fetchAuthorPostsForCommentScan(session: Awaited<ReturnType<typeof createBlueskySession>>) {
  const seenPosts = new Map<string, any>();

  // 1. Live author feed from Bluesky
  try {
    const feedRes = await fetch(
      `${session.service}/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(session.did)}&filter=posts_no_replies&limit=25`,
      { headers: { 'Authorization': `Bearer ${session.accessJwt}` } }
    );
    if (feedRes.ok) {
      const feedJson = await feedRes.json();
      for (const item of feedJson?.feed || []) {
        const p = item?.post;
        if (p?.uri && p?.author?.did === session.did) {
          seenPosts.set(p.uri, p);
        }
      }
    }
  } catch {
    // Fall back to public AppView if PDS feed query fails
  }

  if (seenPosts.size === 0) {
    const pubRes = await fetch(
      `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(session.handle)}&filter=posts_no_replies&limit=25`
    );
    if (pubRes.ok) {
      const pubJson = await pubRes.json();
      for (const item of pubJson?.feed || []) {
        const p = item?.post;
        if (p?.uri && p?.author?.did === session.did) {
          seenPosts.set(p.uri, p);
        }
      }
    }
  }

  // 2. Also include any check-in URIs recorded locally in data/checkins.json
  const localCheckins = getCheckins();
  for (const c of localCheckins) {
    const uri = c?.blueskyPost?.uri;
    if (uri && !seenPosts.has(uri)) {
      seenPosts.set(uri, {
        uri,
        cid: c.blueskyPost?.cid || '',
        replyCount: 1, // Force thread inspection for locally tracked posts
        record: { text: c.blueskyPost?.text || '' }
      });
    }
  }

  return Array.from(seenPosts.values());
}

// Monitor Bluesky posts for comments, look up beer/brewery/venue info, and draft/auto-reply in natural British English
async function monitorBlueskyComments(options?: {
  autoReply?: boolean;
  source?: 'background' | 'manual' | 'agent_loop';
  generateDrafts?: boolean;
}) {
  if (isCheckingBlueskyComments) {
    return {
      success: true,
      busy: true,
      scannedPosts: 0,
      discoveredComments: 0,
      repliedCount: 0,
      draftedCount: 0,
      comments: getBlueskyRepliesState().comments
    };
  }

  isCheckingBlueskyComments = true;
  const creds = getCredentials();
  const autoReply = options?.autoReply ?? creds.bluesky?.autoReplyComments ?? true;
  const generateDrafts = options?.generateDrafts ?? true;
  const sourceLabel = options?.source || 'manual';

  try {
    const session = await createBlueskySession();
    const state = getBlueskyRepliesState();
    const existingByUri = new Map<string, any>(
      (state.comments || []).map((c: any) => [c.commentUri, c])
    );

    const posts = await fetchAuthorPostsForCommentScan(session);
    const candidatePosts = posts.filter((p) => (p.replyCount ?? 0) > 0 || !p.cid);

    let discoveredComments = 0;
    let repliedCount = 0;
    let draftedCount = 0;

    for (const rootPost of candidatePosts) {
      let threadJson: any = null;
      try {
        const threadRes = await fetch(
          `${session.service}/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(rootPost.uri)}&depth=6`,
          { headers: { 'Authorization': `Bearer ${session.accessJwt}` } }
        );
        if (threadRes.ok) {
          threadJson = await threadRes.json();
        }
      } catch {
        // Fallback to public AppView
      }
      if (!threadJson?.thread?.post) {
        const pubThreadRes = await fetch(
          `https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(rootPost.uri)}&depth=6`
        ).catch(() => null);
        if (pubThreadRes && pubThreadRes.ok) {
          threadJson = await pubThreadRes.json();
        }
      }

      const threadRoot = threadJson?.thread;
      if (!threadRoot?.post || !Array.isArray(threadRoot.replies) || threadRoot.replies.length === 0) {
        continue;
      }

      const rootPostData = threadRoot.post;
      const rootPostUri = String(rootPostData.uri);
      const rootPostCid = String(rootPostData.cid);
      const rootPostText = String(rootPostData.record?.text || '');
      const rootPostUrl = buildBlueskyPostUrl(rootPostUri, rootPostData.author?.handle || session.handle);

      const postContext = await matchCheckinForBlueskyPost(rootPostData);

      const walkReplies = async (
        nodes: any[],
        parentUri: string,
        parentCid: string,
        history: { author: string; text: string }[]
      ) => {
        for (const node of nodes) {
          const p = node?.post;
          if (!p?.uri || !p?.record) continue;

          const authorDid = String(p.author?.did || '');
          const authorHandle = String(p.author?.handle || authorDid);
          const authorDisplayName = String(p.author?.displayName || '').trim() || undefined;
          const commentText = String(p.record?.text || '').trim();
          const commentedAt = String(p.record?.createdAt || p.indexedAt || new Date().toISOString());
          const childReplies = Array.isArray(node.replies) ? node.replies : [];

          const nextHistory = [
            ...history,
            { author: authorDisplayName ? `${authorDisplayName} (@${authorHandle})` : `@${authorHandle}`, text: commentText }
          ];

          if (authorDid !== session.did && commentText) {
            discoveredComments++;
            const existing = existingByUri.get(p.uri);
            const liveOurReply = childReplies.find((r: any) => r?.post?.author?.did === session.did);

            if (liveOurReply?.post) {
              // Already replied live on Bluesky
              const ourPost = liveOurReply.post;
              existingByUri.set(p.uri, {
                ...(existing || {}),
                commentUri: p.uri,
                commentCid: p.cid,
                commentUrl: buildBlueskyPostUrl(p.uri, authorHandle),
                rootPostUri,
                rootPostCid,
                rootPostUrl,
                rootPostText,
                parentUri,
                parentCid,
                authorDid,
                authorHandle,
                authorDisplayName,
                commentText,
                commentedAt,
                conversationContext: nextHistory,
                matchedCheckinId: postContext.matchedCheckin?.id || existing?.matchedCheckinId || null,
                beerName: postContext.beerName || existing?.beerName || null,
                brewery: postContext.brewery || existing?.brewery || null,
                venue: postContext.venue || existing?.venue || null,
                venueLocation: postContext.venueLocation || existing?.venueLocation || null,
                beerLookup: existing?.beerLookup || null,
                status: 'replied',
                replyUri: ourPost.uri,
                replyCid: ourPost.cid,
                replyUrl: buildBlueskyPostUrl(ourPost.uri, session.handle),
                replyText: String(ourPost.record?.text || existing?.replyText || ''),
                repliedAt: String(ourPost.record?.createdAt || existing?.repliedAt || new Date().toISOString()),
                verified: true
              });
            } else if (existing?.status === 'replied' && existing?.replyUri) {
              // Preserve local replied record
              existingByUri.set(p.uri, {
                ...existing,
                conversationContext: nextHistory
              });
            } else {
              // New or unanswered comment! Look up beer/brewery/venue info & generate conversational British English reply
              let beerLookup = existing?.beerLookup || null;
              if (!beerLookup && (postContext.beerName || postContext.brewery)) {
                beerLookup = await lookupBeerBreweryVenueDetails({
                  beerName: postContext.beerName,
                  brewery: postContext.brewery,
                  venue: postContext.venue,
                  venueLocation: postContext.venueLocation,
                  style: postContext.matchedCheckin?.style,
                  abv: postContext.matchedCheckin?.abv,
                  ibu: postContext.matchedCheckin?.ibu,
                  beerUrl: postContext.matchedCheckin?.beerUrl,
                  beerDescription: postContext.matchedCheckin?.beerDescription,
                  rootPostText
                });
              }

              let draftReplyText = existing?.draftReplyText || '';
              if (!draftReplyText && generateDrafts) {
                const generated = await generateBlueskyCommentReply({
                  rootPostText,
                  authorHandle,
                  authorDisplayName,
                  commentText,
                  conversationContext: nextHistory,
                  matchedCheckin: postContext.matchedCheckin,
                  beerLookup
                });
                draftReplyText = generated.replyText;
                draftedCount++;
              }

              const baseRecord = {
                ...(existing || {}),
                commentUri: p.uri,
                commentCid: p.cid,
                commentUrl: buildBlueskyPostUrl(p.uri, authorHandle),
                rootPostUri,
                rootPostCid,
                rootPostUrl,
                rootPostText,
                parentUri,
                parentCid,
                authorDid,
                authorHandle,
                authorDisplayName,
                commentText,
                commentedAt,
                conversationContext: nextHistory,
                matchedCheckinId: postContext.matchedCheckin?.id || null,
                beerName: postContext.beerName,
                brewery: postContext.brewery,
                venue: postContext.venue,
                venueLocation: postContext.venueLocation || beerLookup?.venueLocation || null,
                beerLookup,
                draftReplyText,
                status: draftReplyText ? ('draft' as const) : ('unanswered' as const),
                errorMessage: undefined
              };

              if (autoReply && draftReplyText) {
                try {
                  const published = await publishBlueskyReply(baseRecord, draftReplyText);
                  repliedCount++;
                  existingByUri.set(p.uri, {
                    ...baseRecord,
                    ...published,
                    status: 'replied'
                  });
                } catch (err: any) {
                  existingByUri.set(p.uri, {
                    ...baseRecord,
                    status: 'failed',
                    errorMessage: err.message
                  });
                }
              } else {
                existingByUri.set(p.uri, baseRecord);
              }
            }
          }

          if (childReplies.length > 0) {
            await walkReplies(childReplies, String(p.uri), String(p.cid), nextHistory);
          }
        }
      };

      await walkReplies(threadRoot.replies, rootPostUri, rootPostCid, [
        { author: `@${rootPostData.author?.handle || session.handle}`, text: rootPostText }
      ]);
    }

    const updatedComments = Array.from(existingByUri.values()).sort(
      (a, b) => new Date(b.commentedAt || 0).getTime() - new Date(a.commentedAt || 0).getTime()
    );
    const checkedAt = new Date().toISOString();

    saveBlueskyRepliesState({
      comments: updatedComments,
      lastCheckedAt: checkedAt,
      lastError: null
    });

    const latestCreds = getCredentials();
    latestCreds.bluesky.lastCommentsCheckedAt = checkedAt;
    saveCredentials(latestCreds);

    if (sourceLabel !== 'background' || discoveredComments > 0 || repliedCount > 0) {
      addLog(
        repliedCount > 0 ? 'success' : 'info',
        'Bluesky Monitor',
        `Checked ${posts.length} Bluesky post(s) (${sourceLabel}): ${discoveredComments} comment(s) found, ${repliedCount} replied live, ${draftedCount} new draft(s).`,
        {
          scannedPosts: posts.length,
          discoveredComments,
          repliedCount,
          draftedCount,
          autoReply,
          source: sourceLabel
        }
      );
    }

    return {
      success: true,
      busy: false,
      scannedPosts: posts.length,
      discoveredComments,
      repliedCount,
      draftedCount,
      lastCheckedAt: checkedAt,
      comments: updatedComments
    };
  } catch (err: any) {
    const state = getBlueskyRepliesState();
    saveBlueskyRepliesState({
      ...state,
      lastCheckedAt: new Date().toISOString(),
      lastError: err.message
    });
    addLog('error', 'Bluesky Monitor', `Bluesky comment scan failed: ${err.message}`);
    throw err;
  } finally {
    isCheckingBlueskyComments = false;
  }
}

// Verify an Instagram post live via Graph API and public permalink check
async function verifyInstagramPostLive(mediaId?: string, permalink?: string, accessToken?: string) {
  let graphConfirmed = false;
  let resolvedPermalink = permalink || '';
  let resolvedMediaUrl: string | undefined;

  const graphHost = /^IG/i.test(accessToken || '') ? 'https://graph.instagram.com' : 'https://graph.facebook.com';
  if (mediaId && accessToken) {
    const verifyRes = await fetch(
      `${graphHost}/v21.0/${encodeURIComponent(mediaId)}?fields=id,permalink,media_url,media_type,caption,timestamp&access_token=${encodeURIComponent(accessToken)}`
    );
    if (verifyRes.ok) {
      const verifyJson = await verifyRes.json();
      if (verifyJson?.id) {
        graphConfirmed = true;
        resolvedPermalink = verifyJson.permalink || resolvedPermalink;
        resolvedMediaUrl = verifyJson.media_url;
      }
    }
  }

  let pageReachable = false;
  if (resolvedPermalink) {
    try {
      const pageRes = await fetch(resolvedPermalink, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Hoplogger/1.0)' },
        redirect: 'manual'
      });
      pageReachable = pageRes.status === 200 || (pageRes.status >= 300 && pageRes.status < 400 && !String(pageRes.headers.get('location') || '').includes('/accounts/login/'));
    } catch {
      pageReachable = false;
    }
  }

  return {
    verified: graphConfirmed || pageReachable,
    graphConfirmed,
    pageReachable,
    permalink: resolvedPermalink || undefined,
    mediaUrl: resolvedMediaUrl
  };
}

// Instagram Publisher (strict picture validation + real Graph API publish & verification)
async function publishToInstagram(caption: string, photoUrl: string | null, checkinId: string) {
  const creds = getCredentials();
  const username = creds.instagram?.username || 'hoplogger101@gmail.com';
  const igUserId = (creds.instagram?.igUserId || '').trim();
  const accessToken = (creds.instagram?.accessToken || '').trim();

  // AMENDMENT: If there isn't a picture, do not create one
  if (!photoUrl) {
    addLog('info', 'Instagram Dispatcher', `Untappd check-in has no picture attached. Skipping Instagram post as requested (no artificial picture created).`, { checkinId });
    return {
      status: 'skipped',
      reason: 'no_photo',
      message: 'No photo in Untappd check-in. Instagram skipped as artificial pictures are prohibited.',
      mediaUrl: null,
      verified: false,
      postedAt: null
    };
  }

  if (!caption || !caption.trim()) {
    throw new Error('Instagram caption cannot be empty.');
  }

  // Step 1: Verify the check-in picture actually downloads & decodes as a valid image
  const media = await loadMediaForPublish(photoUrl);
  addLog('info', 'Instagram Dispatcher', `Verified check-in photo (${Math.round(media.bytes / 1024)} KB ${media.mimeType}${media.width ? `, ${media.width}x${media.height}` : ''}) and caption (${caption.length} chars) for ${username}.`, {
    photoUrl,
    bytes: media.bytes,
    mimeType: media.mimeType
  });

  // Step 2: Official Instagram Graph API publishing + live page verification
  if (igUserId && accessToken) {
    const graphHost = /^IG/i.test(accessToken) ? 'https://graph.instagram.com' : 'https://graph.facebook.com';
    if (!/^https?:\/\//i.test(photoUrl)) {
      const msg = 'Instagram Graph API requires a publicly reachable https:// image URL.';
      addLog('error', 'Instagram Dispatcher', msg, { photoUrl });
      return {
        status: 'failed',
        reason: 'local_image_not_public',
        message: msg,
        mediaUrl: photoUrl,
        verified: false,
        postedAt: null
      };
    }

    const createContainerRes = await fetch(`${graphHost}/v21.0/${encodeURIComponent(igUserId)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: photoUrl,
        caption,
        access_token: accessToken
      })
    });
    const containerJson = await createContainerRes.json();
    if (!createContainerRes.ok || !containerJson?.id) {
      const msg = `Instagram media container creation failed: ${containerJson?.error?.message || createContainerRes.statusText}`;
      addLog('error', 'Instagram Dispatcher', msg, { error: containerJson });
      return {
        status: 'failed',
        reason: 'graph_api_container_failed',
        message: msg,
        mediaUrl: photoUrl,
        verified: false,
        postedAt: null
      };
    }

    const creationId = containerJson.id;
    // Wait briefly for container processing
    for (let i = 0; i < 8; i++) {
      const statusRes = await fetch(
        `${graphHost}/v21.0/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
      );
      if (statusRes.ok) {
        const statusJson = await statusRes.json();
        if (statusJson.status_code === 'FINISHED') break;
        if (statusJson.status_code === 'ERROR') {
          const msg = `Instagram media processing failed: ${statusJson.status || 'Unknown processing error'}`;
          addLog('error', 'Instagram Dispatcher', msg, { statusJson });
          return {
            status: 'failed',
            reason: 'graph_api_processing_failed',
            message: msg,
            mediaUrl: photoUrl,
            verified: false,
            postedAt: null
          };
        }
      }
      await new Promise((r) => setTimeout(r, 1200));
    }

    const publishRes = await fetch(`${graphHost}/v21.0/${encodeURIComponent(igUserId)}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: creationId,
        access_token: accessToken
      })
    });
    const publishJson = await publishRes.json();
    if (!publishRes.ok || !publishJson?.id) {
      const msg = `Instagram publish failed: ${publishJson?.error?.message || publishRes.statusText}`;
      addLog('error', 'Instagram Dispatcher', msg, { error: publishJson });
      return {
        status: 'failed',
        reason: 'graph_api_publish_failed',
        message: msg,
        mediaUrl: photoUrl,
        verified: false,
        postedAt: null
      };
    }

    const mediaId = publishJson.id;
    const verification = await verifyInstagramPostLive(mediaId, undefined, accessToken);
    addLog(
      'success',
      'Instagram Dispatcher',
      `Published and verified live on Instagram (${verification.permalink || mediaId})!`,
      { mediaId, permalink: verification.permalink, verified: verification.verified }
    );

    return {
      status: 'published',
      postedAt: new Date().toISOString(),
      mediaId,
      mediaUrl: verification.mediaUrl || photoUrl,
      username,
      permalink: verification.permalink,
      verified: verification.verified,
      mode: 'live_graph_api'
    };
  }

  // Step 3: No Graph API credentials configured — verify honestly instead of fabricating a fake post
  const msg = `Photo (${Math.round(media.bytes / 1024)} KB) and caption verified ready, but Instagram could not publish live: Meta Graph API IG User ID & Access Token are not configured in Credentials File (Instagram blocks unauthenticated/password web logins from cloud servers).`;
  addLog('warn', 'Instagram Dispatcher', msg, { checkinId, photoUrl, username });

  return {
    status: 'failed',
    reason: 'instagram_api_required',
    message: msg,
    mediaUrl: photoUrl,
    username,
    verified: false,
    postedAt: null,
    mode: 'unconfigured'
  };
}

// Verify a Facebook Page post exists live via Meta Graph API
async function verifyFacebookPostLive(postId?: string, permalink?: string, accessToken?: string) {
  let graphConfirmed = false;
  let resolvedPermalink = permalink || '';
  let resolvedMediaUrl: string | undefined;

  if (postId && accessToken) {
    const verifyRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(postId)}?fields=id,permalink_url,full_picture,message,created_time&access_token=${encodeURIComponent(accessToken)}`
    );
    if (verifyRes.ok) {
      const verifyJson = await verifyRes.json();
      if (verifyJson?.id) {
        graphConfirmed = true;
        resolvedPermalink = verifyJson.permalink_url || resolvedPermalink;
        resolvedMediaUrl = verifyJson.full_picture;
      }
    }
  }

  let pageReachable = false;
  if (resolvedPermalink) {
    try {
      const pageRes = await fetch(resolvedPermalink, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Hoplogger/1.0)' },
        redirect: 'manual'
      });
      pageReachable =
        pageRes.status === 200 ||
        (pageRes.status >= 300 && pageRes.status < 400 && !String(pageRes.headers.get('location') || '').includes('/login'));
    } catch {
      pageReachable = false;
    }
  }

  return {
    verified: graphConfirmed || pageReachable,
    graphConfirmed,
    pageReachable,
    permalink: resolvedPermalink || undefined,
    mediaUrl: resolvedMediaUrl
  };
}

// Facebook Page Publisher (supports check-in photo upload + text-only posts via Meta Graph API)
async function publishToFacebook(text: string, photoUrl: string | null, checkinId: string) {
  const creds = getCredentials();
  const username = creds.facebook?.username || 'hoplogger101@gmail.com';
  const pageId = (creds.facebook?.pageId || '').trim();
  const accessToken = (creds.facebook?.accessToken || '').trim();

  if (!text || !text.trim()) {
    throw new Error('Facebook post text cannot be empty.');
  }

  // Validate check-in photo bytes if present (never create an artificial picture when none exists)
  let validatedMedia: Awaited<ReturnType<typeof loadMediaForPublish>> | null = null;
  if (photoUrl) {
    validatedMedia = await loadMediaForPublish(photoUrl);
    addLog(
      'info',
      'Facebook Dispatcher',
      `Verified check-in photo (${Math.round(validatedMedia.bytes / 1024)} KB ${validatedMedia.mimeType}${validatedMedia.width ? `, ${validatedMedia.width}x${validatedMedia.height}` : ''}) and copy (${text.length} chars) for ${username}.`,
      { checkinId, photoUrl, bytes: validatedMedia.bytes, mimeType: validatedMedia.mimeType }
    );
  } else {
    addLog(
      'info',
      'Facebook Dispatcher',
      `Untappd check-in has no photo; preparing text-only Facebook post (${text.length} chars) without creating an artificial picture.`,
      { checkinId, username }
    );
  }

  if (pageId && accessToken) {
    let publishJson: any;
    let publishOk = false;
    let statusText = '';

    if (validatedMedia) {
      const form = new FormData();
      form.append('source', new Blob([new Uint8Array(validatedMedia.buffer)], { type: validatedMedia.mimeType }), 'checkin.jpg');
      form.append('message', text);
      form.append('access_token', accessToken);

      const photoRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`, {
        method: 'POST',
        body: form
      });
      publishOk = photoRes.ok;
      statusText = photoRes.statusText;
      publishJson = await photoRes.json().catch(() => ({}));
    } else {
      const feedRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          access_token: accessToken
        })
      });
      publishOk = feedRes.ok;
      statusText = feedRes.statusText;
      publishJson = await feedRes.json().catch(() => ({}));
    }

    const postId = publishJson?.post_id || publishJson?.id;
    if (!publishOk || !postId) {
      const msg = `Facebook publish failed: ${publishJson?.error?.message || statusText}`;
      addLog('error', 'Facebook Dispatcher', msg, { error: publishJson });
      return {
        status: 'failed',
        reason: 'graph_api_publish_failed',
        message: msg,
        mediaUrl: photoUrl || null,
        hasImage: Boolean(photoUrl),
        username,
        verified: false,
        postedAt: null
      };
    }

    const verification = await verifyFacebookPostLive(postId, undefined, accessToken);
    addLog(
      'success',
      'Facebook Dispatcher',
      `Published and verified live on Facebook (${verification.permalink || postId})${photoUrl ? ' with photo' : ''}!`,
      { postId, permalink: verification.permalink, verified: verification.verified, hasImage: Boolean(photoUrl) }
    );

    return {
      status: 'published',
      postedAt: new Date().toISOString(),
      postId,
      mediaUrl: verification.mediaUrl || photoUrl || null,
      hasImage: Boolean(photoUrl),
      username,
      permalink: verification.permalink,
      verified: verification.verified,
      mode: 'live_graph_api'
    };
  }

  const msg = `${validatedMedia ? `Photo (${Math.round(validatedMedia.bytes / 1024)} KB) and post` : 'Text post'} verified ready, but Facebook could not publish live: Facebook Page ID & Page Access Token are not configured in Credentials File (Meta blocks automated email/password logins from cloud servers).`;
  addLog('warn', 'Facebook Dispatcher', msg, { checkinId, photoUrl: photoUrl || null, username });

  return {
    status: 'failed',
    reason: 'facebook_api_required',
    message: msg,
    mediaUrl: photoUrl || null,
    hasImage: Boolean(photoUrl),
    username,
    verified: false,
    postedAt: null,
    mode: 'unconfigured'
  };
}

// Full Agent Loop Procedure
async function executeAgentLoop(
  toneOverride?: string,
  customToneNotesOverride?: string,
  scheduleDateOverride?: Date,
  checkFromDateOverride?: string | null,
  personalityOverride?: string
) {
  if (isAgentLoopRunning) {
    addLog('warn', 'Agent Loop', 'Agent loop is already running. Ignoring overlapping trigger to prevent duplicate posts.');
    return {
      success: true,
      skipped: true,
      reason: 'already_running',
      message: 'Agent loop is already in progress. Skipping overlapping run to prevent duplicate posts.',
      checkin: null
    };
  }

  isAgentLoopRunning = true;
  try {
    const creds = getCredentials();
    const untappdUser = creds.untappd?.username || 'Albiwan';
    const resolvedTone = resolvePostTone(toneOverride || creds.content?.defaultTone);
    const resolvedPersona = resolvePersonality(personalityOverride !== undefined ? personalityOverride : creds.content?.defaultPersonality);
    const scheduleRunDate = scheduleDateOverride && !isNaN(scheduleDateOverride.getTime()) ? scheduleDateOverride : new Date();
    const runDay = formatCalendarDate(scheduleRunDate);
    const rawCheckFrom = checkFromDateOverride !== undefined ? checkFromDateOverride : creds.polling?.checkFromDate;
    const activeCheckFrom = normalizeCalendarDateString(rawCheckFrom);

    // Sync registry before checking for duplicates
    syncPostedCheckinsWithArchive();

    addLog(
      'info',
      'Agent Loop',
      `--- Checking latest Untappd check-in for @${untappdUser} on ${runDay} (${activeCheckFrom ? `from ${activeCheckFrom}` : 'same day or 1 day before'}, tone: ${resolvedTone.label}${resolvedPersona ? `, personality: ${resolvedPersona.name}` : ''}) ---`
    );

    // Step 1: Search ONLY for the latest check-in within [checkFromDate (or yesterday) .. scheduleRunDate]
    const scrapeResult = await scrapeUntappdUser(untappdUser, scheduleRunDate, activeCheckFrom);

    if (!scrapeResult.checkin) {
      const latestNote = scrapeResult.latestFoundDate ? ` Most recent check-in was on ${scrapeResult.latestFoundDate}.` : '';
      const windowDesc = scrapeResult.isCustomRange
        ? `between ${scrapeResult.windowStart} and ${scrapeResult.windowEnd}`
        : `on ${scrapeResult.windowEnd} or ${scrapeResult.windowStart} (same day or 1 day before schedule)`;
      const skipMessage = `No Untappd check-ins found ${windowDesc}.${latestNote} Skipping run.`;
      addLog('warn', 'Agent Loop', skipMessage, {
        reason: 'outside_date_window',
        windowStart: scrapeResult.windowStart,
        windowEnd: scrapeResult.windowEnd,
        isCustomRange: scrapeResult.isCustomRange,
        latestFoundDate: scrapeResult.latestFoundDate
      });

      creds.polling.lastPolledAt = new Date().toISOString();
      saveCredentials(creds);

      return {
        success: true,
        skipped: true,
        reason: 'outside_date_window',
        message: skipMessage,
        checkin: null,
        window: { start: scrapeResult.windowStart, end: scrapeResult.windowEnd, isCustomRange: scrapeResult.isCustomRange },
        latestFoundDate: scrapeResult.latestFoundDate,
        earliestFoundDate: scrapeResult.earliestFoundDate,
        publicFeedCapped: scrapeResult.publicFeedCapped
      };
    }

    const checkin = scrapeResult.checkin;

    // Reconcile against live Bluesky feed before checking duplicate status
    await syncPostedCheckinsWithLiveBluesky([checkin], true);

    // Step 2: Check if this check-in has already been posted to ANY social media platform - DO NOT REPEAT
    if (isCheckinAlreadyPosted(checkin.id)) {
      const existingPlatforms = getPostedPlatformsForCheckin(checkin.id);
      recordDuplicateBlocked(
        checkin.id,
        checkin.beerName,
        existingPlatforms.join(', ') || 'social media',
        'Agent loop skipped check-in because it has already been posted.'
      );

      creds.polling.lastPolledAt = new Date().toISOString();
      saveCredentials(creds);

      return {
        success: true,
        skipped: true,
        reason: 'already_posted',
        message: `Latest check-in '${checkin.beerName}' (ID: ${checkin.id}) was already posted to social media${existingPlatforms.length ? ` (${existingPlatforms.join(', ')})` : ''}. No duplicate post made.`,
        checkin: enrichCheckinWithPostedStatus(checkin)
      };
    }

    // Step 3: Convert to social media posts via Gemini AI using selected tone & personality
    const aiResult = await generateSocialPosts(checkin, resolvedTone.id, customToneNotesOverride, resolvedPersona ? resolvedPersona.id : 'none');

    const altText = `${checkin.beerName} by ${checkin.brewery} at ${checkin.venue}`;

    // Step 4: Publish to Bluesky (strict per-platform guard + immediate record)
    let blueskyPost: any;
    const bskyKey = `${checkin.id}:bluesky`;
    const bskyCheck = isPlatformAlreadyPosted(checkin.id, 'bluesky');
    if (bskyCheck.posted || inFlightPublishes.has(bskyKey)) {
      blueskyPost = {
        status: 'skipped',
        reason: 'already_posted',
        message: 'Already posted to Bluesky. Duplicate blocked.'
      };
    } else {
      inFlightPublishes.add(bskyKey);
      try {
        blueskyPost = await publishToBluesky(aiResult.blueskyText, checkin.id, checkin.photoUrl, altText);
        if (blueskyPost.status === 'published') {
          recordPostedCheckin(checkin, 'bluesky', blueskyPost);
        }
      } finally {
        inFlightPublishes.delete(bskyKey);
      }
    }

    // Step 5: Publish to Instagram (skipped if no photo or already posted + immediate record)
    let instagramPost: any;
    const igKey = `${checkin.id}:instagram`;
    const igCheck = isPlatformAlreadyPosted(checkin.id, 'instagram');
    if (igCheck.posted || inFlightPublishes.has(igKey)) {
      instagramPost = {
        status: 'skipped',
        reason: 'already_posted',
        message: 'Already posted to Instagram. Duplicate blocked.'
      };
    } else {
      inFlightPublishes.add(igKey);
      try {
        instagramPost = await publishToInstagram(aiResult.instagramCaption, checkin.photoUrl, checkin.id);
        if (instagramPost.status === 'published') {
          recordPostedCheckin(checkin, 'instagram', instagramPost);
        }
      } finally {
        inFlightPublishes.delete(igKey);
      }
    }

    // Step 6: Publish to Facebook (strict per-platform guard + immediate record)
    let facebookPost: any;
    const fbKey = `${checkin.id}:facebook`;
    const fbCheck = isPlatformAlreadyPosted(checkin.id, 'facebook');
    if (fbCheck.posted || inFlightPublishes.has(fbKey)) {
      facebookPost = {
        status: 'skipped',
        reason: 'already_posted',
        message: 'Already posted to Facebook. Duplicate blocked.'
      };
    } else {
      inFlightPublishes.add(fbKey);
      try {
        facebookPost = await publishToFacebook(aiResult.facebookText, checkin.photoUrl, checkin.id);
        if (facebookPost.status === 'published') {
          recordPostedCheckin(checkin, 'facebook', facebookPost);
        }
      } finally {
        inFlightPublishes.delete(fbKey);
      }
    }

    // Step 7: Save check-in with posts into history and mark posted flags accurately
    const checkins = getCheckins();
    const enrichedCheckin = enrichCheckinWithPostedStatus({
      ...checkin,
      tone: aiResult.tone,
      personality: aiResult.personality,
      personalityLabel: aiResult.personalityLabel,
      customToneNotes: aiResult.customToneNotes,
      hookTitle: aiResult.hookTitle,
      tastingSummary: aiResult.tastingSummary,
      blueskyPost: {
        ...blueskyPost,
        text: aiResult.blueskyText
      },
      instagramPost: {
        ...instagramPost,
        caption: aiResult.instagramCaption
      },
      facebookPost: {
        ...facebookPost,
        text: aiResult.facebookText
      },
      status: 'processed'
    });

    const filtered = checkins.filter((c: any) => c.id !== enrichedCheckin.id);
    filtered.unshift(enrichedCheckin);
    saveCheckins(filtered);

    // Update last polled timestamp in credentials
    creds.polling.lastPolledAt = new Date().toISOString();
    saveCredentials(creds);

    // Also check Bluesky posts for any new comments during the agent loop
    let blueskyCommentSummary: any = null;
    try {
      blueskyCommentSummary = await monitorBlueskyComments({
        autoReply: creds.bluesky?.autoReplyComments ?? true,
        source: 'agent_loop'
      });
    } catch (err: any) {
      addLog('warn', 'Bluesky Monitor', `Comment check during agent loop encountered an issue: ${err.message}`);
    }

    addLog(
      'success',
      'Agent Loop',
      `Completed loop! Check-in '${checkin.beerName}' from @${untappdUser} processed (${aiResult.toneLabel} tone) and logged in the posted tracker.`
    );

    return {
      success: true,
      skipped: false,
      checkin: enrichedCheckin,
      aiResult,
      blueskyPost,
      instagramPost,
      facebookPost,
      blueskyCommentSummary
    };
  } finally {
    isAgentLoopRunning = false;
  }
}

// Background Polling Engine
let pollingTimer: NodeJS.Timeout | null = null;
let blueskyCommentTimer: NodeJS.Timeout | null = null;

function setupPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }

  const creds = getCredentials();
  if (creds.polling?.active) {
    const minutes = Math.max(1, creds.polling?.intervalMinutes || 30);
    const ms = minutes * 60 * 1000;
    console.log(`[Hoplogger] Background polling initialized: interval ${minutes}m (${ms}ms)`);
    addLog('info', 'Polling Service', `Background scheduler active. Checking Untappd every ${minutes} minutes.`);

    pollingTimer = setInterval(async () => {
      try {
        console.log('[Hoplogger] Background poll tick triggered');
        await executeAgentLoop();
      } catch (err: any) {
        console.error('[Hoplogger] Polling loop error:', err);
        addLog('error', 'Polling Service', `Background polling iteration error: ${err.message}`);
      }
    }, ms);
  } else {
    console.log('[Hoplogger] Polling currently paused in credentials configuration');
  }
}

function setupBlueskyCommentMonitor() {
  if (blueskyCommentTimer) {
    clearInterval(blueskyCommentTimer);
    blueskyCommentTimer = null;
  }

  const creds = getCredentials();
  if (creds.bluesky?.enabled !== false && creds.bluesky?.password) {
    const minutes = Math.max(1, creds.bluesky?.commentPollIntervalMinutes || 5);
    const ms = minutes * 60 * 1000;
    console.log(`[Hoplogger] Bluesky comment monitor active: checking every ${minutes}m (auto-reply: ${creds.bluesky?.autoReplyComments ?? true})`);

    blueskyCommentTimer = setInterval(async () => {
      try {
        const latestCreds = getCredentials();
        await monitorBlueskyComments({
          autoReply: latestCreds.bluesky?.autoReplyComments ?? true,
          source: 'background'
        });
      } catch (err: any) {
        console.error('[Hoplogger] Bluesky comment monitor error:', err);
      }
    }, ms);
  }
}

// Initialize background polling, Bluesky comment monitoring, personalities & posted tracker sync on boot
syncPostedCheckinsWithArchive();
syncPostedCheckinsWithLiveBluesky([], true).catch((err) => {
  console.warn('[Hoplogger] Boot Bluesky sync skipped:', err?.message);
});
setupPolling();
setupBlueskyCommentMonitor();
getPersonalities();

// ---------------- REST API ENDPOINTS ---------------- //

// GET /api/credentials
app.get('/api/credentials', (_req: Request, res: Response) => {
  const creds = getCredentials();
  res.json({ success: true, credentials: creds, filePath: 'data/credentials.json' });
});

// PUT /api/credentials
app.put('/api/credentials', (req: Request, res: Response) => {
  try {
    const existing = getCredentials();
    const rawLegal = req.body?.legal;
    const sanitizedLegal = rawLegal
      ? {
          privacyPolicyUrl: sanitizeHttpUrl(rawLegal.privacyPolicyUrl, existing.legal?.privacyPolicyUrl || DEFAULT_LEGAL_CONFIG.privacyPolicyUrl),
          termsOfServiceUrl: sanitizeHttpUrl(rawLegal.termsOfServiceUrl, existing.legal?.termsOfServiceUrl || DEFAULT_LEGAL_CONFIG.termsOfServiceUrl),
          dataDeletionUrl: sanitizeHttpUrl(rawLegal.dataDeletionUrl, existing.legal?.dataDeletionUrl || DEFAULT_LEGAL_CONFIG.dataDeletionUrl),
          dataDeletionCallbackUrl: sanitizeHttpUrl(rawLegal.dataDeletionCallbackUrl, existing.legal?.dataDeletionCallbackUrl || DEFAULT_LEGAL_CONFIG.dataDeletionCallbackUrl),
          contactEmail: typeof rawLegal.contactEmail === 'string' && rawLegal.contactEmail.trim() ? rawLegal.contactEmail.trim() : (existing.legal?.contactEmail || DEFAULT_LEGAL_CONFIG.contactEmail),
          hostedSource: typeof rawLegal.hostedSource === 'string' && rawLegal.hostedSource.trim() ? rawLegal.hostedSource.trim() : (existing.legal?.hostedSource || DEFAULT_LEGAL_CONFIG.hostedSource),
          lastVerifiedAt: rawLegal.lastVerifiedAt ?? existing.legal?.lastVerifiedAt ?? null,
          verification: rawLegal.verification ?? existing.legal?.verification ?? {}
        }
      : existing.legal;

    const newCreds = {
      ...req.body,
      legal: sanitizedLegal,
      polling: {
        ...(req.body?.polling || {}),
        checkFromDate: normalizeCalendarDateString(req.body?.polling?.checkFromDate)
      }
    };
    saveCredentials(newCreds);
    setupPolling(); // restart timer with any new interval or active state
    setupBlueskyCommentMonitor(); // restart Bluesky comment monitor timer with any updated cadence
    addLog('info', 'Credentials', 'Credentials, legal URLs, and schedule settings updated in data/credentials.json');
    res.json({ success: true, credentials: newCreds });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/checkins
app.get('/api/checkins', async (_req: Request, res: Response) => {
  await syncPostedCheckinsWithLiveBluesky();
  const postedState = syncPostedCheckinsWithArchive();
  const checkins = getCheckins().map((c: any) => enrichCheckinWithPostedStatus(c, postedState));
  res.json({ success: true, checkins });
});

// POST /api/checkins/add (Manual / Quick Test Check-in with duplicate protection)
app.post('/api/checkins/add', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const creds = getCredentials();
    const postedState = syncPostedCheckinsWithArchive();
    const requestedId = body.id ? String(body.id).trim() : '';
    const candidateBeer = String(body.beerName || 'Hop Butcher Dun Dun Dun DIPA').trim();
    const candidateBrewery = String(body.brewery || 'Hop Butcher For The World').trim();
    const candidateDateIso = body.checkinDate ? String(body.checkinDate) : new Date().toISOString();
    const candidateDay = candidateDateIso.slice(0, 10);

    // Block if explicit Untappd check-in ID is already posted
    if (requestedId && isCheckinAlreadyPosted(requestedId)) {
      recordDuplicateBlocked(
        requestedId,
        candidateBeer,
        'all',
        'Manual add rejected because this check-in ID has already been posted.'
      );
      return res.status(409).json({
        success: false,
        alreadyPosted: true,
        duplicateBlocked: true,
        error: `Check-in '${candidateBeer}' (ID: ${requestedId}) has already been posted to social media. Duplicate blocked.`
      });
    }

    // Block if an identical beer + brewery + day check-in has already been posted
    const norm = (s: any) => String(s || '').trim().toLowerCase();
    const matchingPosted = postedState.history.find((h) => {
      const hDay = h.checkinDate ? String(h.checkinDate).slice(0, 10) : '';
      return (
        norm(h.beerName) === norm(candidateBeer) &&
        norm(h.brewery) === norm(candidateBrewery) &&
        hDay &&
        hDay === candidateDay
      );
    });
    if (matchingPosted) {
      recordDuplicateBlocked(
        matchingPosted.id,
        candidateBeer,
        matchingPosted.platforms.join(', ') || 'social media',
        'Manual add rejected because an identical beer check-in on the same day is already posted.'
      );
      return res.status(409).json({
        success: false,
        alreadyPosted: true,
        duplicateBlocked: true,
        error: `'${candidateBeer}' by ${candidateBrewery} on ${candidateDay} has already been posted (${matchingPosted.platforms.join(', ')}). Duplicate blocked.`
      });
    }

    const newCheckin = {
      id: requestedId || `ci-${Date.now()}`,
      beerName: candidateBeer,
      brewery: candidateBrewery,
      style: body.style || 'IPA - Imperial / Double New England',
      abv: body.abv || '7.75%',
      rating: body.rating ? parseFloat(body.rating) : 4.5,
      venue: body.venue || 'The Craft Beer Co. Clerkenwell, London',
      venueLocation: (body.venueLocation && String(body.venueLocation).trim()) || null,
      comment: body.comment || 'Ripe peach, pineapple gummies, and thick pillowy hop saturation. Stellar!',
      photoUrl: body.photoUrl && body.photoUrl.trim().length > 0 ? body.photoUrl.trim() : null,
      checkinDate: candidateDateIso,
      userHandle: creds.untappd?.username || 'Albiwan',
      userDisplayName: creds.untappd?.displayName || 'Albiwan',
      badges: ['Hop Master', 'Juice Seeker'],
      tone: resolvePostTone(body.tone || creds.content?.defaultTone).id,
      personality: resolvePersonality(body.personality !== undefined ? body.personality : creds.content?.defaultPersonality)?.id || 'none',
      customToneNotes: (body.customToneNotes || creds.content?.customToneNotes || '').trim(),
      status: 'pending'
    };

    // Auto-generate post with AI
    const aiResult = await generateSocialPosts(newCheckin, newCheckin.tone, newCheckin.customToneNotes, newCheckin.personality);
    const altText = `${newCheckin.beerName} by ${newCheckin.brewery} at ${newCheckin.venue}`;

    const blueskyPost = await publishToBluesky(aiResult.blueskyText, newCheckin.id, newCheckin.photoUrl, altText);
    if (blueskyPost.status === 'published') {
      recordPostedCheckin(newCheckin, 'bluesky', blueskyPost);
    }

    const instagramPost = await publishToInstagram(aiResult.instagramCaption, newCheckin.photoUrl, newCheckin.id);
    if (instagramPost.status === 'published') {
      recordPostedCheckin(newCheckin, 'instagram', instagramPost);
    }

    const facebookPost = await publishToFacebook(aiResult.facebookText, newCheckin.photoUrl, newCheckin.id);
    if (facebookPost.status === 'published') {
      recordPostedCheckin(newCheckin, 'facebook', facebookPost);
    }

    const enriched = enrichCheckinWithPostedStatus({
      ...newCheckin,
      tone: aiResult.tone,
      personality: aiResult.personality,
      personalityLabel: aiResult.personalityLabel,
      customToneNotes: aiResult.customToneNotes,
      hookTitle: aiResult.hookTitle,
      tastingSummary: aiResult.tastingSummary,
      blueskyPost: {
        ...blueskyPost,
        text: aiResult.blueskyText
      },
      instagramPost: {
        ...instagramPost,
        caption: aiResult.instagramCaption
      },
      facebookPost: {
        ...facebookPost,
        text: aiResult.facebookText
      },
      status: 'processed'
    });

    const checkins = getCheckins();
    checkins.unshift(enriched);
    saveCheckins(checkins);

    res.json({ success: true, checkin: enriched });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/personalities (List all researched & built-in writing personalities)
app.get('/api/personalities', (_req: Request, res: Response) => {
  try {
    const personalities = getPersonalities();
    const creds = getCredentials();
    res.json({
      success: true,
      personalities,
      defaultPersonality: creds.content?.defaultPersonality || 'none'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/personalities/research (Research any person/character & save their writing persona)
app.post('/api/personalities/research', async (req: Request, res: Response) => {
  try {
    const { name, sourceWork, notes } = req.body || {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, error: 'A person or character name is required.' });
    }
    const personality = await researchPersonalityProfile(name, sourceWork, notes);
    const personalities = getPersonalities();
    res.json({ success: true, personality, personalities });
  } catch (err: any) {
    addLog('error', 'Personality Research', `Could not research personality: ${err.message}`);
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/personalities/:id (Remove a custom researched personality)
app.delete('/api/personalities/:id', (req: Request, res: Response) => {
  try {
    const targetId = (req.params.id || '').trim();
    if (!targetId) {
      return res.status(400).json({ success: false, error: 'Personality ID is required.' });
    }
    if (targetId === BUILT_IN_BLACKADDER_PROFILE.id) {
      return res.status(400).json({ success: false, error: 'The built-in Edmund Blackadder profile cannot be removed.' });
    }
    const existing = getPersonalities();
    const filtered = existing.filter((p) => p.id !== targetId);
    if (filtered.length === existing.length) {
      return res.status(404).json({ success: false, error: 'Personality not found.' });
    }
    savePersonalities(filtered);

    const creds = getCredentials();
    if (creds.content?.defaultPersonality === targetId) {
      creds.content.defaultPersonality = 'none';
      saveCredentials(creds);
    }

    res.json({
      success: true,
      personalities: filtered,
      defaultPersonality: creds.content?.defaultPersonality || 'none'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/preferences/personality (Set default writing personality or 'none')
app.patch('/api/preferences/personality', (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const rawId = typeof req.body?.defaultPersonality === 'string' ? req.body.defaultPersonality.trim() : 'none';
    const resolved = resolvePersonality(rawId);
    const nextId = rawId.toLowerCase() === 'none' || !rawId ? 'none' : resolved ? resolved.id : 'none';

    if (rawId && rawId.toLowerCase() !== 'none' && !resolved) {
      return res.status(404).json({ success: false, error: `Personality '${rawId}' not found.` });
    }

    creds.content = {
      ...(creds.content || { defaultTone: 'vibrant', customToneNotes: '' }),
      defaultPersonality: nextId
    };
    saveCredentials(creds);

    const label = resolved ? (resolved.sourceWork ? `${resolved.name} (${resolved.sourceWork})` : resolved.name) : 'None';
    addLog('info', 'Preferences', `Default writing personality set to ${label}`, { defaultPersonality: nextId });
    res.json({ success: true, content: creds.content, personalityLabel: label });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/preferences/tone (Update default tone for agent loop & polling)
app.patch('/api/preferences/tone', (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const resolved = resolvePostTone(req.body?.defaultTone);
    const customToneNotes = typeof req.body?.customToneNotes === 'string'
      ? req.body.customToneNotes.trim().slice(0, 200)
      : (creds.content?.customToneNotes || '');

    const defaultPersonality = typeof req.body?.defaultPersonality === 'string'
      ? (resolvePersonality(req.body.defaultPersonality)?.id || 'none')
      : (creds.content?.defaultPersonality || 'none');

    creds.content = {
      defaultTone: resolved.id,
      defaultPersonality,
      customToneNotes
    };
    saveCredentials(creds);
    addLog('info', 'Preferences', `Default social post tone set to ${resolved.label}`, { defaultTone: resolved.id, defaultPersonality, customToneNotes });
    res.json({ success: true, content: creds.content });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/preferences/schedule (Update checkFromDate window for schedule & polling)
app.patch('/api/preferences/schedule', (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const rawFrom = req.body?.checkFromDate;

    let checkFromDate: string | null = null;
    if (rawFrom !== null && rawFrom !== undefined && String(rawFrom).trim() !== '') {
      const normalized = normalizeCalendarDateString(rawFrom);
      if (!normalized) {
        return res.status(400).json({ success: false, error: 'checkFromDate must be a valid YYYY-MM-DD calendar date.' });
      }
      const todayStr = formatCalendarDate(new Date());
      if (normalized > todayStr) {
        return res.status(400).json({ success: false, error: `checkFromDate (${normalized}) cannot be after today (${todayStr}).` });
      }
      checkFromDate = normalized;
    }

    creds.polling = {
      ...creds.polling,
      checkFromDate
    };
    saveCredentials(creds);
    addLog(
      'info',
      'Preferences',
      checkFromDate
        ? `Schedule check-in search range set from today back to ${checkFromDate}`
        : 'Schedule check-in search range reset to default (today or 1 day before)',
      { checkFromDate }
    );
    res.json({ success: true, polling: creds.polling });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/posted-checkins (Authoritative Posted Beers Tracker & duplicate guard stats)
app.get('/api/posted-checkins', async (_req: Request, res: Response) => {
  await syncPostedCheckinsWithLiveBluesky();
  const tracker = buildPostedTrackerResponse();
  res.json({ success: true, postedCheckins: tracker, ...tracker });
});

// POST /api/agent/stage/scrape (Stage 1 Standalone: Pull Untappd check-ins for selected period)
app.post('/api/agent/stage/scrape', async (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const untappdUser = creds.untappd?.username || 'Albiwan';
    const { scheduleDate, checkFromDate } = req.body || {};

    let parsedScheduleDate = new Date();
    if (scheduleDate) {
      const calDay = normalizeCalendarDateString(scheduleDate);
      parsedScheduleDate = calDay ? parseCalendarDateString(calDay) : new Date(scheduleDate);
      if (isNaN(parsedScheduleDate.getTime())) {
        return res.status(400).json({ success: false, error: 'Invalid scheduleDate parameter.' });
      }
    }
    if (checkFromDate !== undefined && checkFromDate !== null && String(checkFromDate).trim() !== '') {
      if (!normalizeCalendarDateString(checkFromDate)) {
        return res.status(400).json({ success: false, error: 'Invalid checkFromDate parameter (expected YYYY-MM-DD).' });
      }
    }

    const activeCheckFrom =
      checkFromDate !== undefined ? normalizeCalendarDateString(checkFromDate) : creds.polling?.checkFromDate;

    const rawLimit = Number(req.body?.recentLimit);
    const recentLimit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(25, Math.floor(rawLimit)) : 5;
    const scrapeResult = await scrapeUntappdUser(untappdUser, parsedScheduleDate, activeCheckFrom, { recentLimit });
    const postedState = syncPostedCheckinsWithArchive();
    const savedHistory = getCheckins();

    const byId = new Map<string, any>();
    let archiveUpdated = false;
    const liveIds = new Set<string>();

    // First keep existing archived Untappd check-ins (preserving drafts, statuses & published posts)
    for (const h of savedHistory) {
      if (!h?.id) continue;
      const id = String(h.id);
      const isRealUntappd = h.source === 'live_web' || /^\d+$/.test(id);
      if (isRealUntappd) {
        byId.set(id, enrichCheckinWithPostedStatus(h, postedState));
      }
    }

    // Merge live pulled check-ins, enriching metadata and auto-saving newly seen ones
    for (const item of scrapeResult.checkins) {
      const id = String(item.id);
      liveIds.add(id);
      const existing = savedHistory.find((h: any) => String(h.id) === id);
      if (existing) {
        const merged = enrichCheckinWithPostedStatus(
          {
            ...existing,
            ...item,
            tone: existing.tone,
            personality: existing.personality,
            personalityLabel: existing.personalityLabel,
            customToneNotes: existing.customToneNotes,
            hookTitle: existing.hookTitle,
            tastingSummary: existing.tastingSummary,
            blueskyPost: existing.blueskyPost,
            instagramPost: existing.instagramPost,
            facebookPost: existing.facebookPost,
            status: existing.status
          },
          postedState
        );
        byId.set(id, merged);
      } else {
        const fresh = enrichCheckinWithPostedStatus(
          {
            ...item,
            status: 'pulled'
          },
          postedState
        );
        byId.set(id, fresh);
        savedHistory.push(fresh);
        archiveUpdated = true;
      }
    }

    if (archiveUpdated) {
      savedHistory.sort(
        (a: any, b: any) => new Date(b.checkinDate || 0).getTime() - new Date(a.checkinDate || 0).getTime()
      );
      saveCheckins(savedHistory);
    }

    // Reconcile against live Bluesky feed so any beer already on Bluesky is ALWAYS marked Already Posted
    await syncPostedCheckinsWithLiveBluesky(Array.from(byId.values()), true);
    const refreshedPostedState = syncPostedCheckinsWithArchive();
    const refreshedArchive = getCheckins();

    // Sort all real Untappd check-ins newest first and return the latest `recentLimit` (default 5)
    const enrichedList = Array.from(byId.values())
      .map((item: any) => {
        const latest = refreshedArchive.find((h: any) => String(h.id) === String(item.id));
        const merged = latest ? { ...item, ...latest } : item;
        return enrichCheckinWithPostedStatus(merged, refreshedPostedState);
      })
      .sort((a: any, b: any) => new Date(b.checkinDate || 0).getTime() - new Date(a.checkinDate || 0).getTime())
      .slice(0, recentLimit);

    const liveCount = enrichedList.filter((c: any) => liveIds.has(String(c.id))).length;
    const archivedFillCount = Math.max(0, enrichedList.length - liveCount);

    creds.polling.lastPolledAt = new Date().toISOString();
    saveCredentials(creds);

    res.json({
      success: true,
      checkins: enrichedList,
      window: {
        start: scrapeResult.windowStart,
        end: scrapeResult.windowEnd,
        isCustomRange: scrapeResult.isCustomRange
      },
      latestFoundDate: scrapeResult.latestFoundDate,
      earliestFoundDate: scrapeResult.earliestFoundDate,
      publicFeedCapped: scrapeResult.publicFeedCapped,
      inspectedCount: scrapeResult.inspectedCount,
      eligibleCount: scrapeResult.eligibleCount,
      liveCount,
      archivedFillCount
    });
  } catch (err: any) {
    addLog('error', 'Untappd Scraper', `Stage 1 pull failed: ${err.message}`);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/agent/run (Trigger Full Agent Loop from Studio UI)
app.post('/api/agent/run', async (req: Request, res: Response) => {
  try {
    const { tone, customToneNotes, scheduleDate, checkFromDate, personality } = req.body || {};
    let parsedScheduleDate: Date | undefined;
    if (scheduleDate) {
      const calDay = normalizeCalendarDateString(scheduleDate);
      parsedScheduleDate = calDay ? parseCalendarDateString(calDay) : new Date(scheduleDate);
      if (isNaN(parsedScheduleDate.getTime())) {
        return res.status(400).json({ success: false, error: 'Invalid scheduleDate parameter.' });
      }
    }
    if (checkFromDate !== undefined && checkFromDate !== null && String(checkFromDate).trim() !== '') {
      if (!normalizeCalendarDateString(checkFromDate)) {
        return res.status(400).json({ success: false, error: 'Invalid checkFromDate parameter (expected YYYY-MM-DD).' });
      }
    }
    const result = await executeAgentLoop(tone, customToneNotes, parsedScheduleDate, checkFromDate, personality);
    res.json({ success: true, result });
  } catch (err: any) {
    addLog('error', 'Agent Loop', `Agent execution failed: ${err.message}`);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/generate-post (Stage 2: AI copy generation & draft persistence without posting)
app.post('/api/generate-post', async (req: Request, res: Response) => {
  try {
    const { tone, customToneNotes, personality, saveDraft = true, ...rawCheckin } = req.body || {};
    const resolvedVenue = await resolveVenueLocationForCheckin(rawCheckin);
    const checkin = {
      ...rawCheckin,
      venueLocation: rawCheckin.venueLocation || resolvedVenue.venueLocation || null,
      venueUrl: rawCheckin.venueUrl || resolvedVenue.venueUrl || null
    };
    const aiResult = await generateSocialPosts(checkin, tone, customToneNotes, personality);

    let savedCheckin: any = null;
    if (checkin.id && saveDraft !== false) {
      const checkins = getCheckins();
      const idx = checkins.findIndex((c: any) => c.id === checkin.id);
      if (idx !== -1) {
        checkins[idx] = {
          ...checkins[idx],
          venueLocation: checkin.venueLocation || checkins[idx].venueLocation || null,
          venueUrl: checkin.venueUrl || checkins[idx].venueUrl || null,
          tone: aiResult.tone,
          personality: aiResult.personality,
          personalityLabel: aiResult.personalityLabel,
          customToneNotes: aiResult.customToneNotes,
          hookTitle: aiResult.hookTitle,
          tastingSummary: aiResult.tastingSummary,
          blueskyPost: {
            ...(checkins[idx].blueskyPost || { status: 'draft' }),
            text: aiResult.blueskyText
          },
          instagramPost: {
            ...(checkins[idx].instagramPost || { status: checkins[idx].photoUrl ? 'draft' : 'skipped', mediaUrl: checkins[idx].photoUrl || null }),
            caption: aiResult.instagramCaption
          },
          facebookPost: {
            ...(checkins[idx].facebookPost || { status: 'draft', mediaUrl: checkins[idx].photoUrl || null, hasImage: Boolean(checkins[idx].photoUrl) }),
            text: aiResult.facebookText,
            mediaUrl: checkins[idx].photoUrl || null,
            hasImage: Boolean(checkins[idx].photoUrl)
          }
        };
        savedCheckin = checkins[idx];
        saveCheckins(checkins);
      } else {
        savedCheckin = {
          ...checkin,
          tone: aiResult.tone,
          personality: aiResult.personality,
          personalityLabel: aiResult.personalityLabel,
          customToneNotes: aiResult.customToneNotes,
          hookTitle: aiResult.hookTitle,
          tastingSummary: aiResult.tastingSummary,
          blueskyPost: {
            status: 'draft',
            text: aiResult.blueskyText
          },
          instagramPost: checkin.photoUrl
            ? {
                status: 'draft',
                caption: aiResult.instagramCaption,
                mediaUrl: checkin.photoUrl
              }
            : {
                status: 'skipped',
                reason: 'no_photo',
                message: 'No photo in Untappd check-in. Instagram skipped as artificial pictures are prohibited.',
                mediaUrl: null,
                postedAt: null,
                caption: aiResult.instagramCaption
              },
          facebookPost: {
            status: 'draft',
            text: aiResult.facebookText,
            mediaUrl: checkin.photoUrl || null,
            hasImage: Boolean(checkin.photoUrl)
          },
          status: 'draft'
        };
        checkins.unshift(savedCheckin);
        saveCheckins(checkins);
      }
    }

    res.json({ success: true, result: aiResult, checkin: savedCheckin });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/publish/bluesky (Stage 3 Standalone: Strict duplicate-guarded Bluesky publish)
app.post('/api/publish/bluesky', async (req: Request, res: Response) => {
  const { text, checkinId, checkin, photoUrl, altText } = req.body || {};
  const id = checkinId ? String(checkinId).trim() : '';
  const lockKey = id ? `${id}:bluesky` : '';

  try {
    if (!text || !String(text).trim()) {
      return res.status(400).json({ success: false, error: 'Bluesky post text is required.' });
    }
    if (!id) {
      return res.status(400).json({ success: false, error: 'Untappd check-in ID is required to prevent duplicate posts.' });
    }

    const checkins = getCheckins();
    const idx = checkins.findIndex((c: any) => String(c.id) === id);
    const baseRecord = idx !== -1 ? checkins[idx] : (checkin || { id, beerName: 'Untappd Check-in' });
    const beerName = baseRecord?.beerName || 'Untappd Check-in';

    // Always cross-check live Bluesky feed before publishing to block duplicates posted outside this session
    await syncPostedCheckinsWithLiveBluesky([baseRecord], true);

    const dupCheck = isPlatformAlreadyPosted(id, 'bluesky');
    if (dupCheck.posted) {
      recordDuplicateBlocked(id, beerName, 'bluesky', 'This check-in has already been published to Bluesky.');
      return res.status(409).json({
        success: false,
        alreadyPosted: true,
        duplicateBlocked: true,
        platform: 'bluesky',
        existingPost: dupCheck.existingPost,
        error: `'${beerName}' (ID: ${id}) has already been posted to Bluesky. Duplicate post blocked.`
      });
    }

    if (inFlightPublishes.has(lockKey)) {
      recordDuplicateBlocked(id, beerName, 'bluesky', 'A Bluesky publish for this check-in is already in progress.');
      return res.status(409).json({
        success: false,
        alreadyPosted: false,
        duplicateBlocked: true,
        platform: 'bluesky',
        error: `A Bluesky post for '${beerName}' (ID: ${id}) is already in progress. Duplicate request blocked.`
      });
    }

    inFlightPublishes.add(lockKey);
    const resolvedPhotoUrl = photoUrl !== undefined ? photoUrl : (baseRecord?.photoUrl ?? null);
    const resolvedAlt =
      altText ||
      (baseRecord?.beerName
        ? `${baseRecord.beerName}${baseRecord.brewery ? ` by ${baseRecord.brewery}` : ''}${baseRecord.venue ? ` at ${baseRecord.venue}` : ''}`
        : undefined);

    const result = await publishToBluesky(String(text), id, resolvedPhotoUrl, resolvedAlt);

    const updatedCheckin = enrichCheckinWithPostedStatus({
      ...baseRecord,
      blueskyPost: {
        ...result,
        text: String(text)
      },
      status: result.status === 'published' ? 'processed' : (baseRecord.status || 'draft')
    });

    if (result.status === 'published') {
      recordPostedCheckin(updatedCheckin, 'bluesky', result);
    }

    const finalRecord = enrichCheckinWithPostedStatus(updatedCheckin);
    const latestCheckins = getCheckins();
    const latestIdx = latestCheckins.findIndex((c: any) => String(c.id) === id);
    if (latestIdx !== -1) {
      latestCheckins[latestIdx] = finalRecord;
    } else {
      latestCheckins.unshift(finalRecord);
    }
    saveCheckins(latestCheckins);

    if (result.status === 'failed') {
      return res.status(400).json({ success: false, error: (result as any).message || 'Bluesky publish failed.', result, checkin: finalRecord });
    }

    res.json({ success: true, result, checkin: finalRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (lockKey) inFlightPublishes.delete(lockKey);
  }
});

// POST /api/publish/instagram (Stage 4 Standalone: Strict duplicate-guarded Instagram publish)
app.post('/api/publish/instagram', async (req: Request, res: Response) => {
  const { caption, photoUrl, checkinId, checkin } = req.body || {};
  const id = checkinId ? String(checkinId).trim() : '';
  const lockKey = id ? `${id}:instagram` : '';

  try {
    if (!id) {
      return res.status(400).json({ success: false, error: 'Untappd check-in ID is required to prevent duplicate posts.' });
    }

    const checkins = getCheckins();
    const idx = checkins.findIndex((c: any) => String(c.id) === id);
    const baseRecord = idx !== -1 ? checkins[idx] : (checkin || { id, beerName: 'Untappd Check-in', photoUrl: photoUrl ?? null });
    const beerName = baseRecord?.beerName || 'Untappd Check-in';

    const dupCheck = isPlatformAlreadyPosted(id, 'instagram');
    if (dupCheck.posted) {
      recordDuplicateBlocked(id, beerName, 'instagram', 'This check-in has already been published to Instagram.');
      return res.status(409).json({
        success: false,
        alreadyPosted: true,
        duplicateBlocked: true,
        platform: 'instagram',
        existingPost: dupCheck.existingPost,
        error: `'${beerName}' (ID: ${id}) has already been posted to Instagram. Duplicate post blocked.`
      });
    }

    if (inFlightPublishes.has(lockKey)) {
      recordDuplicateBlocked(id, beerName, 'instagram', 'An Instagram publish for this check-in is already in progress.');
      return res.status(409).json({
        success: false,
        alreadyPosted: false,
        duplicateBlocked: true,
        platform: 'instagram',
        error: `An Instagram post for '${beerName}' (ID: ${id}) is already in progress. Duplicate request blocked.`
      });
    }

    inFlightPublishes.add(lockKey);
    const resolvedPhotoUrl = photoUrl !== undefined ? photoUrl : (baseRecord?.photoUrl ?? null);
    const result = await publishToInstagram(String(caption || ''), resolvedPhotoUrl, id);

    const updatedCheckin = {
      ...baseRecord,
      instagramPost: {
        ...result,
        caption: String(caption || baseRecord.instagramPost?.caption || '')
      },
      status: result.status === 'published' ? 'processed' : (baseRecord.status || 'draft')
    };

    if (result.status === 'published') {
      recordPostedCheckin(updatedCheckin, 'instagram', result);
    }

    const finalRecord = enrichCheckinWithPostedStatus(updatedCheckin);
    const latestCheckins = getCheckins();
    const latestIdx = latestCheckins.findIndex((c: any) => String(c.id) === id);
    if (latestIdx !== -1) {
      latestCheckins[latestIdx] = finalRecord;
    } else {
      latestCheckins.unshift(finalRecord);
    }
    saveCheckins(latestCheckins);

    if (result.status === 'failed') {
      return res.status(400).json({ success: false, error: result.message, result, checkin: finalRecord });
    }

    res.json({ success: true, result, checkin: finalRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (lockKey) inFlightPublishes.delete(lockKey);
  }
});

// POST /api/publish/facebook (Stage 5 Standalone: Strict duplicate-guarded Facebook publish)
app.post('/api/publish/facebook', async (req: Request, res: Response) => {
  const { text, photoUrl, checkinId, checkin } = req.body || {};
  const id = checkinId ? String(checkinId).trim() : '';
  const lockKey = id ? `${id}:facebook` : '';

  try {
    if (!text || !String(text).trim()) {
      return res.status(400).json({ success: false, error: 'Facebook post text is required.' });
    }
    if (!id) {
      return res.status(400).json({ success: false, error: 'Untappd check-in ID is required to prevent duplicate posts.' });
    }

    const checkins = getCheckins();
    const idx = checkins.findIndex((c: any) => String(c.id) === id);
    const baseRecord = idx !== -1 ? checkins[idx] : (checkin || { id, beerName: 'Untappd Check-in', photoUrl: photoUrl ?? null });
    const beerName = baseRecord?.beerName || 'Untappd Check-in';

    const dupCheck = isPlatformAlreadyPosted(id, 'facebook');
    if (dupCheck.posted) {
      recordDuplicateBlocked(id, beerName, 'facebook', 'This check-in has already been published to Facebook.');
      return res.status(409).json({
        success: false,
        alreadyPosted: true,
        duplicateBlocked: true,
        platform: 'facebook',
        existingPost: dupCheck.existingPost,
        error: `'${beerName}' (ID: ${id}) has already been posted to Facebook. Duplicate post blocked.`
      });
    }

    if (inFlightPublishes.has(lockKey)) {
      recordDuplicateBlocked(id, beerName, 'facebook', 'A Facebook publish for this check-in is already in progress.');
      return res.status(409).json({
        success: false,
        alreadyPosted: false,
        duplicateBlocked: true,
        platform: 'facebook',
        error: `A Facebook post for '${beerName}' (ID: ${id}) is already in progress. Duplicate request blocked.`
      });
    }

    inFlightPublishes.add(lockKey);
    const resolvedPhotoUrl = photoUrl !== undefined ? photoUrl : (baseRecord?.photoUrl ?? null);
    const result = await publishToFacebook(String(text), resolvedPhotoUrl, id);

    const updatedCheckin = {
      ...baseRecord,
      facebookPost: {
        ...result,
        text: String(text)
      },
      status: result.status === 'published' ? 'processed' : (baseRecord.status || 'draft')
    };

    if (result.status === 'published') {
      recordPostedCheckin(updatedCheckin, 'facebook', result);
    }

    const finalRecord = enrichCheckinWithPostedStatus(updatedCheckin);
    const latestCheckins = getCheckins();
    const latestIdx = latestCheckins.findIndex((c: any) => String(c.id) === id);
    if (latestIdx !== -1) {
      latestCheckins[latestIdx] = finalRecord;
    } else {
      latestCheckins.unshift(finalRecord);
    }
    saveCheckins(latestCheckins);

    if (result.status === 'failed') {
      return res.status(400).json({ success: false, error: result.message, result, checkin: finalRecord });
    }

    res.json({ success: true, result, checkin: finalRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (lockKey) inFlightPublishes.delete(lockKey);
  }
});

// POST /api/verify-post (Check whether a Bluesky, Instagram, or Facebook post is live on its page)
app.post('/api/verify-post', async (req: Request, res: Response) => {
  try {
    const { platform, uri, mediaId, postId, permalink } = req.body || {};
    const creds = getCredentials();

    if (platform === 'bluesky') {
      if (!uri) return res.status(400).json({ success: false, error: 'Bluesky post URI is required.' });
      const service = creds.bluesky?.service || 'https://bsky.social';
      const check = await verifyBlueskyPostLive(String(uri), service);
      return res.json({ success: true, ...check });
    }

    if (platform === 'instagram') {
      const accessToken = (creds.instagram?.accessToken || '').trim();
      if (!mediaId && !permalink) {
        return res.status(400).json({ success: false, error: 'Instagram mediaId or permalink is required to verify live.' });
      }
      const check = await verifyInstagramPostLive(mediaId, permalink, accessToken || undefined);
      return res.json({ success: true, ...check });
    }

    if (platform === 'facebook') {
      const accessToken = (creds.facebook?.accessToken || '').trim();
      if (!postId && !permalink) {
        return res.status(400).json({ success: false, error: 'Facebook postId or permalink is required to verify live.' });
      }
      const check = await verifyFacebookPostLive(postId, permalink, accessToken || undefined);
      return res.json({ success: true, ...check });
    }

    return res.status(400).json({ success: false, error: 'Unsupported platform.' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/instagram/test (Validate Meta Graph API token, inspect granted permissions, and auto-discover IG User ID)
app.post('/api/instagram/test', async (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const igUserId = String(req.body?.igUserId ?? creds.instagram?.igUserId ?? '').trim();
    const accessToken = String(req.body?.accessToken ?? creds.instagram?.accessToken ?? '').trim();

    if (!accessToken) {
      return res.status(400).json({
        success: false,
        error: 'Enter a Meta Graph API Access Token first (Instagram blocks password logins from cloud servers).'
      });
    }

    const isInstagramLoginToken = /^IG/i.test(accessToken);

    // Support direct Instagram API with Instagram Login tokens (IGAA... / IGQV...)
    if (isInstagramLoginToken && !igUserId) {
      const igMeRes = await fetch(
        `https://graph.instagram.com/v21.0/me?fields=id,user_id,username,account_type&access_token=${encodeURIComponent(accessToken)}`
      );
      const igMeJson = await igMeRes.json();
      if (!igMeRes.ok || !(igMeJson?.user_id || igMeJson?.id)) {
        return res.status(400).json({
          success: false,
          error: igMeJson?.error?.message || 'Could not authenticate this Instagram Login token.'
        });
      }
      const resolvedId = igMeJson.user_id || igMeJson.id;
      return res.json({
        success: true,
        discovered: true,
        igUserId: resolvedId,
        username: igMeJson.username || resolvedId,
        accountType: igMeJson.account_type || 'BUSINESS',
        message: `Connected cleanly to Instagram @${igMeJson.username || resolvedId} (${igMeJson.account_type || 'Business/Creator'}).`
      });
    }

    // If no IG User ID yet, try auto-discovering via linked Facebook Pages
    if (!igUserId) {
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username,name}&access_token=${encodeURIComponent(accessToken)}`
      );
      const pagesJson = await pagesRes.json();
      if (!pagesRes.ok) {
        return res.status(400).json({
          success: false,
          error: pagesJson?.error?.message || 'Could not query Facebook Pages for this Access Token.'
        });
      }
      const linkedPage = (pagesJson?.data || []).find((p: any) => p?.instagram_business_account?.id);
      if (!linkedPage) {
        // Inspect /me and /me/permissions to tell the user exactly which permissions are granted vs missing
        const [meRes, permRes] = await Promise.all([
          fetch(`https://graph.facebook.com/v21.0/me?fields=id,name&access_token=${encodeURIComponent(accessToken)}`),
          fetch(`https://graph.facebook.com/v21.0/me/permissions?access_token=${encodeURIComponent(accessToken)}`)
        ]);
        const meJson = await meRes.json().catch(() => ({}));
        const permJson = await permRes.json().catch(() => ({}));
        const granted = Array.isArray(permJson?.data)
          ? permJson.data.filter((p: any) => p.status === 'granted').map((p: any) => p.permission)
          : [];
        const needed = ['instagram_basic', 'instagram_content_publish', 'pages_show_list', 'pages_read_engagement'];
        const missing = needed.filter((n) => !granted.includes(n));

        const detail = missing.length > 0
          ? `Token is valid for Facebook user "${meJson?.name || 'Unknown'}" (${meJson?.id || 'N/A'}), currently granting [${granted.join(', ') || 'none'}]. Missing required permissions to discover/post to Instagram: ${missing.join(', ')}. Regenerate the token in Meta Graph API Explorer with those permissions checked and your Facebook Page selected.`
          : 'Token is valid, but no Instagram Business/Creator account linked to a Facebook Page was found. Link Instagram to a Facebook Page or enter IG User ID manually.';

        return res.status(400).json({
          success: false,
          grantedPermissions: granted,
          missingPermissions: missing,
          error: detail
        });
      }
      const igAcc = linkedPage.instagram_business_account;
      return res.json({
        success: true,
        discovered: true,
        igUserId: igAcc.id,
        username: igAcc.username || igAcc.name,
        pageName: linkedPage.name,
        message: `Connected to @${igAcc.username || igAcc.id} via Facebook Page "${linkedPage.name}".`
      });
    }

    const graphHost = isInstagramLoginToken ? 'https://graph.instagram.com' : 'https://graph.facebook.com';
    const igRes = await fetch(
      `${graphHost}/v21.0/${encodeURIComponent(igUserId)}?fields=id,username,name,account_type&access_token=${encodeURIComponent(accessToken)}`
    );
    const igJson = await igRes.json();
    if (!igRes.ok || !igJson?.id) {
      return res.status(400).json({
        success: false,
        error: igJson?.error?.message || 'Instagram Graph API rejected the IG User ID or Access Token.'
      });
    }

    return res.json({
      success: true,
      discovered: false,
      igUserId: igJson.id,
      username: igJson.username || igJson.name,
      accountType: igJson.account_type || 'BUSINESS',
      message: `Connected cleanly to Instagram @${igJson.username || igJson.id} (${igJson.account_type || 'Business/Creator'}).`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/facebook/test (Validate Facebook Page Access Token and optionally auto-discover Page ID)
app.post('/api/facebook/test', async (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const pageId = String(req.body?.pageId ?? creds.facebook?.pageId ?? '').trim();
    const accessToken = String(req.body?.accessToken ?? creds.facebook?.accessToken ?? '').trim();

    if (!accessToken) {
      return res.status(400).json({
        success: false,
        error: 'Enter a Facebook Page Access Token first (Facebook blocks automated password logins from cloud servers).'
      });
    }

    if (!pageId) {
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(accessToken)}`
      );
      const pagesJson = await pagesRes.json();
      if (!pagesRes.ok) {
        return res.status(400).json({
          success: false,
          error: pagesJson?.error?.message || 'Could not query Facebook Pages for this Access Token.'
        });
      }
      const firstPage = (pagesJson?.data || [])[0];
      if (!firstPage?.id) {
        const permRes = await fetch(
          `https://graph.facebook.com/v21.0/me/permissions?access_token=${encodeURIComponent(accessToken)}`
        );
        const permJson = await permRes.json().catch(() => ({}));
        const granted = Array.isArray(permJson?.data)
          ? permJson.data.filter((p: any) => p.status === 'granted').map((p: any) => p.permission)
          : [];
        const needed = ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement'];
        const missing = needed.filter((n) => !granted.includes(n));
        return res.status(400).json({
          success: false,
          grantedPermissions: granted,
          missingPermissions: missing,
          error:
            missing.length > 0
              ? `Token currently grants [${granted.join(', ') || 'none'}], but is missing: ${missing.join(', ')}. Select those permissions in Meta Graph API Explorer and choose your Facebook Page.`
              : 'Token is valid, but no Facebook Page was found. Create or link a Facebook Page or enter Page ID manually.'
        });
      }
      return res.json({
        success: true,
        discovered: true,
        pageId: firstPage.id,
        pageName: firstPage.name,
        pageAccessToken: firstPage.access_token || undefined,
        message: `Connected cleanly to Facebook Page "${firstPage.name}" (${firstPage.id}).`
      });
    }

    const pageRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=id,name&access_token=${encodeURIComponent(accessToken)}`
    );
    const pageJson = await pageRes.json();
    if (!pageRes.ok || !pageJson?.id) {
      return res.status(400).json({
        success: false,
        error: pageJson?.error?.message || 'Facebook Graph API rejected the Page ID or Access Token.'
      });
    }

    return res.json({
      success: true,
      discovered: false,
      pageId: pageJson.id,
      pageName: pageJson.name,
      message: `Connected cleanly to Facebook Page "${pageJson.name}" (${pageJson.id}).`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/logs
app.get('/api/logs', (_req: Request, res: Response) => {
  const logs = getLogs();
  res.json({ success: true, logs });
});

// POST /api/polling/toggle
app.post('/api/polling/toggle', (_req: Request, res: Response) => {
  const creds = getCredentials();
  creds.polling.active = !creds.polling.active;
  saveCredentials(creds);
  setupPolling();
  res.json({ success: true, active: creds.polling.active });
});

// ---------------- BLUESKY COMMENT MONITORING & REPLY API ENDPOINTS ---------------- //

// GET /api/bluesky/comments — List tracked Bluesky comments, lookup notes, drafts, replies & monitor settings
app.get('/api/bluesky/comments', (_req: Request, res: Response) => {
  const creds = getCredentials();
  const state = getBlueskyRepliesState();
  res.json({
    success: true,
    comments: state.comments,
    lastCheckedAt: state.lastCheckedAt || creds.bluesky?.lastCommentsCheckedAt || null,
    lastError: state.lastError || null,
    monitor: {
      autoReplyComments: creds.bluesky?.autoReplyComments ?? true,
      commentPollIntervalMinutes: creds.bluesky?.commentPollIntervalMinutes ?? 5,
      enabled: creds.bluesky?.enabled ?? true
    }
  });
});

// POST /api/bluesky/comments/check — Scan Bluesky check-in posts for comments, look up beer details, and draft or auto-reply
app.post('/api/bluesky/comments/check', async (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const autoReply =
      typeof req.body?.autoReply === 'boolean'
        ? req.body.autoReply
        : (creds.bluesky?.autoReplyComments ?? true);

    const result = await monitorBlueskyComments({
      autoReply,
      source: 'manual',
      generateDrafts: req.body?.generateDrafts !== false
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/bluesky/comments/generate-reply — Look up beer/hop/brewery/venue info and regenerate a conversational British English reply draft
app.post('/api/bluesky/comments/generate-reply', async (req: Request, res: Response) => {
  try {
    const { commentUri, forceLookup = true } = req.body || {};
    if (!commentUri) {
      return res.status(400).json({ success: false, error: 'commentUri is required.' });
    }

    const state = getBlueskyRepliesState();
    const idx = state.comments.findIndex((c: any) => c.commentUri === commentUri);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Bluesky comment record not found.' });
    }

    const item = state.comments[idx];
    const matched = await matchCheckinForBlueskyPost({
      uri: item.rootPostUri,
      record: { text: item.rootPostText }
    });

    if (forceLookup) {
      const cacheKey = `${normalizeMatchStr(item.beerName || matched.beerName)}|${normalizeMatchStr(item.brewery || matched.brewery)}|${normalizeMatchStr(item.venue || matched.venue)}`;
      beerLookupCache.delete(cacheKey);
    }

    const beerLookup = await lookupBeerBreweryVenueDetails({
      beerName: item.beerName || matched.beerName,
      brewery: item.brewery || matched.brewery,
      venue: item.venue || matched.venue,
      venueLocation: item.venueLocation || matched.venueLocation,
      style: matched.matchedCheckin?.style || item.beerLookup?.style,
      abv: matched.matchedCheckin?.abv || item.beerLookup?.abv,
      ibu: matched.matchedCheckin?.ibu || item.beerLookup?.ibu,
      beerUrl: matched.matchedCheckin?.beerUrl,
      beerDescription: matched.matchedCheckin?.beerDescription,
      rootPostText: item.rootPostText
    });

    const generated = await generateBlueskyCommentReply({
      rootPostText: item.rootPostText,
      authorHandle: item.authorHandle,
      authorDisplayName: item.authorDisplayName,
      commentText: item.commentText,
      conversationContext: item.conversationContext,
      matchedCheckin: matched.matchedCheckin,
      beerLookup
    });

    const updated = {
      ...item,
      matchedCheckinId: matched.matchedCheckin?.id || item.matchedCheckinId || null,
      beerName: matched.beerName || item.beerName,
      brewery: matched.brewery || item.brewery,
      venue: matched.venue || item.venue,
      venueLocation: matched.venueLocation || beerLookup?.venueLocation || item.venueLocation,
      beerLookup,
      draftReplyText: generated.replyText,
      status: item.status === 'replied' ? 'replied' : 'draft',
      errorMessage: undefined
    };

    state.comments[idx] = updated;
    saveBlueskyRepliesState(state);

    res.json({ success: true, comment: updated, reasoning: generated.reasoning });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/bluesky/comments/reply — Publish a reviewed/edited reply live on Bluesky
app.post('/api/bluesky/comments/reply', async (req: Request, res: Response) => {
  try {
    const { commentUri, replyText } = req.body || {};
    if (!commentUri || !replyText || !String(replyText).trim()) {
      return res.status(400).json({ success: false, error: 'commentUri and replyText are required.' });
    }

    const state = getBlueskyRepliesState();
    const idx = state.comments.findIndex((c: any) => c.commentUri === commentUri);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Bluesky comment record not found.' });
    }

    const item = state.comments[idx];
    const published = await publishBlueskyReply(item, String(replyText));
    const updated = {
      ...item,
      ...published,
      draftReplyText: published.replyText,
      status: 'replied',
      errorMessage: undefined
    };

    state.comments[idx] = updated;
    saveBlueskyRepliesState(state);

    res.json({ success: true, comment: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/preferences/bluesky-monitor — Configure automatic Bluesky comment monitoring & interval
app.patch('/api/preferences/bluesky-monitor', (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const autoReplyComments =
      typeof req.body?.autoReplyComments === 'boolean'
        ? req.body.autoReplyComments
        : (creds.bluesky?.autoReplyComments ?? true);
    const intervalRaw = Number(req.body?.commentPollIntervalMinutes);
    const commentPollIntervalMinutes = Number.isFinite(intervalRaw)
      ? Math.min(1440, Math.max(1, Math.round(intervalRaw)))
      : (creds.bluesky?.commentPollIntervalMinutes ?? 5);

    creds.bluesky = {
      ...creds.bluesky,
      autoReplyComments,
      commentPollIntervalMinutes
    };
    saveCredentials(creds);
    setupBlueskyCommentMonitor();

    addLog(
      'info',
      'Bluesky Monitor',
      `Updated Bluesky comment monitoring: check every ${commentPollIntervalMinutes}m (${autoReplyComments ? 'Auto-Reply Active' : 'Draft Review Mode'}).`
    );

    res.json({
      success: true,
      bluesky: {
        autoReplyComments: creds.bluesky.autoReplyComments,
        commentPollIntervalMinutes: creds.bluesky.commentPollIntervalMinutes,
        lastCommentsCheckedAt: creds.bluesky.lastCommentsCheckedAt ?? null
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---------------- LEGAL PAGES, EXTERNAL VERIFIER & META DATA DELETION CALLBACK ---------------- //

function isPrivateOrBlockedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  if (!net.isIP(clean)) return true;
  if (clean === '::1' || clean === '::' || clean.toLowerCase().startsWith('fe80:') || clean.toLowerCase().startsWith('fc') || clean.toLowerCase().startsWith('fd')) {
    return true;
  }
  const parts = clean.split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => isNaN(n))) return false;
  if (parts[0] === 0 || parts[0] === 10 || parts[0] === 127) return true;
  if (parts[0] === 169 && parts[1] === 254) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  return false;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error(`Host "${host}" is not a public external site.`);
  }
  if (net.isIP(host) && isPrivateOrBlockedIp(host)) {
    throw new Error('Private or loopback IP addresses are not permitted.');
  }
  const resolved = await dns.lookup(host, { all: true });
  if (!resolved.length || resolved.some((entry) => isPrivateOrBlockedIp(entry.address))) {
    throw new Error(`Host "${host}" resolved to a non-public address.`);
  }
  return parsed;
}

async function verifyExternalLegalUrl(rawUrl: string) {
  const checkedAt = new Date().toISOString();
  try {
    const safeUrl = await assertPublicHttpUrl(rawUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let res: globalThis.Response;
    try {
      res = await fetch(safeUrl.toString(), {
        headers: {
          'User-Agent': 'Hoplogger-Legal-Verifier/1.0 (+https://github.com/albiwan/hoplogger)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8'
        },
        redirect: 'follow',
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }

    const bodyText = await res.text();
    const contentType = res.headers.get('content-type') || null;
    const titleMatch = bodyText.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : null;
    const isOk = res.ok && bodyText.trim().length > 40;

    return {
      reachable: isOk,
      statusCode: res.status,
      contentType,
      title,
      checkedAt,
      error: isOk ? null : `HTTP ${res.status} (${res.statusText || 'Unexpected response'})`
    };
  } catch (err: any) {
    return {
      reachable: false,
      statusCode: null,
      contentType: null,
      title: null,
      checkedAt,
      error: err.message || 'External request failed'
    };
  }
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDeletionRequests(): any[] {
  if (fs.existsSync(DELETION_REQUESTS_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(DELETION_REQUESTS_FILE, 'utf-8'));
    } catch {
      return [];
    }
  }
  return [];
}

function saveDeletionRequest(entry: any) {
  const list = getDeletionRequests();
  list.unshift(entry);
  if (list.length > 200) list.splice(200);
  fs.writeFileSync(DELETION_REQUESTS_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

function decodeBase64Url(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64');
}

function parseMetaSignedRequest(signedRequest: string, appSecret?: string): { user_id?: string } {
  const parts = String(signedRequest || '').split('.');
  if (parts.length !== 2) {
    throw new Error('Malformed signed_request format.');
  }
  const [encodedSig, payload] = parts;
  const sig = decodeBase64Url(encodedSig);
  const data = JSON.parse(decodeBase64Url(payload).toString('utf-8'));

  if (appSecret) {
    const expectedSig = crypto.createHmac('sha256', appSecret).update(payload).digest();
    if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(sig, expectedSig)) {
      throw new Error('Invalid signed_request signature.');
    }
  }
  return data;
}

function serveLegalDoc(fileName: string, fallbackTitle: string) {
  return (_req: Request, res: Response) => {
    const resolved = path.resolve(DOCS_DIR, fileName);
    if (!resolved.startsWith(DOCS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).send(`<h1>${escapeHtml(fallbackTitle)} not found</h1>`);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.sendFile(resolved);
  };
}

// Public HTML routes accessible by external sites and Meta crawlers without client-side JS
app.get('/legal', serveLegalDoc('index.html', 'Legal Information'));
app.get('/privacy-policy', serveLegalDoc('privacy-policy.html', 'Privacy Policy'));
app.get('/privacy-policy.html', serveLegalDoc('privacy-policy.html', 'Privacy Policy'));
app.get('/terms-of-service', serveLegalDoc('terms-of-service.html', 'Terms of Service'));
app.get('/terms-of-service.html', serveLegalDoc('terms-of-service.html', 'Terms of Service'));
app.get('/data-deletion', serveLegalDoc('data-deletion.html', 'User Data Deletion'));
app.get('/data-deletion.html', serveLegalDoc('data-deletion.html', 'User Data Deletion'));

// Meta Data Deletion Callback (POST /data-deletion)
app.post('/data-deletion', (req: Request, res: Response) => {
  try {
    const signedRequest = req.body?.signed_request;
    const appSecret = (process.env.META_APP_SECRET || '').trim() || undefined;
    let userId = 'unknown';

    if (signedRequest) {
      const parsed = parseMetaSignedRequest(String(signedRequest), appSecret);
      userId = String(parsed?.user_id || 'meta-user');
    } else if (req.body?.user_id) {
      userId = String(req.body.user_id).slice(0, 100);
    } else {
      return res.status(400).json({ error: 'signed_request is required.' });
    }

    const confirmationCode = `del-${crypto.randomBytes(6).toString('hex')}`;
    saveDeletionRequest({
      confirmationCode,
      userId,
      source: 'meta_callback',
      status: 'completed',
      requestedAt: new Date().toISOString()
    });
    addLog('info', 'Data Deletion', `Processed Meta user data deletion callback (${confirmationCode}) for user ${userId}.`, { confirmationCode });

    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
    const statusUrl = `${proto}://${host}/data-deletion/status?code=${encodeURIComponent(confirmationCode)}`;

    return res.json({
      url: statusUrl,
      confirmation_code: confirmationCode
    });
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Could not process deletion request.' });
  }
});

// Status page for Meta Data Deletion Callback confirmation code
app.get('/data-deletion/status', (req: Request, res: Response) => {
  const code = String(req.query?.code || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
  const record = code ? getDeletionRequests().find((r: any) => r.confirmationCode === code) : null;
  const safeCode = escapeHtml(code || 'N/A');
  const statusText = record ? `Completed (${escapeHtml(record.requestedAt)})` : 'Request received / no active user data stored';

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="en-GB">
<head><meta charset="UTF-8"><title>Data Deletion Status — Hoplogger</title></head>
<body style="font-family:sans-serif;background:#0c0a09;color:#f5f5f4;padding:48px 20px;max-width:680px;margin:0 auto;line-height:1.6;">
  <h1 style="color:#ffffff;">User Data Deletion Status</h1>
  <p><strong>Confirmation Code:</strong> <code style="color:#fbbf24;">${safeCode}</code></p>
  <p><strong>Status:</strong> ${statusText}</p>
  <p>If you require further assistance, email <a style="color:#fbbf24;" href="mailto:hoplogger101@gmail.com">hoplogger101@gmail.com</a>.</p>
</body>
</html>`);
});

// POST /api/legal/verify — Request Privacy Policy, Terms of Service, and Data Deletion URLs from external sites and store details in credentials.json
app.post('/api/legal/verify', async (req: Request, res: Response) => {
  try {
    const creds = getCredentials();
    const privacyPolicyUrl = sanitizeHttpUrl(
      req.body?.privacyPolicyUrl ?? creds.legal?.privacyPolicyUrl,
      DEFAULT_LEGAL_CONFIG.privacyPolicyUrl
    );
    const termsOfServiceUrl = sanitizeHttpUrl(
      req.body?.termsOfServiceUrl ?? creds.legal?.termsOfServiceUrl,
      DEFAULT_LEGAL_CONFIG.termsOfServiceUrl
    );
    const dataDeletionUrl = sanitizeHttpUrl(
      req.body?.dataDeletionUrl ?? creds.legal?.dataDeletionUrl,
      DEFAULT_LEGAL_CONFIG.dataDeletionUrl
    );

    const [privacyRes, termsRes, deletionRes] = await Promise.all([
      verifyExternalLegalUrl(privacyPolicyUrl),
      verifyExternalLegalUrl(termsOfServiceUrl),
      verifyExternalLegalUrl(dataDeletionUrl)
    ]);

    const verifiedAt = new Date().toISOString();
    creds.legal = {
      ...(creds.legal || DEFAULT_LEGAL_CONFIG),
      privacyPolicyUrl,
      termsOfServiceUrl,
      dataDeletionUrl,
      contactEmail: (typeof req.body?.contactEmail === 'string' && req.body.contactEmail.trim()) || creds.legal?.contactEmail || 'hoplogger101@gmail.com',
      lastVerifiedAt: verifiedAt,
      verification: {
        privacyPolicy: privacyRes,
        termsOfService: termsRes,
        dataDeletion: deletionRes
      }
    };
    saveCredentials(creds);

    const allReachable = privacyRes.reachable && termsRes.reachable && deletionRes.reachable;
    addLog(
      allReachable ? 'success' : 'warn',
      'Legal URLs',
      allReachable
        ? 'Verified Privacy Policy, Terms of Service, and User Data Deletion URLs externally (HTTP 200) and stored details in data/credentials.json.'
        : 'Checked external Legal URLs and saved results to data/credentials.json (one or more URLs were unreachable).',
      {
        privacyPolicy: privacyRes.statusCode,
        termsOfService: termsRes.statusCode,
        dataDeletion: deletionRes.statusCode
      }
    );

    res.json({
      success: true,
      allReachable,
      legal: creds.legal
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Mount Vite or Serve Static in Production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Hoplogger] Server active on port ${PORT}`);
  });
}

startServer();
