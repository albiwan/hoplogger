import React, { useState } from 'react';
import { Search, Beer, MapPin, Star, Lock } from 'lucide-react';
import { Checkin, POST_TONES } from '../types';

interface CheckinsHistoryProps {
  checkins: Checkin[];
  selectedCheckinId: string;
  onSelectCheckin: (checkin: Checkin) => void;
  untappdUser?: string;
  checkFromDate?: string | null;
}

export const CheckinsHistory: React.FC<CheckinsHistoryProps> = ({
  checkins,
  selectedCheckinId,
  onSelectCheckin,
  untappdUser = 'Albiwan',
  checkFromDate = null,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'recent10' | 'all' | 'period' | 'posted' | 'bluesky' | 'instagram' | 'facebook'>('recent10');

  const toDayKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const now = new Date();
  const todayKey = toDayKey(now);
  const defaultYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const startKey = checkFromDate || toDayKey(defaultYesterday);

  const isItemPosted = (item: Checkin) =>
    Boolean(
      item.alreadyPosted ||
        (item.postedPlatforms && item.postedPlatforms.length > 0) ||
        item.blueskyPost?.status === 'published' ||
        item.instagramPost?.status === 'published' ||
        item.facebookPost?.status === 'published'
    );

  const matching = checkins
    .filter((item) => {
      const matchesSearch =
        item.beerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.brewery.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.venue.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.comment.toLowerCase().includes(searchTerm.toLowerCase());

      if (!matchesSearch) return false;

      if (platformFilter === 'period') {
        const parsed = new Date(item.checkinDate);
        if (isNaN(parsed.getTime())) return false;
        const itemKey = toDayKey(parsed);
        return itemKey >= startKey && itemKey <= todayKey;
      }
      if (platformFilter === 'posted') {
        return isItemPosted(item);
      }
      if (platformFilter === 'bluesky') {
        return item.blueskyPost?.status === 'published' || Boolean(item.postedPlatforms?.includes('bluesky'));
      }
      if (platformFilter === 'instagram') {
        return item.instagramPost?.status === 'published' || Boolean(item.postedPlatforms?.includes('instagram'));
      }
      if (platformFilter === 'facebook') {
        return item.facebookPost?.status === 'published' || Boolean(item.postedPlatforms?.includes('facebook'));
      }
      return true;
    })
    .sort((a, b) => new Date(b.checkinDate).getTime() - new Date(a.checkinDate).getTime());

  const filtered = platformFilter === 'recent10' ? matching.slice(0, 10) : matching;

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-sm space-y-4 text-stone-100">
      {/* Search and Filters Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold tracking-tight text-white flex items-center gap-2">
            <span>Check-in Feed & Social Broadcast History</span>
            <span className="text-xs font-mono tabular-nums font-normal text-stone-400">
              · {filtered.length}
              {platformFilter === 'recent10' && matching.length > 10 ? ` of ${matching.length}` : ''} entries
            </span>
          </h3>
          <p className="text-xs text-stone-400 mt-0.5">
            {platformFilter === 'recent10'
              ? `Showing the 10 most recent checked-in beers for @${untappdUser}.`
              : platformFilter === 'period'
              ? `Showing archived check-ins for @${untappdUser} between ${startKey} and ${todayKey}.`
              : `Archived Untappd check-ins for @${untappdUser} with generated Bluesky, Instagram & Facebook posts.`}
          </p>
        </div>

        {/* Search Bar & Platform Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter by beer, venue..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-stone-950 border border-stone-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500 transition-colors w-48 sm:w-56"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-stone-950 border border-stone-800 p-0.5 rounded-lg text-xs">
            <button
              onClick={() => setPlatformFilter('recent10')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'recent10'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Latest 10
            </button>
            <button
              onClick={() => setPlatformFilter('all')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'all'
                  ? 'bg-stone-800 text-stone-100'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setPlatformFilter('period')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'period'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Selected Period
            </button>
            <button
              onClick={() => setPlatformFilter('posted')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'posted'
                  ? 'bg-emerald-900/60 text-emerald-200 border border-emerald-800'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Posted
            </button>
            <button
              onClick={() => setPlatformFilter('bluesky')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'bluesky'
                  ? 'bg-blue-900/60 text-blue-200 border border-blue-800'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Bluesky
            </button>
            <button
              onClick={() => setPlatformFilter('instagram')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'instagram'
                  ? 'bg-pink-900/60 text-pink-200 border border-pink-800'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Instagram
            </button>
            <button
              onClick={() => setPlatformFilter('facebook')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'facebook'
                  ? 'bg-sky-900/60 text-sky-200 border border-sky-800'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Facebook
            </button>
          </div>
        </div>
      </div>

      {/* Checkins Grid */}
      {filtered.length === 0 ? (
        <div className="bg-stone-950 border border-stone-800/80 rounded-lg p-8 text-center text-xs text-stone-400">
          No check-ins match your search filter. Run the agent loop or log a new check-in above.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const isSelected = item.id === selectedCheckinId;

            return (
              <div
                key={item.id}
                onClick={() => onSelectCheckin(item)}
                className={`group rounded-xl border p-4 bg-stone-950/80 hover:bg-stone-950 transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-amber-400 ring-1 ring-amber-400/40 shadow-sm'
                    : 'border-stone-800 hover:border-stone-700'
                }`}
              >
                <div>
                  {/* Photo & Rating Banner or Text-Only Box */}
                  <div className="relative aspect-16/9 rounded-lg overflow-hidden mb-3 bg-stone-900 flex items-center justify-center">
                    {item.photoUrl ? (
                      <img
                        src={item.photoUrl}
                        alt={item.beerName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-stone-900 border border-stone-800 flex flex-col items-center justify-center p-3 text-stone-500">
                        <Beer className="w-6 h-6 mb-1 text-amber-500/40" />
                        <span className="text-[10px] text-stone-400 font-medium">Text-only review</span>
                      </div>
                    )}
                    <div className="absolute top-2 right-2 flex items-center gap-1 bg-stone-950/90 text-amber-400 text-xs px-2 py-0.5 rounded font-mono font-bold border border-amber-500/30">
                      <Star className="w-3 h-3 fill-current" />
                      <span>{item.rating.toFixed(2)}</span>
                    </div>
                    {isItemPosted(item) && (
                      <div className="absolute top-2 left-2 flex items-center gap-1 bg-emerald-950/90 text-emerald-300 text-[10px] px-2 py-0.5 rounded font-semibold border border-emerald-700/70">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Already Posted</span>
                      </div>
                    )}
                    <div className="absolute bottom-2 left-2 text-[10px] bg-stone-950/80 text-stone-300 px-1.5 py-0.5 rounded border border-stone-700">
                      {item.style}
                    </div>
                  </div>

                  {/* Header Title */}
                  <h4 className="text-sm font-bold text-white group-hover:text-amber-400 transition-colors line-clamp-1">
                    {item.beerName}
                  </h4>
                  <p className="text-xs font-semibold text-stone-400 line-clamp-1 mt-0.5">
                    {item.brewery} · <span className="font-mono">{item.abv}</span>
                  </p>

                  <div className="flex items-center gap-1 text-[11px] text-stone-400 mt-2 line-clamp-1">
                    <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                    <span>{item.venue}</span>
                  </div>

                  <p className="text-xs text-stone-300 italic line-clamp-2 mt-2 bg-stone-900/60 p-2 rounded border border-stone-800/80">
                    "{item.comment}"
                  </p>
                </div>

                {/* Footer Badges & Date */}
                <div className="pt-3 mt-3 border-t border-stone-800/80 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2">
                    {item.blueskyPost?.status === 'published' && (
                      <span className="text-[10px] text-blue-400 flex items-center gap-0.5" title="Posted to Bluesky">
                        🦋 Bluesky
                      </span>
                    )}
                    {item.instagramPost?.status === 'published' && (
                      <span className="text-[10px] text-pink-400 flex items-center gap-0.5" title="Posted to Instagram">
                        📸 Instagram
                      </span>
                    )}
                    {item.facebookPost?.status === 'published' && (
                      <span className="text-[10px] text-sky-400 flex items-center gap-0.5" title="Posted to Facebook">
                        Facebook
                      </span>
                    )}
                  </div>

                  <span className="text-stone-400 font-mono">
                    {item.tone ? `${POST_TONES.find((t) => t.id === item.tone)?.label || item.tone} · ` : ''}
                    {new Date(item.checkinDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
