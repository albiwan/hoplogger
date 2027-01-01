export interface UntappdCredentials {
  username: string;
  password?: string;
  sessionCookie?: string;
  hasSessionCookie?: boolean;
  clearSessionCookie?: boolean;
  profileUrl: string;
  displayName?: string;
  autoScrape?: boolean;
}

export interface BlueskyCredentials {
  identifier: string;
  password?: string;
  service?: string;
  enabled?: boolean;
  autoReplyComments?: boolean;
  commentPollIntervalMinutes?: number;
  lastCommentsCheckedAt?: string | null;
}

export interface InstagramCredentials {
  username: string;
  password?: string;
  metaAppId?: string;
  igUserId?: string;
  accessToken?: string;
  enabled?: boolean;
}

export interface FacebookCredentials {
  username: string;
  password?: string;
  metaAppId?: string;
  pageId?: string;
  accessToken?: string;
  enabled?: boolean;
}

export type PostTone =
  | 'vibrant'
  | 'funny'
  | 'informative'
  | 'casual'
  | 'connoisseur'
  | 'short';

export const POST_TONES: { id: PostTone; label: string; description: string }[] = [
  { id: 'vibrant', label: 'Vibrant', description: 'Upbeat, energetic, rich sensory descriptions' },
  { id: 'funny', label: 'Funny', description: 'Cheeky pub humour, clever wit, playful punchlines' },
  { id: 'informative', label: 'Informative', description: 'Clear tasting notes, style context, ABV & venue details' },
  { id: 'casual', label: 'Casual', description: 'Relaxed, conversational friend-at-the-pub voice' },
  { id: 'connoisseur', label: 'Connoisseur', description: 'Refined aroma, palate, mouthfeel, and finish review' },
  { id: 'short', label: 'Short & Punchy', description: 'Crisp, fast, minimal highlight' },
];

export interface PersonalityProfile {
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

export interface ContentPreferences {
  defaultTone: PostTone;
  defaultPersonality?: string;
  customToneNotes?: string;
}

export interface PollingConfig {
  intervalMinutes: number;
  active: boolean;
  lastPolledAt: string | null;
  checkFromDate?: string | null;
}

export interface LegalUrlVerification {
  reachable: boolean;
  statusCode: number | null;
  contentType?: string | null;
  title?: string | null;
  checkedAt: string;
  error?: string | null;
}

export interface LegalConfig {
  privacyPolicyUrl: string;
  termsOfServiceUrl: string;
  dataDeletionUrl: string;
  dataDeletionCallbackUrl?: string;
  contactEmail?: string;
  hostedSource?: string;
  lastVerifiedAt?: string | null;
  verification?: {
    privacyPolicy?: LegalUrlVerification;
    termsOfService?: LegalUrlVerification;
    dataDeletion?: LegalUrlVerification;
  };
}

export interface AppCredentials {
  untappd: UntappdCredentials;
  bluesky: BlueskyCredentials;
  instagram: InstagramCredentials;
  facebook?: FacebookCredentials;
  legal?: LegalConfig;
  content?: ContentPreferences;
  polling: PollingConfig;
}

export interface BreweryBlueskyMention {
  handle: string;
  did: string;
  displayName: string;
  description?: string;
  avatar?: string | null;
  profileUrl: string;
  confidence: 'high' | 'medium';
  score: number;
  matchedOn: string;
}

export interface BlueskyPostData {
  text: string;
  status: 'published' | 'queued' | 'draft' | 'failed';
  postedAt?: string;
  uri?: string;
  cid?: string;
  postUrl?: string;
  mediaUrl?: string | null;
  hasImage?: boolean;
  verified?: boolean;
  mode?: string;
  message?: string;
  breweryMention?: BreweryBlueskyMention | null;
}

export interface InstagramPostData {
  caption: string;
  status: 'published' | 'queued' | 'draft' | 'failed' | 'skipped';
  postedAt?: string | null;
  mediaUrl?: string | null;
  mediaId?: string;
  permalink?: string;
  verified?: boolean;
  mode?: string;
  reason?: string;
  message?: string;
}

export interface FacebookPostData {
  text: string;
  status: 'published' | 'queued' | 'draft' | 'failed' | 'skipped';
  postedAt?: string | null;
  postId?: string;
  permalink?: string;
  mediaUrl?: string | null;
  hasImage?: boolean;
  verified?: boolean;
  mode?: string;
  reason?: string;
  message?: string;
}

export interface Checkin {
  id: string;
  beerName: string;
  brewery: string;
  beerUrl?: string | null;
  beerDescription?: string | null;
  ibu?: string | null;
  style: string;
  abv: string;
  rating: number;
  venue: string;
  venueLocation?: string | null;
  venueUrl?: string | null;
  comment: string;
  photoUrl: string | null;
  checkinDate: string;
  userHandle: string;
  userDisplayName: string;
  badges?: string[];
  tone?: PostTone;
  personality?: string;
  personalityLabel?: string;
  customToneNotes?: string;
  hookTitle?: string;
  tastingSummary?: string;
  blueskyPost?: BlueskyPostData;
  instagramPost?: InstagramPostData;
  facebookPost?: FacebookPostData;
  source?: string;
  status?: string;
  alreadyPosted?: boolean;
  postedPlatforms?: ('bluesky' | 'instagram' | 'facebook')[];
}

export interface PostedPlatformDetail {
  status: 'published';
  postedAt: string;
  url?: string | null;
  postId?: string | null;
  hasImage?: boolean;
  verified?: boolean;
}

export interface PostedCheckinRecord {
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
  platforms: ('bluesky' | 'instagram' | 'facebook')[];
  hasPhoto: boolean;
  platformDetails?: Partial<Record<'bluesky' | 'instagram' | 'facebook', PostedPlatformDetail>>;
}

export interface PostedTrackerData {
  postedIds: string[];
  history: PostedCheckinRecord[];
  duplicatesBlocked: number;
  lastBlocked?: {
    checkinId: string;
    beerName: string;
    platform: string;
    blockedAt: string;
    reason: string;
  } | null;
  summary: {
    totalPosted: number;
    blueskyCount: number;
    instagramCount: number;
    facebookCount: number;
    duplicatesBlocked: number;
  };
}

export interface BeerLookupDetails {
  beerName: string;
  brewery: string;
  venue?: string | null;
  venueLocation?: string | null;
  style?: string | null;
  abv?: string | null;
  ibu?: string | null;
  hopProfile?: string | null;
  beerNotes?: string | null;
  breweryNotes?: string | null;
  venueNotes?: string | null;
  sources?: { title: string; uri: string }[];
  fetchedAt?: string;
}

export interface DrinkServingInspection {
  vesselType:
    | 'pint'
    | 'half_pint'
    | 'third_or_taster'
    | 'schooner_or_small_glass'
    | 'can'
    | 'can_and_glass'
    | 'bottle'
    | 'bottle_and_glass'
    | 'tulip_or_chalice'
    | 'stemware_or_snifter'
    | 'flight'
    | 'growler_or_crowler'
    | 'other_glass'
    | 'unclear';
  servingLabel: string;
  estimatedSize?: string | null;
  isPint: boolean;
  confidence: 'high' | 'medium' | 'low';
  suggestedTerms: string[];
  avoidTerms: string[];
  visualNotes: string;
  source: 'photo_vision' | 'text_only';
  inspectedAt: string;
}

export interface BlueskyCommentItem {
  commentUri: string;
  commentCid: string;
  commentUrl?: string;
  rootPostUri: string;
  rootPostCid: string;
  rootPostUrl?: string;
  rootPostText: string;
  rootPostPhotoUrl?: string | null;
  rootPostAltText?: string | null;
  servingInspection?: DrinkServingInspection | null;
  parentUri: string;
  parentCid: string;
  authorDid: string;
  authorHandle: string;
  authorDisplayName?: string;
  commentText: string;
  commentedAt: string;
  conversationContext?: { author: string; text: string }[];
  matchedCheckinId?: string | null;
  beerName?: string | null;
  brewery?: string | null;
  venue?: string | null;
  venueLocation?: string | null;
  beerLookup?: BeerLookupDetails | null;
  status: 'unanswered' | 'draft' | 'replied' | 'failed';
  draftReplyText?: string;
  tasteReferences?: string[];
  replyUri?: string;
  replyCid?: string;
  replyUrl?: string;
  replyText?: string;
  repliedAt?: string;
  verified?: boolean;
  errorMessage?: string;
}

export interface UntappdFavouriteBeer {
  id: string;
  beerName: string;
  brewery: string;
  style?: string | null;
  abv?: string | null;
  rating: number;
  comment?: string | null;
  venue?: string | null;
  checkinDate?: string | null;
}

export interface UntappdFavouriteBrewery {
  brewery: string;
  count: number;
  avgRating: number;
  maxRating: number;
  topBeer: string;
  topBeerRating: number;
  styles: string[];
}

export interface UntappdFavouriteStyle {
  style: string;
  count: number;
  avgRating: number;
}

export interface UntappdTasteProfile {
  totalCheckins: number;
  ratedCheckins: number;
  highestRatedBeers: UntappdFavouriteBeer[];
  favouriteBreweries: UntappdFavouriteBrewery[];
  preferredStyles: UntappdFavouriteStyle[];
  updatedAt: string;
  sourceSummary: string;
}

export interface AgentLog {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn' | 'error';
  step: string;
  message: string;
  details?: Record<string, any>;
}

export interface DiscoveryHashtag {
  tag: string;
  source: 'starter' | 'learned' | 'likes' | 'manual';
  addedAt: string;
  enabled: boolean;
  seenCount: number;
  hitCount: number;
  approvedCount: number;
  lastSeenAt: string | null;
  lastScannedAt: string | null;
  notes?: string;
}

export interface SuggestedHashtag {
  tag: string;
  seenCount: number;
  exampleBeer?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  status: 'suggested' | 'promoted' | 'dismissed';
  recommendedByAI?: boolean;
  fromLikes?: boolean;
}

export interface LikedAuthorRecord {
  did: string;
  handle: string;
  displayName?: string;
  avatar?: string | null;
  likedCount: number;
  lastLikedAt: string;
  lastScannedAt?: string | null;
  sampleText?: string;
}

export interface LikedTopicRecord {
  term: string;
  kind: 'brewery' | 'style' | 'phrase';
  count: number;
  lastSeenAt: string;
  lastScannedAt?: string | null;
}

export interface LikedTagRecord {
  tag: string;
  count: number;
  lastSeenAt: string;
  promoted?: boolean;
}

export interface LikesProfile {
  lastSyncedAt: string | null;
  totalLikesScanned: number;
  likedAuthors: LikedAuthorRecord[];
  learnedTags: LikedTagRecord[];
  learnedTopics: LikedTopicRecord[];
  recentLikedUris: string[];
  sampleSummary: string | null;
}

export interface DiscoveredBlueskyPost {
  uri: string;
  cid: string;
  rootPostUri: string;
  rootPostCid: string;
  postUrl?: string;
  authorDid: string;
  authorHandle: string;
  authorDisplayName?: string;
  authorAvatar?: string | null;
  text: string;
  altText?: string | null;
  photoUrl?: string | null;
  hasPhoto: boolean;
  postedAt: string;
  discoveredAt: string;
  matchedTags: string[];
  postTags: string[];
  discoverySources?: Array<'hashtag' | 'likes_topic' | 'liked_author'>;
  matchedTopics?: string[];
  likeCount?: number;
  replyCount?: number;
  externalUrl?: string | null;
  isLikelyCheckin: boolean;
  checkinReason?: string;
  beerName?: string | null;
  brewery?: string | null;
  style?: string | null;
  venue?: string | null;
  research?: BeerLookupDetails | null;
  servingInspection?: DrinkServingInspection | null;
  status: 'new' | 'draft' | 'replied' | 'dismissed' | 'failed';
  draftReplyText?: string;
  tasteReferences?: string[];
  personality?: string;
  personalityLabel?: string;
  replyUri?: string;
  replyCid?: string;
  replyUrl?: string;
  replyText?: string;
  repliedAt?: string;
  verified?: boolean;
  repliedViaSync?: boolean;
  errorMessage?: string;
}

export interface BlueskyDiscoverSettings {
  enabled: boolean;
  intervalMinutes: number;
  lookbackHours: number;
  maxDraftsPerScan: number;
  autoResearchTopMatches: boolean;
  defaultPersonality?: string;
  lastScannedAt: string | null;
  nextScanAt: string | null;
  lastError: string | null;
}

export interface BlueskyDiscoverState {
  settings: BlueskyDiscoverSettings;
  hashtags: DiscoveryHashtag[];
  suggestedHashtags: SuggestedHashtag[];
  posts: DiscoveredBlueskyPost[];
  repliedHistoryCount?: number;
  likesProfile?: LikesProfile;
}

