export interface UntappdCredentials {
  username: string;
  password?: string;
  profileUrl: string;
  displayName?: string;
  autoScrape?: boolean;
}

export interface BlueskyCredentials {
  identifier: string;
  password?: string;
  service?: string;
  enabled?: boolean;
}

export interface InstagramCredentials {
  username: string;
  password?: string;
  enabled?: boolean;
}

export interface PollingConfig {
  intervalMinutes: number;
  active: boolean;
  lastPolledAt: string | null;
}

export interface AppCredentials {
  untappd: UntappdCredentials;
  bluesky: BlueskyCredentials;
  instagram: InstagramCredentials;
  polling: PollingConfig;
}

export interface BlueskyPostData {
  text: string;
  status: 'published' | 'queued' | 'draft' | 'failed';
  postedAt?: string;
  uri?: string;
  mode?: string;
}

export interface InstagramPostData {
  caption: string;
  status: 'published' | 'queued' | 'draft' | 'failed';
  postedAt?: string;
  mediaUrl?: string;
  permalink?: string;
  mode?: string;
}

export interface Checkin {
  id: string;
  beerName: string;
  brewery: string;
  style: string;
  abv: string;
  rating: number;
  venue: string;
  comment: string;
  photoUrl: string;
  checkinDate: string;
  userHandle: string;
  userDisplayName: string;
  badges?: string[];
  hookTitle?: string;
  tastingSummary?: string;
  blueskyPost?: BlueskyPostData;
  instagramPost?: InstagramPostData;
  source?: string;
  status?: string;
}

export interface AgentLog {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn' | 'error';
  step: string;
  message: string;
  details?: Record<string, any>;
}
