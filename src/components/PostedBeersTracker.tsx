import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Search,
  ExternalLink,
  Beer,
  MapPin,
  Star,
  Lock,
  CheckCircle2,
  Eye,
  ShieldAlert,
  Calendar
} from 'lucide-react';
import { PostedCheckinRecord, PostedTrackerData } from '../types';

interface PostedBeersTrackerProps {
  tracker: PostedTrackerData | null;
  onInspectCheckin?: (checkinId: string) => void;
  compact?: boolean;
}

const PLATFORM_LABELS: Record<'bluesky' | 'instagram' | 'facebook', string> = {
  bluesky: 'Bluesky',
  instagram: 'Instagram',
  facebook: 'Facebook'
};

export const PostedBeersTracker: React.FC<PostedBeersTrackerProps> = ({
  tracker,
  onInspectCheckin,
  compact = false
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'bluesky' | 'instagram' | 'facebook'>('all');

  const history = tracker?.history || [];
  const summary = tracker?.summary || {
    totalPosted: history.length,
    blueskyCount: history.filter((h) => h.platforms.includes('bluesky')).length,
    instagramCount: history.filter((h) => h.platforms.includes('instagram')).length,
    facebookCount: history.filter((h) => h.platforms.includes('facebook')).length,
    duplicatesBlocked: tracker?.duplicatesBlocked || 0
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return history.filter((record: PostedCheckinRecord) => {
      if (platformFilter !== 'all' && !record.platforms.includes(platformFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        record.beerName.toLowerCase().includes(q) ||
        (record.brewery || '').toLowerCase().includes(q) ||
        (record.venue || '').toLowerCase().includes(q) ||
        (record.venueLocation || '').toLowerCase().includes(q) ||
        record.id.toLowerCase().includes(q)
      );
    });
  }, [history, searchTerm, platformFilter]);

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })} · ${d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;
  };

  const visibleEntries = compact ? filtered.slice(0, 8) : filtered;

  return (
    <section className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-sm text-stone-100 space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-stone-800">
        <div>
          <h3 className="text-base font-bold tracking-tight text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Posted Beers Tracker</span>
            <span className="text-xs font-mono tabular-nums font-normal text-stone-400">
              · {summary.totalPosted} {summary.totalPosted === 1 ? 'beer' : 'beers'} locked
            </span>
          </h3>
          <p className="text-xs text-stone-400 mt-0.5">
            Every Untappd check-in published to social media is permanently recorded here so duplicates can never be posted again.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search beer, brewery, ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search posted beers tracker"
              className="bg-stone-950 border border-stone-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-emerald-500 transition-colors w-48 sm:w-56"
            />
          </div>

          <div className="flex items-center gap-1 bg-stone-950 border border-stone-800 p-0.5 rounded-lg text-xs">
            {(['all', 'bluesky', 'instagram', 'facebook'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  platformFilter === plat
                    ? plat === 'all'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/70'
                      : plat === 'bluesky'
                      ? 'bg-blue-950 text-blue-200 border border-blue-800/70'
                      : plat === 'instagram'
                      ? 'bg-pink-950 text-pink-200 border border-pink-800/70'
                      : 'bg-sky-950 text-sky-200 border border-sky-800/70'
                    : 'text-stone-400 hover:text-stone-200 border border-transparent'
                }`}
              >
                {plat === 'all' ? 'All' : PLATFORM_LABELS[plat]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
        <div className="bg-stone-950 border border-stone-800 rounded-lg px-3.5 py-2.5">
          <span className="text-[11px] text-stone-400 block">Unique Beers Posted</span>
          <span className="text-lg font-bold font-mono tabular-nums text-emerald-400">{summary.totalPosted}</span>
        </div>
        <div className="bg-stone-950 border border-stone-800 rounded-lg px-3.5 py-2.5">
          <span className="text-[11px] text-stone-400 block">Bluesky</span>
          <span className="text-lg font-bold font-mono tabular-nums text-blue-400">{summary.blueskyCount}</span>
        </div>
        <div className="bg-stone-950 border border-stone-800 rounded-lg px-3.5 py-2.5">
          <span className="text-[11px] text-stone-400 block">Instagram</span>
          <span className="text-lg font-bold font-mono tabular-nums text-pink-400">{summary.instagramCount}</span>
        </div>
        <div className="bg-stone-950 border border-stone-800 rounded-lg px-3.5 py-2.5">
          <span className="text-[11px] text-stone-400 block">Facebook</span>
          <span className="text-lg font-bold font-mono tabular-nums text-sky-400">{summary.facebookCount}</span>
        </div>
        <div className="bg-stone-950 border border-stone-800 rounded-lg px-3.5 py-2.5 col-span-2 sm:col-span-1">
          <span className="text-[11px] text-stone-400 block">Duplicates Blocked</span>
          <span className="text-lg font-bold font-mono tabular-nums text-amber-400">{summary.duplicatesBlocked}</span>
        </div>
      </div>

      {/* Last Blocked Duplicate Notice */}
      {tracker?.lastBlocked && summary.duplicatesBlocked > 0 && (
        <div className="bg-amber-950/25 border border-amber-800/50 rounded-lg px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-semibold text-amber-300">Last duplicate attempt blocked: </span>
            <span>
              {tracker.lastBlocked.beerName} (ID: <code className="font-mono">{tracker.lastBlocked.checkinId}</code>) on{' '}
              <strong className="capitalize">{tracker.lastBlocked.platform}</strong> ·{' '}
              <span className="text-amber-300/80 font-mono text-[11px]">
                {formatDateTime(tracker.lastBlocked.blockedAt)}
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Posted Beers List */}
      {visibleEntries.length === 0 ? (
        <div className="bg-stone-950 border border-stone-800/80 rounded-lg p-8 text-center text-xs text-stone-400">
          {history.length === 0
            ? 'No beers have been posted to social media yet. Once a check-in is published, it will appear here and be locked against duplicates.'
            : 'No posted beers match your search or platform filter.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-stone-800 text-[11px] uppercase tracking-wider text-stone-400">
                <th className="py-2.5 pr-3 font-medium">Beer &amp; Check-in</th>
                <th className="py-2.5 px-3 font-medium">Venue</th>
                <th className="py-2.5 px-3 font-medium">Platforms Posted</th>
                <th className="py-2.5 px-3 font-medium">Posted Date</th>
                <th className="py-2.5 pl-3 font-medium text-right">Links</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {visibleEntries.map((record) => (
                <tr key={record.id} className="hover:bg-stone-950/60 transition-colors align-middle">
                  {/* Beer & Photo */}
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-3 min-w-[220px]">
                      {record.photoUrl ? (
                        <img
                          src={record.photoUrl}
                          alt={record.beerName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-cover border border-stone-800 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-stone-950 border border-stone-800 flex items-center justify-center text-stone-500 shrink-0">
                          <Beer className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-stone-100 truncate max-w-[260px]">
                          {record.beerName}
                        </div>
                        <div className="text-[11px] text-amber-400 truncate max-w-[260px]">
                          {record.brewery || 'Unknown brewery'}
                          {record.abv ? <span className="text-stone-400 font-mono"> · {record.abv}</span> : null}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-400 mt-0.5 font-mono tabular-nums">
                          <span>ID: {record.id}</span>
                          {typeof record.rating === 'number' && (
                            <span className="flex items-center gap-0.5 text-amber-300">
                              <Star className="w-2.5 h-2.5 fill-current" />
                              {record.rating.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Venue */}
                  <td className="py-3 px-3">
                    <div className="min-w-[140px] max-w-[210px]">
                      {record.venue ? (
                        <>
                          <div className="text-stone-200 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                            <span className="truncate">{record.venue}</span>
                          </div>
                          {record.venueLocation && (
                            <div className="text-[11px] text-stone-400 truncate pl-4">
                              {record.venueLocation}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-stone-500">—</span>
                      )}
                    </div>
                  </td>

                  {/* Platforms Locked */}
                  <td className="py-3 px-3">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-[160px]">
                      {record.platforms.map((plat) => {
                        const detail = record.platformDetails?.[plat];
                        const chipClasses =
                          plat === 'bluesky'
                            ? 'bg-blue-950/70 border-blue-800/70 text-blue-300'
                            : plat === 'instagram'
                            ? 'bg-pink-950/70 border-pink-800/70 text-pink-300'
                            : 'bg-sky-950/70 border-sky-800/70 text-sky-300';

                        const inner = (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${chipClasses}`}>
                            <Lock className="w-2.5 h-2.5" />
                            <span>{PLATFORM_LABELS[plat]}</span>
                            {detail?.verified && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />}
                            {detail?.url && <ExternalLink className="w-2.5 h-2.5 opacity-80" />}
                          </span>
                        );

                        return detail?.url ? (
                          <a
                            key={plat}
                            href={detail.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`View live ${PLATFORM_LABELS[plat]} post (duplicate blocked)`}
                            className="hover:opacity-85 transition-opacity"
                          >
                            {inner}
                          </a>
                        ) : (
                          <span key={plat} title={`Already posted to ${PLATFORM_LABELS[plat]} (duplicate blocked)`}>
                            {inner}
                          </span>
                        );
                      })}
                    </div>
                  </td>

                  {/* Posted Date */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="text-stone-200 font-mono tabular-nums text-[11px] flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-stone-500" />
                      <span>{formatDateTime(record.postedAt)}</span>
                    </div>
                    {record.firstPostedAt && record.firstPostedAt !== record.postedAt && (
                      <div className="text-[10px] text-stone-500 font-mono tabular-nums pl-4">
                        First: {formatDateTime(record.firstPostedAt)}
                      </div>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {record.untappdUrl && (
                        <a
                          href={record.untappdUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-stone-950 hover:bg-stone-800 text-stone-300 border border-stone-800 inline-flex items-center gap-1 transition-colors"
                        >
                          <span>Untappd</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {onInspectCheckin && (
                        <button
                          type="button"
                          onClick={() => onInspectCheckin(record.id)}
                          className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700 inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {compact && filtered.length > 8 && (
            <p className="text-[11px] text-stone-400 pt-2 text-right">
              Showing latest 8 of {filtered.length} posted beers. Open the Posted Tracker tab to view all.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
