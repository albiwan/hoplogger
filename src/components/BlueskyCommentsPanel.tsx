import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  RefreshCw,
  Send,
  CheckCircle2,
  ExternalLink,
  Search,
  Radio,
  Sparkles,
  Beer,
  MapPin,
  AlertCircle,
  Star
} from 'lucide-react';
import { BlueskyCommentItem, UntappdTasteProfile } from '../types';

interface BlueskyCommentsPanelProps {
  comments: BlueskyCommentItem[];
  lastCheckedAt: string | null;
  lastError?: string | null;
  autoReplyComments: boolean;
  commentPollIntervalMinutes: number;
  isScanning: boolean;
  busyCommentUri?: string | null;
  onScanComments: (autoReply: boolean) => Promise<void>;
  onRegenerateReply: (commentUri: string) => Promise<void>;
  onPublishReply: (commentUri: string, replyText: string) => Promise<void>;
  onUpdateMonitorSettings: (settings: {
    autoReplyComments?: boolean;
    commentPollIntervalMinutes?: number;
  }) => Promise<void>;
}

export const BlueskyCommentsPanel: React.FC<BlueskyCommentsPanelProps> = ({
  comments,
  lastCheckedAt,
  lastError,
  autoReplyComments,
  commentPollIntervalMinutes,
  isScanning,
  busyCommentUri,
  onScanComments,
  onRegenerateReply,
  onPublishReply,
  onUpdateMonitorSettings,
}) => {
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [tasteProfile, setTasteProfile] = useState<UntappdTasteProfile | null>(null);
  const [isRefreshingTaste, setIsRefreshingTaste] = useState(false);

  const loadTasteProfile = async (forceRefresh = false) => {
    setIsRefreshingTaste(true);
    try {
      const res = await fetch(`/api/untappd/taste-profile${forceRefresh ? '?refresh=true' : ''}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.profile) {
          setTasteProfile(data.profile);
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setIsRefreshingTaste(false);
    }
  };

  useEffect(() => {
    loadTasteProfile(false);
  }, []);

  useEffect(() => {
    setDraftEdits((prev) => {
      const next = { ...prev };
      for (const item of comments) {
        if (next[item.commentUri] === undefined || item.status === 'replied') {
          next[item.commentUri] = item.replyText || item.draftReplyText || '';
        }
      }
      return next;
    });
  }, [comments]);

  const repliedCount = comments.filter((c) => c.status === 'replied').length;
  const pendingCount = comments.filter((c) => c.status !== 'replied').length;

  return (
    <section className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-sm text-stone-100 space-y-5">
      {/* Header & Monitor Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-white tracking-tight">
              Bluesky Comment Monitor &amp; Conversational Replies
            </h3>
            <span className="text-xs font-mono text-stone-400">
              {repliedCount} replied · {pendingCount} awaiting reply
            </span>
          </div>
          <p className="text-xs text-stone-400 leading-relaxed max-w-2xl">
            Regularly monitors <strong className="text-stone-200">@hoplogger.bsky.social</strong> check-in threads for comments, looks up hop profiles, brewery, and venue info, and replies in natural British English.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {/* Monitor Interval & Auto-Reply Controls */}
          <div className="flex items-center gap-2 bg-stone-950 px-2.5 py-1.5 rounded-lg border border-stone-800 whitespace-nowrap shrink-0">
            <Radio className="w-3.5 h-3.5 text-blue-400" />
            <label htmlFor="bskyMonitorInterval" className="text-stone-400">
              Monitor:
            </label>
            <select
              id="bskyMonitorInterval"
              value={commentPollIntervalMinutes}
              onChange={(e) =>
                onUpdateMonitorSettings({
                  commentPollIntervalMinutes: parseInt(e.target.value, 10) || 5,
                })
              }
              className="bg-transparent text-blue-400 font-semibold font-mono focus:outline-none cursor-pointer"
            >
              {[1, 2, 5, 10, 15, 30, 60].map((m) => (
                <option key={m} value={m} className="bg-stone-900 text-stone-100">
                  {m}m
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onUpdateMonitorSettings({ autoReplyComments: !autoReplyComments })}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                autoReplyComments
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 hover:bg-emerald-900/80'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
              title="Toggle whether background checks automatically post replies or hold them as drafts"
            >
              {autoReplyComments ? 'Auto-Reply On' : 'Draft Review'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onScanComments(false)}
            disabled={isScanning}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-700 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Search className={`w-3.5 h-3.5 text-amber-400 ${isScanning ? 'animate-pulse' : ''}`} />
            <span>{isScanning ? 'Checking...' : 'Scan & Draft'}</span>
          </button>

          <button
            type="button"
            onClick={() => onScanComments(true)}
            disabled={isScanning}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-500 hover:bg-blue-400 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Monitoring...' : 'Check & Auto-Reply'}</span>
          </button>
        </div>
      </div>

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400 bg-stone-950/70 px-3.5 py-2 rounded-lg border border-stone-800/80">
        <span>
          Last comment check:{' '}
          <strong className="text-stone-200 font-mono">
            {lastCheckedAt ? new Date(lastCheckedAt).toLocaleString('en-GB') : 'Not scanned yet'}
          </strong>
        </span>
        {lastError && (
          <span className="text-rose-400 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{lastError}</span>
          </span>
        )}
      </div>

      {/* Untappd Taste Profile Summary */}
      {tasteProfile && (tasteProfile.highestRatedBeers.length > 0 || tasteProfile.favouriteBreweries.length > 0) && (
        <div className="bg-amber-950/15 border border-amber-800/35 rounded-xl px-4 py-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>Untappd Favourites Used in Replies</span>
              <span className="text-[11px] font-mono font-normal text-stone-400">
                ({tasteProfile.ratedCheckins} rated beer{tasteProfile.ratedCheckins === 1 ? '' : 's'})
              </span>
            </span>
            <button
              type="button"
              onClick={() => loadTasteProfile(true)}
              disabled={isRefreshingTaste}
              className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshingTaste ? 'animate-spin' : ''}`} />
              <span>{isRefreshingTaste ? 'Refreshing...' : 'Refresh Untappd History'}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-stone-300">
            <div>
              <span className="text-stone-400 block mb-1">Highest-Rated Beers</span>
              <p className="leading-relaxed">
                {tasteProfile.highestRatedBeers.slice(0, 4).map((b, idx) => (
                  <span key={b.id}>
                    {idx > 0 && <span className="text-stone-600"> · </span>}
                    <strong className="text-stone-100">{b.beerName}</strong>{' '}
                    <span className="text-stone-400">({b.brewery}, {b.rating}/5)</span>
                  </span>
                ))}
              </p>
            </div>
            <div>
              <span className="text-stone-400 block mb-1">Favourite Breweries</span>
              <p className="leading-relaxed">
                {tasteProfile.favouriteBreweries.slice(0, 4).map((br, idx) => (
                  <span key={br.brewery}>
                    {idx > 0 && <span className="text-stone-600"> · </span>}
                    <strong className="text-stone-100">{br.brewery}</strong>{' '}
                    <span className="text-stone-400">(avg {br.avgRating}/5)</span>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Comment Threads List */}
      {comments.length === 0 ? (
        <div className="bg-stone-950 border border-stone-800/80 rounded-xl p-8 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-stone-600 mx-auto" />
          <p className="text-sm font-semibold text-stone-200">
            No Bluesky post comments recorded yet
          </p>
          <p className="text-xs text-stone-400 max-w-md mx-auto">
            Click <strong className="text-stone-200">Scan &amp; Draft</strong> or <strong className="text-stone-200">Check &amp; Auto-Reply</strong> to inspect your Bluesky check-in posts for replies right now.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {comments.map((item) => {
            const currentReply = draftEdits[item.commentUri] ?? item.replyText ?? item.draftReplyText ?? '';
            const isBusy = busyCommentUri === item.commentUri;
            const charCount = currentReply.length;

            return (
              <div
                key={item.commentUri}
                className="bg-stone-950 border border-stone-800 rounded-xl p-4 space-y-3.5"
              >
                {/* Top Meta */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-stone-900">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-white">
                        {item.authorDisplayName || item.authorHandle}
                      </span>
                      <span className="font-mono text-blue-400">@{item.authorHandle}</span>
                      <span aria-hidden="true" className="text-stone-600">·</span>
                      <span className="text-stone-400 font-mono text-[11px]">
                        {new Date(item.commentedAt).toLocaleString('en-GB')}
                      </span>
                    </div>

                    {(item.beerName || item.brewery || item.venue) && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-400">
                        {item.beerName && (
                          <span className="flex items-center gap-1 text-amber-400 font-medium">
                            <Beer className="w-3 h-3" />
                            <span>{item.beerName}</span>
                          </span>
                        )}
                        {item.brewery && <span>by {item.brewery}</span>}
                        {item.venue && (
                          <span className="flex items-center gap-1 text-stone-300">
                            <MapPin className="w-3 h-3 text-rose-400" />
                            <span>
                              {item.venue}
                              {item.venueLocation ? ` (${item.venueLocation})` : ''}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    {item.status === 'replied' ? (
                      <span className="text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{item.verified ? 'Replied & Verified Live' : 'Replied Live'}</span>
                      </span>
                    ) : item.status === 'failed' ? (
                      <span className="text-rose-400 font-semibold">Reply Failed</span>
                    ) : (
                      <span className="text-amber-400 font-semibold">Draft Ready to Review</span>
                    )}

                    {item.commentUrl && (
                      <a
                        href={item.commentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-stone-400 hover:text-stone-200 flex items-center gap-1"
                      >
                        <span>Comment</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Original Post & Incoming Comment */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div className="bg-stone-900/70 border border-stone-800/80 rounded-lg p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-stone-400">
                      <span>Original Bluesky Check-in</span>
                      {item.rootPostUrl && (
                        <a
                          href={item.rootPostUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:text-blue-300 flex items-center gap-1"
                        >
                          <span>Post</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-stone-300 leading-relaxed">{item.rootPostText}</p>
                  </div>

                  <div className="bg-blue-950/20 border border-blue-800/40 rounded-lg p-3 space-y-1.5">
                    <span className="text-[11px] text-blue-300 font-medium block">
                      Comment from @{item.authorHandle}
                    </span>
                    <p className="text-xs sm:text-sm text-stone-100 leading-relaxed">
                      "{item.commentText}"
                    </p>
                  </div>
                </div>

                {/* Looked-up Beer / Hop Profile / Brewery / Venue Context */}
                {item.beerLookup && (
                  <div className="bg-stone-900/50 border border-stone-800 rounded-lg p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Looked-up Beer, Hop Profile &amp; Venue Context</span>
                      </span>
                      <span className="text-[11px] font-mono text-stone-400">
                        {[item.beerLookup.style, item.beerLookup.abv, item.beerLookup.ibu ? `${item.beerLookup.ibu} IBU` : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-stone-300 leading-relaxed">
                      {item.beerLookup.hopProfile && (
                        <div>
                          <strong className="text-stone-100">Hop / Flavour Profile:</strong>{' '}
                          {item.beerLookup.hopProfile}
                        </div>
                      )}
                      {item.beerLookup.beerNotes && (
                        <div>
                          <strong className="text-stone-100">Beer Notes:</strong>{' '}
                          {item.beerLookup.beerNotes}
                        </div>
                      )}
                      {item.beerLookup.breweryNotes && (
                        <div>
                          <strong className="text-stone-100">Brewery:</strong>{' '}
                          {item.beerLookup.breweryNotes}
                        </div>
                      )}
                      {item.beerLookup.venueNotes && (
                        <div>
                          <strong className="text-stone-100">Venue:</strong>{' '}
                          {item.beerLookup.venueNotes}
                        </div>
                      )}
                    </div>

                    {item.beerLookup.sources && item.beerLookup.sources.length > 0 && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-stone-800/80 text-[11px]">
                        <span className="text-stone-400">Sources:</span>
                        {item.beerLookup.sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 flex items-center gap-1 truncate max-w-[220px]"
                          >
                            <span className="truncate">{src.title}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Reply Editor or Published Reply */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-stone-400 font-medium">
                      {item.status === 'replied'
                        ? 'Your Published British English Reply'
                        : 'Draft Conversational Reply (British English)'}
                    </span>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        charCount > 300 ? 'text-rose-400' : 'text-stone-400'
                      }`}
                    >
                      {charCount} / 300 chars
                    </span>
                  </div>

                  <textarea
                    rows={3}
                    value={currentReply}
                    readOnly={item.status === 'replied'}
                    onChange={(e) =>
                      setDraftEdits((prev) => ({
                        ...prev,
                        [item.commentUri]: e.target.value,
                      }))
                    }
                    placeholder="Click 'Refresh Lookup & Reply' to generate a conversational British English reply..."
                    className={`w-full bg-stone-900 border rounded-lg p-3 text-xs sm:text-sm text-stone-100 placeholder-stone-500 leading-relaxed focus:outline-none ${
                      item.status === 'replied'
                        ? 'border-emerald-800/50 text-stone-200'
                        : 'border-stone-800 focus:border-blue-400'
                    }`}
                  />

                  {item.servingInspection && item.servingInspection.vesselType !== 'unclear' && (
                    <p className="text-[11px] text-stone-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <Beer className="w-3 h-3 shrink-0 text-blue-400" />
                      <span>
                        Serving spotted: <span className="text-stone-200">{item.servingInspection.servingLabel}</span>
                        {item.servingInspection.source === 'photo_vision' ? ' (from photo)' : ''}
                      </span>
                    </p>
                  )}

                  {item.tasteReferences && item.tasteReferences.length > 0 && (
                    <p className="text-[11px] text-amber-300/90 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <Star className="w-3 h-3 shrink-0 fill-amber-400 text-amber-400" />
                      <span>From your Untappd favourites: {item.tasteReferences.join(' · ')}</span>
                    </p>
                  )}

                  {item.errorMessage && (
                    <p className="text-xs text-rose-400">{item.errorMessage}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      {item.status !== 'replied' && (
                        <button
                          type="button"
                          onClick={() => onRegenerateReply(item.commentUri)}
                          disabled={isBusy}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-900 hover:bg-stone-800 text-amber-300 border border-stone-800 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                          <span>{isBusy ? 'Looking up...' : 'Refresh Lookup & Reply'}</span>
                        </button>
                      )}

                      {item.replyUrl && (
                        <a
                          href={item.replyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                        >
                          <span>View Live Reply</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {item.status !== 'replied' && (
                      <button
                        type="button"
                        onClick={() => onPublishReply(item.commentUri, currentReply)}
                        disabled={isBusy || !currentReply.trim() || charCount > 300}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-500 hover:bg-blue-400 text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Post Reply Live</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
