import React, { useState } from 'react';
import {
  Beer,
  MapPin,
  Star,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  Share2,
  RefreshCw,
  Send,
  Heart,
  MessageCircle,
  Bookmark,
  CheckCircle2,
  Sliders,
  Calendar,
  Layers,
  Award
} from 'lucide-react';
import { Checkin } from '../types';

interface CheckinViewerProps {
  checkin: Checkin | null;
  onRegenerateCopy: (checkin: Checkin, tone?: string) => Promise<void>;
  onPublishBluesky: (text: string, checkinId: string) => Promise<void>;
  onPublishInstagram: (caption: string, photoUrl: string, checkinId: string) => Promise<void>;
  isGenerating: boolean;
  isPublishing: boolean;
}

export const CheckinViewer: React.FC<CheckinViewerProps> = ({
  checkin,
  onRegenerateCopy,
  onPublishBluesky,
  onPublishInstagram,
  isGenerating,
  isPublishing,
}) => {
  const [activePlatform, setActivePlatform] = useState<'bluesky' | 'instagram' | 'both'>('both');
  const [selectedTone, setSelectedTone] = useState<string>('Passionate & Witty');
  const [copiedType, setCopiedType] = useState<string | null>(null);

  if (!checkin) {
    return (
      <div className="bg-stone-900 border border-stone-800 rounded-xl p-12 text-center text-stone-400">
        <Beer className="w-12 h-12 mx-auto mb-3 text-stone-600" />
        <h3 className="text-lg font-semibold text-stone-200">No Untappd Check-in Selected</h3>
        <p className="text-sm mt-1 max-w-md mx-auto">
          Run the agent loop or select a check-in from the feed below to review and generate social media posts.
        </p>
      </div>
    );
  }

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const tones = [
    'Passionate & Witty',
    'Hype Craft Bro',
    'Sommelier Critique',
    'Short & Punchy',
  ];

  const blueskyChars = checkin.blueskyPost?.text?.length || 0;
  const blueskyMax = 300;
  const charPercentage = Math.min(100, Math.round((blueskyChars / blueskyMax) * 100));

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-stone-100 flex items-center gap-2">
            <span>Untappd Check-in & Social Post Transformation</span>
            <span className="text-xs font-mono font-normal text-amber-400 bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded">
              {checkin.userDisplayName || 'Albiwan'} (@{checkin.userHandle || 'albwan'})
            </span>
          </h2>
          <div className="flex items-center gap-2 text-xs text-stone-400 mt-1">
            <span>Untappd Review ID: <strong className="font-mono text-stone-300">{checkin.id}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Checked in {new Date(checkin.checkinDate).toLocaleDateString()}</span>
            <span aria-hidden="true">·</span>
            <span>Source: <span className="text-amber-400">{checkin.source || 'Untappd Feed'}</span></span>
          </div>
        </div>

        {/* AI Tone Switcher */}
        <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-800 p-1 rounded-lg text-xs">
          <span className="text-stone-400 text-[11px] px-2 flex items-center gap-1">
            <Sliders className="w-3 h-3 text-amber-400" />
            <span>Tone:</span>
          </span>
          {tones.map((tone) => (
            <button
              key={tone}
              onClick={() => {
                setSelectedTone(tone);
                onRegenerateCopy(checkin, tone);
              }}
              disabled={isGenerating}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                selectedTone === tone
                  ? 'bg-amber-400 text-stone-950 font-semibold'
                  : 'text-stone-300 hover:text-white hover:bg-stone-800'
              }`}
            >
              {tone}
            </button>
          ))}
        </div>
      </div>

      {/* Main Comparison Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Untappd Source Check-in Card (5 Cols) */}
        <div className="lg:col-span-5 bg-stone-900 border border-stone-800 rounded-xl overflow-hidden flex flex-col justify-between shadow-sm">
          {/* Card Banner / Header */}
          <div className="px-5 py-3.5 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Beer className="w-3 h-3" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Untappd Check-in
              </span>
            </div>
            <a
              href={`https://untappd.com/user/${checkin.userHandle || 'albwan'}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-stone-400 hover:text-stone-200 flex items-center gap-1 transition-colors"
            >
              <span>View Profile</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Photo Slot */}
          <div className="relative aspect-4/3 w-full bg-stone-950 overflow-hidden border-b border-stone-800">
            <img
              src={checkin.photoUrl}
              alt={checkin.beerName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform hover:scale-105 duration-500"
            />
            {/* Scrim Overlay for metadata */}
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/20 to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
              <div>
                <span className="text-xs font-semibold text-amber-400 bg-stone-950/80 px-2 py-0.5 rounded border border-amber-500/30">
                  {checkin.style}
                </span>
                <span className="ml-2 text-xs font-mono text-stone-300 bg-stone-950/80 px-2 py-0.5 rounded">
                  ABV {checkin.abv}
                </span>
              </div>
              <div className="flex items-center gap-1 bg-stone-950/90 text-amber-400 px-2.5 py-1 rounded-lg border border-amber-500/40 text-xs font-bold font-mono">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>{checkin.rating.toFixed(2)} / 5</span>
              </div>
            </div>
          </div>

          {/* Beer & Review Details */}
          <div className="p-5 space-y-4 flex-1">
            <div>
              <h3 className="text-xl font-bold tracking-tight text-white leading-tight">
                {checkin.beerName}
              </h3>
              <p className="text-sm font-semibold text-amber-400/90 mt-0.5">
                {checkin.brewery}
              </p>
            </div>

            {/* Venue metadata */}
            <div className="flex items-start gap-2 text-xs text-stone-300 bg-stone-950/60 p-2.5 rounded-lg border border-stone-800/80">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-stone-200">Venue: </span>
                <span>{checkin.venue}</span>
              </div>
            </div>

            {/* Drinker's Review Note */}
            <div>
              <span className="text-xs font-medium text-stone-400 block mb-1">
                Albiwan's Untappd Review Note:
              </span>
              <blockquote className="text-sm italic text-stone-200 bg-stone-950 p-3.5 rounded-lg border border-stone-800 leading-relaxed">
                "{checkin.comment}"
              </blockquote>
            </div>

            {/* Badges / Check-in Tags */}
            {checkin.badges && checkin.badges.length > 0 && (
              <div className="pt-1">
                <span className="text-[11px] font-medium text-stone-400 block mb-1.5 flex items-center gap-1">
                  <Award className="w-3 h-3 text-amber-400" />
                  <span>Untappd Badges Awarded:</span>
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
                  {checkin.badges.map((b, idx) => (
                    <span key={b}>
                      <span className="text-stone-300">{b}</span>
                      {idx < (checkin.badges?.length || 0) - 1 && <span className="ml-2 text-stone-600">·</span>}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Card Status */}
          <div className="px-5 py-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
            <span className="flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Verified Check-in</span>
            </span>
            <span className="font-mono text-stone-400">
              {new Date(checkin.checkinDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>

        {/* Right Column: AI-Generated Social Posts (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          {/* Platform Tab Selector */}
          <div className="bg-stone-900 border border-stone-800 p-1.5 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setActivePlatform('both')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  activePlatform === 'both'
                    ? 'bg-amber-400 text-stone-950'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                Side-by-Side (Both)
              </button>
              <button
                onClick={() => setActivePlatform('bluesky')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 ${
                  activePlatform === 'bluesky'
                    ? 'bg-blue-500 text-white'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                <span>Bluesky</span>
                <span className="text-[10px] bg-blue-600/60 px-1 py-0.2 rounded font-mono">
                  {blueskyChars}/300
                </span>
              </button>
              <button
                onClick={() => setActivePlatform('instagram')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 ${
                  activePlatform === 'instagram'
                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                <span>Instagram</span>
              </button>
            </div>

            <button
              onClick={() => onRegenerateCopy(checkin, selectedTone)}
              disabled={isGenerating}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-amber-300 hover:text-amber-200 hover:bg-stone-800 transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>Regenerate AI Copy</span>
            </button>
          </div>

          {/* Social Posts Display Container */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            {/* 1. Bluesky Post Box */}
            {(activePlatform === 'both' || activePlatform === 'bluesky') && (
              <div
                className={`bg-stone-900 border border-stone-800 rounded-xl p-5 flex flex-col justify-between shadow-sm ${
                  activePlatform === 'bluesky' ? 'md:col-span-2' : ''
                }`}
              >
                <div>
                  {/* Platform Brand Lockup */}
                  <div className="flex items-center justify-between pb-3 border-b border-stone-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs">
                        🦋
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-stone-100 flex items-center gap-1">
                          <span>Bluesky Post</span>
                          <span className="text-[10px] text-blue-400 font-mono font-normal">
                            @hoplogger.bsky.social
                          </span>
                        </h4>
                        <span className="text-[10px] text-stone-400">Auto-formatted for 300-char limit</span>
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded ${
                        blueskyChars > 300
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : 'bg-stone-950 text-stone-300 border border-stone-800'
                      }`}
                    >
                      {blueskyChars} / 300 chars
                    </span>
                  </div>

                  {/* Bluesky Post Content */}
                  <div className="my-4 bg-stone-950 border border-stone-800 rounded-lg p-4 font-sans text-sm text-stone-200 whitespace-pre-wrap leading-relaxed">
                    {checkin.blueskyPost?.text || (
                      <span className="text-stone-500 italic">No Bluesky post generated yet.</span>
                    )}
                  </div>

                  {/* Character meter bar */}
                  <div className="w-full bg-stone-800 h-1.5 rounded-full overflow-hidden mb-3">
                    <div
                      className={`h-full transition-all duration-300 ${
                        blueskyChars > 300 ? 'bg-rose-500' : 'bg-blue-400'
                      }`}
                      style={{ width: `${charPercentage}%` }}
                    />
                  </div>
                </div>

                {/* Bluesky Actions */}
                <div className="pt-3 border-t border-stone-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => copyToClipboard(checkin.blueskyPost?.text || '', 'bluesky')}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors flex items-center gap-1.5 border border-stone-800"
                  >
                    {copiedType === 'bluesky' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Post</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => onPublishBluesky(checkin.blueskyPost?.text || '', checkin.id)}
                    disabled={isPublishing || !checkin.blueskyPost?.text}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-500 hover:bg-blue-400 active:bg-blue-600 text-white transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Post to Bluesky</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. Instagram Post Box */}
            {(activePlatform === 'both' || activePlatform === 'instagram') && (
              <div
                className={`bg-stone-900 border border-stone-800 rounded-xl p-5 flex flex-col justify-between shadow-sm ${
                  activePlatform === 'instagram' ? 'md:col-span-2' : ''
                }`}
              >
                <div>
                  {/* Platform Brand Lockup */}
                  <div className="flex items-center justify-between pb-3 border-b border-stone-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-pink-500/20 text-pink-400 flex items-center justify-center font-bold text-xs">
                        📸
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-stone-100 flex items-center gap-1">
                          <span>Instagram Post</span>
                          <span className="text-[10px] text-pink-400 font-mono font-normal">
                            @hoplogger101
                          </span>
                        </h4>
                        <span className="text-[10px] text-stone-400">Vibrant caption & craft tags</span>
                      </div>
                    </div>

                    <span className="text-[11px] font-mono text-stone-400 bg-stone-950 px-2 py-0.5 rounded border border-stone-800">
                      Photo + Caption
                    </span>
                  </div>

                  {/* Instagram Post Mockup Box */}
                  <div className="my-4 bg-stone-950 border border-stone-800 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-stone-400">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center text-[10px] font-bold text-stone-950">
                          H
                        </div>
                        <span className="font-semibold text-stone-200">hoplogger101</span>
                      </div>
                      <span className="text-[11px] text-stone-400">{checkin.venue}</span>
                    </div>

                    <div className="font-sans text-xs sm:text-sm text-stone-200 whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto pr-1">
                      {checkin.instagramPost?.caption || (
                        <span className="text-stone-500 italic">No Instagram caption generated yet.</span>
                      )}
                    </div>

                    <div className="flex items-center gap-4 pt-2 border-t border-stone-900 text-stone-400 text-xs">
                      <span className="flex items-center gap-1 hover:text-rose-400 cursor-pointer">
                        <Heart className="w-4 h-4" /> 148
                      </span>
                      <span className="flex items-center gap-1 hover:text-stone-200 cursor-pointer">
                        <MessageCircle className="w-4 h-4" /> 24
                      </span>
                      <span className="flex items-center gap-1 hover:text-stone-200 cursor-pointer ml-auto">
                        <Bookmark className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </div>

                {/* Instagram Actions */}
                <div className="pt-3 border-t border-stone-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => copyToClipboard(checkin.instagramPost?.caption || '', 'instagram')}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors flex items-center gap-1.5 border border-stone-800"
                  >
                    {copiedType === 'instagram' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Caption</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() =>
                      onPublishInstagram(
                        checkin.instagramPost?.caption || '',
                        checkin.photoUrl,
                        checkin.id
                      )
                    }
                    disabled={isPublishing || !checkin.instagramPost?.caption}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Post to Instagram</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
