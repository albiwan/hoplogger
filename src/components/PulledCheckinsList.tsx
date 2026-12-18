import React from 'react';
import { Calendar, RefreshCw, Beer, MapPin, Star, Image, FileText, Sparkles, ArrowRight, AlertTriangle, Lock } from 'lucide-react';
import { Checkin } from '../types';

interface PulledCheckinsListProps {
  checkins: Checkin[];
  windowRange: { start: string; end: string; isCustomRange: boolean } | null;
  scrapeMeta?: {
    latestFoundDate: string | null;
    earliestFoundDate: string | null;
    publicFeedCapped: boolean;
    inspectedCount: number;
  } | null;
  scrapeError?: string | null;
  selectedCheckinId: string;
  isPulling: boolean;
  onPullCheckins: () => void;
  onQuickSetFromDate?: (dateStr: string) => void;
  onSelectCheckin: (checkin: Checkin) => void;
  onGenerateForCheckin: (checkin: Checkin) => void;
}

export const PulledCheckinsList: React.FC<PulledCheckinsListProps> = ({
  checkins,
  windowRange,
  scrapeMeta = null,
  scrapeError = null,
  selectedCheckinId,
  isPulling,
  onPullCheckins,
  onQuickSetFromDate,
  onSelectCheckin,
  onGenerateForCheckin,
}) => {
  const formatShortDateTime = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} · ${d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  };

  return (
    <section className="bg-stone-900 border border-stone-800 rounded-xl p-5 text-stone-100 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-800">
        <div>
          <h3 className="text-base font-bold tracking-tight text-white">
            Stage 1 Results: Untappd Check-ins for Selected Period
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 mt-1">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono tabular-nums text-stone-300">
                {windowRange ? `${windowRange.start} to ${windowRange.end}` : 'Selected date window'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {windowRange?.isCustomRange ? 'Custom schedule range' : 'Default 1-day window'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-stone-300">
              {checkins.length} {checkins.length === 1 ? 'check-in' : 'check-ins'} found
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onPullCheckins}
          disabled={isPulling}
          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isPulling ? 'animate-spin' : ''}`} />
          <span>{isPulling ? 'Pulling Untappd...' : 'Re-pull Untappd Check-ins'}</span>
        </button>
      </div>

      {scrapeError && (
        <div className="bg-rose-950/40 border border-rose-800/60 rounded-lg p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-rose-100">Live Untappd pull failed</p>
            <p className="text-rose-200/90 mt-0.5">{scrapeError}</p>
          </div>
        </div>
      )}

      {isPulling && checkins.length === 0 ? (
        <div className="py-8 text-center text-xs text-stone-400">
          Searching live Untappd check-ins for the selected date range...
        </div>
      ) : checkins.length === 0 ? (
        <div className="py-8 text-center space-y-2.5">
          <Beer className="w-8 h-8 text-stone-600 mx-auto" />
          <p className="text-sm font-medium text-stone-300">
            No Untappd check-ins found between {windowRange?.start || 'start'} and {windowRange?.end || 'today'}.
          </p>
          <p className="text-xs text-stone-400 max-w-lg mx-auto">
            {scrapeMeta?.latestFoundDate
              ? `Latest visible Untappd check-in is from ${scrapeMeta.latestFoundDate}. Choose ${scrapeMeta.latestFoundDate} or earlier in Check From above to include it.`
              : 'Try picking an earlier Check From date in the schedule bar above and re-running Stage 1.'}
          </p>
          {scrapeMeta?.latestFoundDate &&
            windowRange?.start &&
            scrapeMeta.latestFoundDate < windowRange.start &&
            onQuickSetFromDate && (
              <button
                type="button"
                onClick={() => onQuickSetFromDate(scrapeMeta.latestFoundDate!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Include Check-ins From {scrapeMeta.latestFoundDate}</span>
              </button>
            )}
        </div>
      ) : (
        <div className="space-y-2">
          {scrapeMeta?.publicFeedCapped &&
            windowRange?.start &&
            scrapeMeta.earliestFoundDate &&
            windowRange.start < scrapeMeta.earliestFoundDate && (
              <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                Note: Untappd's public profile page shows your {scrapeMeta.inspectedCount} most recent check-ins (oldest visible: {scrapeMeta.earliestFoundDate}).
              </div>
            )}
          <div className="divide-y divide-stone-800/80">
          {checkins.map((item) => {
            const isSelected = item.id === selectedCheckinId;
            const isBlueskyPublished =
              item.blueskyPost?.status === 'published' ||
              Boolean(item.postedPlatforms?.includes('bluesky'));
            const isInstaPublished =
              item.instagramPost?.status === 'published' ||
              Boolean(item.postedPlatforms?.includes('instagram'));
            const isFacebookPublished =
              item.facebookPost?.status === 'published' ||
              Boolean(item.postedPlatforms?.includes('facebook'));
            const hasDraft = Boolean(
              item.blueskyPost?.text || item.instagramPost?.caption || item.facebookPost?.text
            );

            return (
              <div
                key={item.id}
                onClick={() => onSelectCheckin(item)}
                className={`py-3.5 px-3 -mx-3 rounded-lg transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  isSelected
                    ? 'bg-amber-500/10 border border-amber-500/40'
                    : 'hover:bg-stone-950/60 border border-transparent'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {item.photoUrl ? (
                    <img
                      src={item.photoUrl}
                      alt={item.beerName}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-lg object-cover border border-stone-800 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-stone-950 border border-stone-800 flex items-center justify-center text-stone-500 shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-bold text-white truncate">
                        {item.beerName}
                      </span>
                      <span className="text-xs text-amber-400 font-medium">
                        {item.brewery}
                      </span>
                      <span aria-hidden="true" className="text-stone-600">·</span>
                      <span className="text-xs font-mono tabular-nums text-stone-300 flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-400 fill-current" />
                        {item.rating.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-400">
                      <span className="font-mono tabular-nums text-stone-300">
                        {formatShortDateTime(item.checkinDate)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1 truncate max-w-xs">
                        <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                        <span className="truncate">{item.venue}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1">
                        {item.photoUrl ? (
                          <>
                            <Image className="w-3 h-3 text-emerald-400" />
                            <span>Photo attached</span>
                          </>
                        ) : (
                          <span>Text-only (no photo)</span>
                        )}
                      </span>
                    </div>

                    <p className="text-xs text-stone-300 italic line-clamp-1">
                      "{item.comment}"
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0 lg:pl-4">
                  <div className="text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    {isBlueskyPublished || isInstaPublished || isFacebookPublished || item.alreadyPosted ? (
                      <span className="text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded flex items-center gap-1 font-medium">
                        <Lock className="w-3 h-3" />
                        <span>
                          Already Posted
                          {isBlueskyPublished || isInstaPublished || isFacebookPublished
                            ? ` (${[
                                isBlueskyPublished ? 'Bluesky' : '',
                                isInstaPublished ? 'Instagram' : '',
                                isFacebookPublished ? 'Facebook' : ''
                              ]
                                .filter(Boolean)
                                .join(', ')})`
                            : ''}
                        </span>
                      </span>
                    ) : hasDraft ? (
                      <span className="text-amber-300 flex items-center gap-1 font-medium">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Draft Ready</span>
                      </span>
                    ) : (
                      <span className="text-stone-400">Unposted · Needs Draft</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCheckin(item);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-stone-950'
                        : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Inspect'}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onGenerateForCheckin(item);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-950 hover:bg-stone-800 text-amber-300 border border-stone-700 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{hasDraft ? 'Regenerate Draft' : 'Generate Draft'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}
    </section>
  );
};
