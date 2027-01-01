import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  RefreshCw,
  Send,
  ExternalLink,
  CheckCircle2,
  X,
  Plus,
  Trash2,
  RotateCcw,
  Beer,
  MapPin,
  Clock,
  AlertCircle,
  Hash,
  BookOpen,
  Star,
  Heart,
} from 'lucide-react';
import {
  BlueskyDiscoverState,
  DiscoveredBlueskyPost,
  PersonalityProfile,
} from '../types';

interface BlueskyDiscoverPanelProps {
  discoverState: BlueskyDiscoverState | null;
  personalities: PersonalityProfile[];
  isScanning: boolean;
  busyPostUri: string | null;
  onScanNow: () => Promise<void>;
  onUpdateSettings: (patch: {
    enabled?: boolean;
    intervalMinutes?: number;
    lookbackHours?: number;
    autoResearchTopMatches?: boolean;
    defaultPersonality?: string;
  }) => Promise<void>;
  onResearchAndDraft: (uri: string, personality: string, forceResearch: boolean) => Promise<void>;
  onApproveReply: (uri: string, replyText: string) => Promise<void>;
  onUpdatePostStatus: (uri: string, status: 'dismissed' | 'draft' | 'new') => Promise<void>;
  onAddHashtag: (tag: string, notes?: string) => Promise<void>;
  onToggleHashtag: (tag: string, enabled: boolean) => Promise<void>;
  onDeleteHashtag: (tag: string) => Promise<void>;
  onDismissSuggestion: (tag: string) => Promise<void>;
}

const isSafeHttpUrl = (url?: string | null): url is string =>
  typeof url === 'string' && /^https?:\/\//i.test(url.trim());

const formatRelativeTime = (iso?: string | null): string => {
  if (!iso) return 'Not yet';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Unknown';
  const diffMin = Math.round((ms - Date.now()) / 60000);
  if (Math.abs(diffMin) < 1) return 'Just now';
  if (diffMin > 0) {
    if (diffMin < 60) return `In ${diffMin}m`;
    const h = Math.round(diffMin / 60);
    return `In ${h}h`;
  }
  const ago = Math.abs(diffMin);
  if (ago < 60) return `${ago}m ago`;
  const h = Math.round(ago / 60);
  if (h < 48) return `${h}h ago`;
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

type DiscoverSubTab = 'review' | 'replied' | 'dismissed' | 'hashtags' | 'likes';

export const BlueskyDiscoverPanel: React.FC<BlueskyDiscoverPanelProps> = ({
  discoverState,
  personalities,
  isScanning,
  busyPostUri,
  onScanNow,
  onUpdateSettings,
  onResearchAndDraft,
  onApproveReply,
  onUpdatePostStatus,
  onAddHashtag,
  onToggleHashtag,
  onDeleteHashtag,
  onDismissSuggestion,
}) => {
  const [subTab, setSubTab] = useState<DiscoverSubTab>('review');
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [personaByUri, setPersonaByUri] = useState<Record<string, string>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [newTagInput, setNewTagInput] = useState('');
  const [isAddingTag, setIsAddingTag] = useState(false);

  const settings = discoverState?.settings;
  const hashtags = discoverState?.hashtags || [];
  const suggestedHashtags = (discoverState?.suggestedHashtags || []).filter(
    (s) => s.status === 'suggested'
  );
  const allPosts = discoverState?.posts || [];

  const reviewPosts = allPosts.filter(
    (p) => p.status === 'new' || p.status === 'draft' || p.status === 'failed'
  );
  const repliedPosts = allPosts.filter((p) => p.status === 'replied');
  const dismissedPosts = allPosts.filter((p) => p.status === 'dismissed');
  const activeTagCount = hashtags.filter((h) => h.enabled).length;
  const learnedTagCount = hashtags.filter((h) => h.source === 'learned' || h.source === 'likes').length;
  const likesProfile = discoverState?.likesProfile;
  const likedAuthors = likesProfile?.likedAuthors || [];
  const learnedTopics = likesProfile?.learnedTopics || [];
  const likedTags = likesProfile?.learnedTags || [];

  // Track previous server drafts so newly researched drafts are immediately reflected in the review box
  const prevDraftsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    setDraftEdits((prev) => {
      const next = { ...prev };
      for (const p of allPosts) {
        const serverDraft = p.draftReplyText || p.replyText || '';
        const prevServer = prevDraftsRef.current[p.uri];

        // If the server draft changed or arrived, sync it into the draft edits
        if (serverDraft && serverDraft !== prevServer) {
          next[p.uri] = serverDraft;
          prevDraftsRef.current[p.uri] = serverDraft;
        } else if (next[p.uri] === undefined && serverDraft) {
          next[p.uri] = serverDraft;
          prevDraftsRef.current[p.uri] = serverDraft;
        } else if (p.status === 'replied' && p.replyText) {
          next[p.uri] = p.replyText;
        }
      }
      return next;
    });
    setPersonaByUri((prev) => {
      const next = { ...prev };
      for (const p of allPosts) {
        if (next[p.uri] === undefined) {
          next[p.uri] = p.personality || settings?.defaultPersonality || 'none';
        }
      }
      return next;
    });
  }, [allPosts, settings?.defaultPersonality]);

  const handleSubmitNewTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagInput.trim().replace(/^#+/, '').toLowerCase();
    if (!cleaned || cleaned.length < 2) return;
    setIsAddingTag(true);
    try {
      await onAddHashtag(cleaned);
      setNewTagInput('');
    } finally {
      setIsAddingTag(false);
    }
  };

  const renderPostCard = (post: DiscoveredBlueskyPost) => {
    const isBusy = busyPostUri === post.uri;
    const serverDraft = post.draftReplyText || post.replyText || '';
    const userEdit = draftEdits[post.uri];
    // Fall back to server draft if user edit is empty or not yet modified
    const replyDraft = userEdit !== undefined && userEdit !== '' ? userEdit : serverDraft;
    const charCount = replyDraft.length;
    const selectedPersona = personaByUri[post.uri] ?? post.personality ?? settings?.defaultPersonality ?? 'none';
    const hasValidPhoto = isSafeHttpUrl(post.photoUrl) && !failedImages[post.uri];
    const hasValidAvatar = isSafeHttpUrl(post.authorAvatar) && !failedImages[`avatar:${post.uri}`];
    const research = post.research;
    const hasManualOverride = userEdit !== undefined && userEdit !== serverDraft && Boolean(serverDraft);

    return (
      <article
        key={post.uri}
        className="bg-stone-900 border border-stone-800 rounded-xl overflow-hidden"
      >
        {/* Top Row: Author & Unboxed Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stone-800">
          <div className="flex items-center gap-3 min-w-0">
            {hasValidAvatar ? (
              <img
                src={post.authorAvatar!}
                alt={post.authorDisplayName || post.authorHandle}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [`avatar:${post.uri}`]: true }))
                }
                className="w-8 h-8 rounded-full object-cover bg-stone-800 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-stone-800 text-stone-300 flex items-center justify-center text-xs font-semibold shrink-0">
                {(post.authorDisplayName || post.authorHandle || '?').slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                <span className="font-semibold text-white truncate">
                  {post.authorDisplayName || post.authorHandle}
                </span>
                <span className="text-xs font-mono text-blue-400 truncate">
                  @{post.authorHandle}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-400">
                <span className="font-mono tabular-nums">{formatRelativeTime(post.postedAt)}</span>
                {post.matchedTags.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300/90 font-mono">
                      {post.matchedTags.map((t) => `#${t}`).join(' ')}
                    </span>
                  </>
                )}
                {post.discoverySources?.includes('liked_author') && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-pink-300/90">Liked account</span>
                  </>
                )}
                {post.matchedTopics && post.matchedTopics.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-300/90">
                      Topic: {post.matchedTopics.join(', ')}
                    </span>
                  </>
                )}
                {post.status === 'failed' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-400 font-medium">Post failed</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs shrink-0">
            {isSafeHttpUrl(post.postUrl) && (
              <a
                href={post.postUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-stone-300 hover:text-blue-400 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>View Post</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {post.status !== 'replied' && post.status !== 'dismissed' && (
              <button
                type="button"
                onClick={() => onUpdatePostStatus(post.uri, 'dismissed')}
                disabled={isBusy}
                className="text-stone-400 hover:text-rose-400 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                <span>Dismiss</span>
              </button>
            )}
          </div>
        </div>

        {/* Balanced Two-Column Body: Original Post | Research & Reply Review Box */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-stone-800 items-stretch">
          {/* Left Column: Discovered Post */}
          <div className="lg:col-span-5 p-5 space-y-4 flex flex-col">
            <p className="text-sm text-stone-100 leading-relaxed whitespace-pre-wrap">
              {post.text}
            </p>

            {hasValidPhoto && (
              <div className="rounded-lg overflow-hidden bg-stone-950">
                <img
                  src={post.photoUrl!}
                  alt={post.altText || `Photo shared by @${post.authorHandle}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [post.uri]: true }))
                  }
                  className="w-full max-h-64 object-cover"
                />
              </div>
            )}

            {!hasValidPhoto && post.hasPhoto && (
              <div className="rounded-lg bg-stone-950 border border-stone-800 p-4 flex items-center gap-2.5 text-xs text-stone-400">
                <Beer className="w-4 h-4 text-amber-500/70 shrink-0" />
                <span>Photo attached on Bluesky (preview unavailable).</span>
              </div>
            )}

            <div className="mt-auto pt-3 border-t border-stone-800/80 space-y-1.5 text-xs text-stone-400">
              {(post.beerName || post.brewery || post.style) && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-stone-200">
                  <Beer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-semibold">
                    {post.beerName || post.style || 'Beer check-in'}
                  </span>
                  {post.brewery && <span className="text-stone-400">by {post.brewery}</span>}
                </div>
              )}
              {post.venue && (
                <div className="flex items-center gap-1.5 text-stone-300">
                  <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <span>{post.venue}</span>
                </div>
              )}
              {post.checkinReason && (
                <p className="text-xs text-stone-400 leading-relaxed">
                  {post.checkinReason}
                </p>
              )}
              {isSafeHttpUrl(post.externalUrl) && (
                <a
                  href={post.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 pt-0.5"
                >
                  <span className="truncate max-w-[260px]">{post.externalUrl.replace(/^https?:\/\//, '')}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              )}
            </div>
          </div>

          {/* Right Column: Research Notes & Editable Review Box */}
          <div className="lg:col-span-7 p-5 space-y-4 flex flex-col bg-stone-950/40">
            {/* Beer Research Summary */}
            <div className="space-y-2 pb-4 border-b border-stone-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Beer Research Notes</span>
                </h4>
                {research && (
                  <span className="text-xs font-mono text-stone-400">
                    {[research.style, research.abv, research.ibu ? `${research.ibu} IBU` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
              </div>

              {research ? (
                <div className="space-y-1.5 text-xs text-stone-300 leading-relaxed">
                  {research.hopProfile && (
                    <p>
                      <span className="font-semibold text-stone-100">Hops &amp; Flavour: </span>
                      {research.hopProfile}
                    </p>
                  )}
                  {research.beerNotes && (
                    <p>
                      <span className="font-semibold text-stone-100">About the Beer: </span>
                      {research.beerNotes}
                    </p>
                  )}
                  {research.breweryNotes && (
                    <p>
                      <span className="font-semibold text-stone-100">Brewery: </span>
                      {research.breweryNotes}
                    </p>
                  )}
                  {research.venueNotes && (
                    <p>
                      <span className="font-semibold text-stone-100">Venue: </span>
                      {research.venueNotes}
                    </p>
                  )}
                  {research.sources && research.sources.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-stone-400">
                      <span>Sources:</span>
                      {research.sources
                        .filter((s) => isSafeHttpUrl(s.uri))
                        .map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 truncate max-w-[200px]"
                          >
                            <span className="truncate">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-stone-400 leading-relaxed">
                  No web research saved yet for this post. Click <strong className="text-stone-200">Research &amp; Draft</strong> to look up the beer, brewery, and hop profile before drafting a reply.
                </p>
              )}
            </div>

            {/* Reply Review Box */}
            <div className="space-y-2.5 flex-1 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label
                  htmlFor={`discover-reply-${post.uri}`}
                  className="font-semibold text-stone-200"
                >
                  Review Reply Before Posting
                </label>
                <div className="flex items-center gap-3">
                  <select
                    aria-label="Write reply as personality"
                    value={selectedPersona}
                    onChange={(e) =>
                      setPersonaByUri((prev) => ({
                        ...prev,
                        [post.uri]: e.target.value,
                      }))
                    }
                    className="bg-stone-900 border border-stone-700 text-stone-200 text-xs rounded-md px-2 py-1 focus:outline-none focus:border-amber-400 cursor-pointer"
                  >
                    <option value="none">Voice: Standard British</option>
                    {personalities.map((pers) => (
                      <option key={pers.id} value={pers.id}>
                        Voice: {pers.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    {hasManualOverride && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftEdits((prev) => {
                            const next = { ...prev };
                            delete next[post.uri];
                            return next;
                          });
                        }}
                        className="text-amber-400 hover:text-amber-300 text-xs flex items-center gap-1 cursor-pointer transition-colors"
                        title="Revert back to AI-generated reply draft"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset to AI draft</span>
                      </button>
                    )}
                    <span
                      className={`font-mono tabular-nums ${
                        charCount > 300 ? 'text-rose-400 font-semibold' : 'text-stone-400'
                      }`}
                    >
                      {charCount}/300
                    </span>
                  </div>
                </div>
              </div>

              <textarea
                id={`discover-reply-${post.uri}`}
                rows={4}
                value={replyDraft}
                onChange={(e) =>
                  setDraftEdits((prev) => ({
                    ...prev,
                    [post.uri]: e.target.value,
                  }))
                }
                placeholder="Click 'Research & Draft' to generate an informed British English reply, or write your own here..."
                className="w-full flex-1 bg-stone-900 border border-stone-700 rounded-lg p-3 text-sm text-stone-100 placeholder-stone-500 leading-relaxed focus:outline-none focus:border-blue-400 resize-y"
              />

              {post.servingInspection && post.servingInspection.vesselType !== 'unclear' && (
                <p className="text-xs text-stone-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <Beer className="w-3.5 h-3.5 shrink-0 text-blue-400" />
                  <span>
                    Serving spotted: <span className="text-stone-200">{post.servingInspection.servingLabel}</span>
                    {post.servingInspection.source === 'photo_vision' ? ' (from photo)' : ''}
                  </span>
                </p>
              )}

              {post.tasteReferences && post.tasteReferences.length > 0 && (
                <p className="text-xs text-amber-300/90 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <Star className="w-3.5 h-3.5 shrink-0 fill-amber-400 text-amber-400" />
                  <span>From your Untappd favourites: {post.tasteReferences.join(' · ')}</span>
                </p>
              )}

              {post.errorMessage && (
                <p className="text-xs text-rose-400 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{post.errorMessage}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    // Clear any manual edits so the incoming fresh draft is unconditionally rendered
                    setDraftEdits((prev) => {
                      const next = { ...prev };
                      delete next[post.uri];
                      return next;
                    });
                    onResearchAndDraft(post.uri, selectedPersona, true);
                  }}
                  disabled={isBusy}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                  <span>{isBusy ? 'Researching...' : research ? 'Research & Redraft' : 'Research & Draft'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onApproveReply(post.uri, replyDraft)}
                  disabled={isBusy || !replyDraft.trim() || charCount > 300}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-500 hover:bg-blue-400 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Approve &amp; Post Reply</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="space-y-6 text-stone-100">
      {/* Top Overview & Schedule Bar */}
      <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-800">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <Compass className="w-5 h-5 text-blue-400 shrink-0" />
              <span>Bluesky Beer Discovery &amp; Review Box</span>
            </h2>
            <p className="text-xs text-stone-400 max-w-2xl leading-relaxed">
              Scans other Bluesky accounts over the past {settings?.lookbackHours ?? 48} hours for genuine beer check-ins, learns new beer hashtags over time, researches each beer via web search, and holds every reply here for your approval before posting.
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-400 pt-1">
              <span className="font-mono tabular-nums text-stone-200">{reviewPosts.length} awaiting review</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{repliedPosts.length} replied</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{activeTagCount} active hashtags</span>
              {learnedTagCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-amber-300">{learnedTagCount} learned</span>
                </>
              )}
              {(likesProfile?.totalLikesScanned || 0) > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-pink-300">
                    {likesProfile?.totalLikesScanned} likes analysed
                  </span>
                </>
              )}
              {likedAuthors.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-sky-300">
                    {likedAuthors.length} liked accounts
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs shrink-0">
            <div className="flex items-center gap-2 bg-stone-950 px-3 py-2 rounded-lg border border-stone-800 whitespace-nowrap shrink-0">
              <Clock className="w-3.5 h-3.5 text-blue-400" />
              <label htmlFor="discoverInterval" className="text-stone-400">
                Schedule:
              </label>
              <select
                id="discoverInterval"
                value={settings?.intervalMinutes ?? 60}
                onChange={(e) =>
                  onUpdateSettings({ intervalMinutes: parseInt(e.target.value, 10) || 60 })
                }
                className="bg-transparent text-blue-400 font-semibold font-mono focus:outline-none cursor-pointer"
              >
                <option value={30} className="bg-stone-900 text-stone-100">30m</option>
                <option value={60} className="bg-stone-900 text-stone-100">Hourly</option>
                <option value={120} className="bg-stone-900 text-stone-100">2h</option>
                <option value={240} className="bg-stone-900 text-stone-100">4h</option>
                <option value={360} className="bg-stone-900 text-stone-100">6h</option>
              </select>
              <select
                aria-label="Lookback window"
                value={settings?.lookbackHours ?? 48}
                onChange={(e) =>
                  onUpdateSettings({ lookbackHours: parseInt(e.target.value, 10) || 48 })
                }
                className="bg-transparent text-stone-200 font-mono focus:outline-none cursor-pointer border-l border-stone-700 pl-2"
              >
                <option value={24} className="bg-stone-900 text-stone-100">24h window</option>
                <option value={48} className="bg-stone-900 text-stone-100">48h window</option>
                <option value={72} className="bg-stone-900 text-stone-100">72h window</option>
                <option value={168} className="bg-stone-900 text-stone-100">7d window</option>
              </select>
              <button
                type="button"
                onClick={() => onUpdateSettings({ enabled: !(settings?.enabled ?? true) })}
                className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                  settings?.enabled ?? true
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 hover:bg-emerald-900/80'
                    : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {settings?.enabled ?? true ? 'Active' : 'Paused'}
              </button>
            </div>

            <button
              type="button"
              onClick={onScanNow}
              disabled={isScanning}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Scanning Bluesky...' : 'Scan Now'}</span>
            </button>
          </div>
        </div>

        {/* Last Scan / Next Scan & Sub-Tab Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-stone-950 rounded-lg border border-stone-800 overflow-x-auto">
            {(
              [
                { id: 'review', label: `Review Queue (${reviewPosts.length})` },
                { id: 'replied', label: `Replied (${repliedPosts.length})` },
                { id: 'dismissed', label: `Dismissed (${dismissedPosts.length})` },
                { id: 'hashtags', label: `Hashtag Knowledge (${activeTagCount})` },
                { id: 'likes', label: `Likes Insights (${likesProfile?.totalLikesScanned || 0})` },
              ] as { id: DiscoverSubTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-stone-800 text-white shadow-sm'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-400 font-mono tabular-nums">
            <span>
              Last scan:{' '}
              <strong className="text-stone-200 font-normal">
                {settings?.lastScannedAt
                  ? new Date(settings.lastScannedAt).toLocaleString('en-GB')
                  : 'Not run yet'}
              </strong>
            </span>
            {settings?.enabled && settings?.nextScanAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Next:{' '}
                  <strong className="text-stone-200 font-normal">
                    {formatRelativeTime(settings.nextScanAt)}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        {settings?.lastError && (
          <div className="flex items-center gap-2 text-xs text-rose-400 pt-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{settings.lastError}</span>
          </div>
        )}
      </div>

      {/* Sub-Tab 1: Review Queue */}
      {subTab === 'review' && (
        <div className="space-y-4">
          {isScanning && reviewPosts.length === 0 ? (
            <div className="bg-stone-900 border border-stone-800 rounded-xl p-10 text-center space-y-2">
              <RefreshCw className="w-7 h-7 text-amber-400 mx-auto animate-spin" />
              <p className="text-sm font-semibold text-white">
                Scanning Bluesky for beer check-ins from the past {settings?.lookbackHours ?? 48} hours...
              </p>
              <p className="text-xs text-stone-400 max-w-md mx-auto">
                Filtering genuine beer check-ins, learning new hashtags, and researching the top matches for your review box.
              </p>
            </div>
          ) : reviewPosts.length === 0 ? (
            <div className="bg-stone-900 border border-stone-800 rounded-xl p-10 text-center space-y-3">
              <Compass className="w-8 h-8 text-stone-500 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  No beer check-ins waiting in your review box
                </p>
                <p className="text-xs text-stone-400 max-w-md mx-auto">
                  Hoplogger checks Bluesky every hour automatically. Click <strong className="text-stone-200">Scan Now</strong> to search the last {settings?.lookbackHours ?? 48} hours straight away.
                </p>
              </div>
              <button
                type="button"
                onClick={onScanNow}
                disabled={isScanning}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>Scan Bluesky Now</span>
              </button>
            </div>
          ) : (
            reviewPosts.map(renderPostCard)
          )}
        </div>
      )}

      {/* Sub-Tab 2: Replied History */}
      {subTab === 'replied' && (
        <div className="bg-stone-900 border border-stone-800 rounded-xl overflow-hidden">
          {repliedPosts.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <CheckCircle2 className="w-7 h-7 text-stone-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-stone-200">No community replies posted yet</p>
              <p className="text-xs text-stone-400">
                Approve a reply from the Review Queue and it will appear here with a live Bluesky link.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400">
                    <th className="py-3 px-4 font-medium">Account</th>
                    <th className="py-3 px-4 font-medium">Beer</th>
                    <th className="py-3 px-4 font-medium">Your Posted Reply</th>
                    <th className="py-3 px-4 font-medium">Posted</th>
                    <th className="py-3 px-4 font-medium text-right">Links</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80">
                  {repliedPosts.map((p) => (
                    <tr key={p.uri} className="hover:bg-stone-800/40 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-stone-100">{p.authorDisplayName || p.authorHandle}</div>
                        <div className="font-mono text-blue-400">@{p.authorHandle}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-stone-100 font-medium">{p.beerName || '—'}</div>
                        <div className="text-stone-400">{p.brewery || ''}</div>
                      </td>
                      <td className="py-3 px-4 max-w-md text-stone-200 leading-relaxed">
                        {p.replyText}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-stone-400 whitespace-nowrap">
                        {p.repliedAt ? new Date(p.repliedAt).toLocaleString('en-GB') : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                        {isSafeHttpUrl(p.replyUrl) && (
                          <a
                            href={p.replyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                          >
                            <span>Live Reply</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 3: Dismissed */}
      {subTab === 'dismissed' && (
        <div className="bg-stone-900 border border-stone-800 rounded-xl divide-y divide-stone-800">
          {dismissedPosts.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <p className="text-sm font-semibold text-stone-200">No dismissed posts</p>
              <p className="text-xs text-stone-400">
                Posts you skip from the Review Queue stay listed here so Hoplogger never surfaces them again.
              </p>
            </div>
          ) : (
            dismissedPosts.map((p) => (
              <div key={p.uri} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-stone-200">@{p.authorHandle}</span>
                    <span aria-hidden="true" className="text-stone-600">·</span>
                    <span className="font-mono tabular-nums text-stone-400">
                      {formatRelativeTime(p.postedAt)}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 truncate max-w-2xl">{p.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdatePostStatus(p.uri, p.draftReplyText ? 'draft' : 'new')}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-Tab 4: Hashtag Knowledge */}
      {subTab === 'hashtags' && (
        <div className="space-y-6">
          <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-800">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Hash className="w-4 h-4 text-amber-400" />
                  <span>Active &amp; Learned Hashtags</span>
                </h3>
                <p className="text-xs text-stone-400">
                  Starts with #beer, #craftbeer, #ipa and core beer tags, then automatically learns new beer-community hashtags spotted inside genuine check-ins.
                </p>
              </div>

              <form onSubmit={handleSubmitNewTag} className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  placeholder="Add hashtag (e.g. stout)"
                  className="bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400 w-48"
                />
                <button
                  type="submit"
                  disabled={isAddingTag || !newTagInput.trim()}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400">
                    <th className="py-2.5 px-3 font-medium">Hashtag</th>
                    <th className="py-2.5 px-3 font-medium">Source</th>
                    <th className="py-2.5 px-3 font-medium text-right">Check-ins Found</th>
                    <th className="py-2.5 px-3 font-medium text-right">Times Seen</th>
                    <th className="py-2.5 px-3 font-medium text-right">Replies Posted</th>
                    <th className="py-2.5 px-3 font-medium">Last Scanned</th>
                    <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80">
                  {hashtags.map((h) => (
                    <tr key={h.tag} className="hover:bg-stone-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-amber-300 font-medium whitespace-nowrap">
                        #{h.tag}
                      </td>
                      <td className="py-2.5 px-3 text-stone-300 capitalize whitespace-nowrap">
                        {h.source}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-stone-200">
                        {h.hitCount}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-stone-300">
                        {h.seenCount}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-emerald-400">
                        {h.approvedCount}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-stone-400 whitespace-nowrap">
                        {formatRelativeTime(h.lastScannedAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => onToggleHashtag(h.tag, !h.enabled)}
                          className={`text-xs font-medium cursor-pointer ${
                            h.enabled ? 'text-emerald-400 hover:text-emerald-300' : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {h.enabled ? 'On' : 'Off'}
                        </button>
                        {h.source !== 'starter' && (
                          <button
                            type="button"
                            onClick={() => onDeleteHashtag(h.tag)}
                            aria-label={`Remove #${h.tag}`}
                            className="text-stone-500 hover:text-rose-400 cursor-pointer align-middle"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Learning Queue: Emerging Tags Not Yet Promoted */}
          <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-white">Emerging Hashtag Suggestions</h3>
              <p className="text-xs text-stone-400">
                Tags spotted in recent genuine beer check-ins. Hoplogger promotes strong beer tags automatically after seeing them repeatedly, or you can promote one right now.
              </p>
            </div>

            {suggestedHashtags.length === 0 ? (
              <p className="text-xs text-stone-400 py-3">
                No emerging hashtags waiting yet. Run a scan to gather co-occurring tags from real beer check-ins.
              </p>
            ) : (
              <div className="divide-y divide-stone-800/80">
                {suggestedHashtags.slice(0, 20).map((s) => (
                  <div key={s.tag} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono text-stone-100 font-medium">#{s.tag}</span>
                      <span aria-hidden="true" className="text-stone-600">·</span>
                      <span className="font-mono tabular-nums text-stone-400">
                        Seen {s.seenCount}×
                      </span>
                      {s.exampleBeer && (
                        <>
                          <span aria-hidden="true" className="text-stone-600">·</span>
                          <span className="text-stone-400">e.g. {s.exampleBeer}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onAddHashtag(s.tag, 'Promoted from hashtag suggestions')}
                        className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                      >
                        Promote
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissSuggestion(s.tag)}
                        className="text-stone-400 hover:text-rose-400 cursor-pointer"
                      >
                        Ignore
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 5: Likes Insights */}
      {subTab === 'likes' && (
        <div className="space-y-6">
          <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-stone-800">
              <div className="space-y-1 max-w-2xl">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-pink-400" />
                  <span>Learned From Your Bluesky Likes</span>
                </h3>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Hoplogger reviews your recent liked Bluesky posts on every scan to expand beyond hashtags — discovering breweries, styles, untagged beer posts, and active beer accounts you enjoy.
                </p>
                {likesProfile?.sampleSummary && (
                  <p className="text-xs text-stone-200 pt-1 italic">
                    &ldquo;{likesProfile.sampleSummary}&rdquo;
                  </p>
                )}
              </div>
              <div className="text-xs text-stone-400 font-mono tabular-nums">
                {likesProfile?.lastSyncedAt
                  ? `Synced ${formatRelativeTime(likesProfile.lastSyncedAt)}`
                  : 'Run a scan to learn from likes'}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Learned Search Topics & Breweries */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Topics &amp; Breweries Searched ({learnedTopics.length})
                </h4>
                <p className="text-xs text-stone-400">
                  Plain-text search terms rotated each scan to catch untagged beer check-ins matching what you like.
                </p>
                {learnedTopics.length === 0 ? (
                  <p className="text-xs text-stone-500 py-2">No topics learned yet — run Scan Now above.</p>
                ) : (
                  <div className="divide-y divide-stone-800/80 border border-stone-800 rounded-lg bg-stone-950/60">
                    {learnedTopics.slice(0, 16).map((t) => (
                      <div key={t.term} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-stone-100 truncate">{t.term}</span>
                          <span className="text-[11px] text-stone-500 capitalize">{t.kind}</span>
                        </div>
                        <span className="font-mono tabular-nums text-stone-400 shrink-0">
                          {t.lastScannedAt ? `Scanned ${formatRelativeTime(t.lastScannedAt)}` : 'Queued'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Liked Hashtags */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Hashtags Spotted in Likes ({likedTags.length})
                </h4>
                <p className="text-xs text-stone-400">
                  Verified beer-community hashtags pulled straight from posts you have liked and promoted into active discovery.
                </p>
                {likedTags.length === 0 ? (
                  <p className="text-xs text-stone-500 py-2">No beer hashtags spotted in likes yet.</p>
                ) : (
                  <div className="divide-y divide-stone-800/80 border border-stone-800 rounded-lg bg-stone-950/60">
                    {likedTags.slice(0, 16).map((t) => (
                      <div key={t.tag} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-amber-300 font-medium">#{t.tag}</span>
                        <div className="flex items-center gap-2 text-stone-400">
                          <span className="font-mono tabular-nums">Liked {t.count}×</span>
                          {t.promoted && <span className="text-emerald-400">Active</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Community Accounts Monitored */}
          <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-white">
                Liked Community Accounts ({likedAuthors.length})
              </h3>
              <p className="text-xs text-stone-400">
                Accounts whose posts you have liked are checked directly in rotation so Hoplogger catches great beer posts even when they do not include hashtags.
              </p>
            </div>
            {likedAuthors.length === 0 ? (
              <p className="text-xs text-stone-400 py-3">
                No liked accounts tracked yet. Click <strong className="text-stone-200">Scan Now</strong> to analyse your Bluesky likes history.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-800 text-stone-400">
                      <th className="py-2.5 px-3 font-medium">Account</th>
                      <th className="py-2.5 px-3 font-medium">Sample Liked Post</th>
                      <th className="py-2.5 px-3 font-medium text-right">Likes</th>
                      <th className="py-2.5 px-3 font-medium text-right">Last Checked</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800/80">
                    {likedAuthors.slice(0, 25).map((author) => (
                      <tr key={author.did} className="hover:bg-stone-800/40 transition-colors">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <a
                            href={`https://bsky.app/profile/${encodeURIComponent(author.handle)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-blue-300 transition-colors"
                          >
                            <div className="font-semibold text-stone-100">{author.displayName || author.handle}</div>
                            <div className="font-mono text-blue-400">@{author.handle}</div>
                          </a>
                        </td>
                        <td className="py-2.5 px-3 text-stone-400 max-w-md truncate">
                          {author.sampleText || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-pink-300">
                          {author.likedCount}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-stone-400 whitespace-nowrap">
                          {author.lastScannedAt ? formatRelativeTime(author.lastScannedAt) : 'Queued'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
