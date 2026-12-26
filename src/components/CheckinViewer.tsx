import React, { useState, useEffect } from 'react';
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
  Award,
  UserCheck,
  Plus,
  Loader2,
  X,
  Lock,
  Unlock
} from 'lucide-react';
import { Checkin, POST_TONES, PostTone, PersonalityProfile } from '../types';

interface CheckinViewerProps {
  checkin: Checkin | null;
  defaultTone: PostTone;
  personalities: PersonalityProfile[];
  defaultPersonality: string;
  onRegenerateCopy: (checkin: Checkin, tone: PostTone, customToneNotes?: string, personality?: string) => Promise<void>;
  onResearchPersonality?: (name: string, sourceWork?: string, notes?: string) => Promise<PersonalityProfile | null>;
  onUpdateDraftText?: (checkinId: string, platform: 'bluesky' | 'instagram' | 'facebook', value: string) => void;
  onPublishBluesky: (text: string, checkinId: string, allowRepost?: boolean) => Promise<void>;
  onPublishInstagram: (caption: string, photoUrl: string | null, checkinId: string) => Promise<void>;
  onPublishFacebook: (text: string, photoUrl: string | null, checkinId: string) => Promise<void>;
  onVerifyPost?: (checkin: Checkin, platform: 'bluesky' | 'instagram' | 'facebook') => Promise<void>;
  facebookHandle?: string;
  isGenerating: boolean;
  isPublishing: boolean;
  isResearchingPersonality?: boolean;
}

export const CheckinViewer: React.FC<CheckinViewerProps> = ({
  checkin,
  defaultTone,
  personalities,
  defaultPersonality,
  onRegenerateCopy,
  onResearchPersonality,
  onUpdateDraftText,
  onPublishBluesky,
  onPublishInstagram,
  onPublishFacebook,
  onVerifyPost,
  facebookHandle = 'hoplogger101@gmail.com',
  isGenerating,
  isPublishing,
  isResearchingPersonality = false,
}) => {
  const [activePlatform, setActivePlatform] = useState<'all' | 'bluesky' | 'instagram' | 'facebook'>('all');
  const [selectedTone, setSelectedTone] = useState<PostTone>(checkin?.tone || defaultTone || 'vibrant');
  const [selectedPersonality, setSelectedPersonality] = useState<string>(checkin?.personality ?? defaultPersonality ?? 'none');
  const [customNotes, setCustomNotes] = useState<string>(checkin?.customToneNotes || '');
  const [blueskyDraft, setBlueskyDraft] = useState<string>(checkin?.blueskyPost?.text || '');
  const [instagramDraft, setInstagramDraft] = useState<string>(checkin?.instagramPost?.caption || '');
  const [facebookDraft, setFacebookDraft] = useState<string>(checkin?.facebookPost?.text || '');
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [confirmBlueskyRepost, setConfirmBlueskyRepost] = useState(false);
  const [showResearchExtras, setShowResearchExtras] = useState(false);
  const [researchName, setResearchName] = useState('');
  const [researchSource, setResearchSource] = useState('');
  const [researchNotes, setResearchNotes] = useState('');

  useEffect(() => {
    setSelectedTone(checkin?.tone || defaultTone || 'vibrant');
    setSelectedPersonality(checkin?.personality ?? defaultPersonality ?? 'none');
    setCustomNotes(checkin?.customToneNotes || '');
    setBlueskyDraft(checkin?.blueskyPost?.text || '');
    setInstagramDraft(checkin?.instagramPost?.caption || '');
    setFacebookDraft(checkin?.facebookPost?.text || '');
    setConfirmBlueskyRepost(false);
  }, [
    checkin?.id,
    checkin?.tone,
    checkin?.personality,
    checkin?.customToneNotes,
    checkin?.blueskyPost?.text,
    checkin?.instagramPost?.caption,
    checkin?.facebookPost?.text,
    defaultTone,
    defaultPersonality
  ]);

  if (!checkin) {
    return (
      <div className="bg-stone-900 border border-stone-800 rounded-xl p-10 text-center text-stone-400">
        <Beer className="w-10 h-10 mx-auto mb-3 text-stone-600" />
        <h3 className="text-base font-semibold text-stone-200">No Check-in Selected for This Period</h3>
        <p className="text-xs mt-1 max-w-md mx-auto">
          Pick an earlier Check From date above to pull Untappd check-ins into this window, then click Inspect or Generate Draft.
        </p>
      </div>
    );
  }

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const activeToneMeta = POST_TONES.find((t) => t.id === selectedTone) || POST_TONES[0];
  const activePersona = selectedPersonality && selectedPersonality !== 'none'
    ? personalities.find((p) => p.id === selectedPersonality) || null
    : null;
  const activePersonaLabel = activePersona
    ? (activePersona.sourceWork ? `${activePersona.name} (${activePersona.sourceWork})` : activePersona.name)
    : 'None';

  const handleResearchAndApply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedName = researchName.trim();
    if (!onResearchPersonality || !trimmedName || isResearchingPersonality) return;
    const created = await onResearchPersonality(trimmedName, researchSource.trim(), researchNotes.trim());
    if (created) {
      setSelectedPersonality(created.id);
      setShowResearchExtras(false);
      setResearchName('');
      setResearchSource('');
      setResearchNotes('');
      await onRegenerateCopy(checkin, selectedTone, customNotes, created.id);
    }
  };

  const blueskyChars = blueskyDraft.length;
  const blueskyMax = 300;
  const charPercentage = Math.min(100, Math.round((blueskyChars / blueskyMax) * 100));

  const isBlueskyPosted =
    checkin.blueskyPost?.status === 'published' ||
    Boolean(checkin.postedPlatforms?.includes('bluesky'));
  const isInstagramPosted =
    checkin.instagramPost?.status === 'published' ||
    Boolean(checkin.postedPlatforms?.includes('instagram'));
  const isFacebookPosted =
    checkin.facebookPost?.status === 'published' ||
    Boolean(checkin.postedPlatforms?.includes('facebook'));
  const postedPlatformLabels = [
    isBlueskyPosted ? 'Bluesky' : '',
    isInstagramPosted ? 'Instagram' : '',
    isFacebookPosted ? 'Facebook' : ''
  ].filter(Boolean);
  const isAnyPlatformPosted = postedPlatformLabels.length > 0 || Boolean(checkin.alreadyPosted);

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-stone-100 flex items-center gap-2">
              <span>Untappd Check-in & Social Post Transformation</span>
              <span className="text-xs font-mono font-normal text-amber-400">
                @{checkin.userHandle || 'Albiwan'}
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 mt-1">
              <span>Review ID: <strong className="font-mono text-stone-300">{checkin.id}</strong></span>
              <span aria-hidden="true">·</span>
              <span>{new Date(checkin.checkinDate).toLocaleDateString()}</span>
              <span aria-hidden="true">·</span>
              <span>Tone: <strong className="text-amber-400">{activeToneMeta.label}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Personality: <strong className={activePersona ? 'text-amber-300' : 'text-stone-300'}>{activePersonaLabel}</strong></span>
              <span aria-hidden="true">·</span>
              <span>{checkin.source || 'Untappd Feed'}</span>
            </div>
          </div>

          {/* Post Type / Tone Switcher */}
          <div className="flex flex-wrap items-center gap-1 bg-stone-900 border border-stone-800 p-1 rounded-lg text-xs">
            <span className="text-stone-400 text-[11px] px-2 flex items-center gap-1 whitespace-nowrap shrink-0">
              <Sliders className="w-3 h-3 text-amber-400" />
              <span>Tone:</span>
            </span>
            {POST_TONES.map((tone) => (
              <button
                key={tone.id}
                title={tone.description}
                onClick={() => {
                  setSelectedTone(tone.id);
                  onRegenerateCopy(checkin, tone.id, customNotes, selectedPersonality);
                }}
                disabled={isGenerating}
                className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
                  selectedTone === tone.id
                    ? 'bg-amber-400 text-stone-950 font-semibold'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                {tone.label}
              </button>
            ))}
          </div>
        </div>

        {/* Personality Selector & Style Direction Strip */}
        <div className="bg-stone-900/70 border border-stone-800 rounded-lg px-3 py-2.5 space-y-2.5">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="checkinPersonalitySelect" className="text-xs font-medium text-stone-300 flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Write As Personality:</span>
              </label>
              <select
                id="checkinPersonalitySelect"
                value={selectedPersonality || 'none'}
                disabled={isGenerating}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedPersonality(nextId);
                  onRegenerateCopy(checkin, selectedTone, customNotes, nextId);
                }}
                className="bg-stone-950 border border-stone-800 rounded-md px-2.5 py-1.5 text-xs font-semibold text-amber-300 focus:outline-none focus:border-amber-400 cursor-pointer disabled:opacity-60"
              >
                <option value="none" className="bg-stone-900 text-stone-200">
                  None (Standard First-Person Voice)
                </option>
                {personalities.map((p) => (
                  <option key={p.id} value={p.id} className="bg-stone-900 text-stone-100">
                    {p.sourceWork ? `${p.name} — ${p.sourceWork}` : p.name}
                  </option>
                ))}
              </select>

              {onResearchPersonality && (
                <form
                  onSubmit={handleResearchAndApply}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <input
                    id="newPersonalityInput"
                    type="text"
                    value={researchName}
                    onChange={(e) => setResearchName(e.target.value)}
                    maxLength={120}
                    disabled={isResearchingPersonality}
                    aria-label="New personality or character name to research"
                    placeholder="Define new personality (e.g. Basil Fawlty)"
                    className="w-56 sm:w-64 bg-stone-950 border border-stone-700 rounded-md px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResearchExtras((v) => !v)}
                    title="Add optional show/era or style notes"
                    aria-expanded={showResearchExtras}
                    className="px-2 py-1.5 rounded-md text-xs font-medium bg-stone-950 hover:bg-stone-800 text-stone-300 border border-stone-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {showResearchExtras ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-stone-400" />}
                  </button>
                  <button
                    type="submit"
                    disabled={isResearchingPersonality || !researchName.trim()}
                    title={!researchName.trim() ? 'Enter a new personality in the text box first' : `Research ${researchName.trim()} and apply to this check-in`}
                    className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isResearchingPersonality ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Researching...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Research Character</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRegenerateCopy(checkin, selectedTone, customNotes, selectedPersonality);
              }}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                maxLength={200}
                placeholder="Optional extra note (e.g. mention Friday night, sharper banter)..."
                className="flex-1 min-w-[200px] bg-stone-950 border border-stone-800 rounded-md px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={isGenerating}
                className="px-3 py-1.5 rounded-md text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? 'Writing...' : 'Apply Style'}
              </button>
            </form>
          </div>

          {activePersona && (
            <div className="bg-stone-950/80 border border-amber-500/25 rounded-md px-3 py-2 text-xs text-stone-300 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-amber-300">
                  Active Persona: {activePersonaLabel}
                </span>
                {activePersona.eraOrRole && (
                  <span className="text-[11px] text-stone-400">{activePersona.eraOrRole}</span>
                )}
              </div>
              <p className="text-[11px] text-stone-400 leading-relaxed">
                <strong className="text-stone-300">Style &amp; Sarcasm:</strong> {activePersona.sarcasmAndHumour}
              </p>
            </div>
          )}

          {showResearchExtras && onResearchPersonality && (
            <form
              onSubmit={handleResearchAndApply}
              className="bg-stone-950 border border-stone-800 rounded-md p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
            >
              <div className="sm:col-span-5">
                <label htmlFor="researchSourceInput" className="text-[11px] font-medium text-stone-300 block mb-1">
                  Show / Book / Era (optional)
                </label>
                <input
                  id="researchSourceInput"
                  type="text"
                  value={researchSource}
                  onChange={(e) => setResearchSource(e.target.value)}
                  placeholder="e.g. Fawlty Towers"
                  className="w-full bg-stone-900 border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="researchNotesInput" className="text-[11px] font-medium text-stone-300 block mb-1">
                  Style Focus (optional)
                </label>
                <input
                  id="researchNotesInput"
                  type="text"
                  value={researchNotes}
                  onChange={(e) => setResearchNotes(e.target.value)}
                  placeholder="e.g. dry sarcasm, pomposity"
                  className="w-full bg-stone-900 border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isResearchingPersonality || !researchName.trim()}
                  className="w-full px-3 py-1.5 rounded text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isResearchingPersonality ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Researching...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Research &amp; Apply</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {isAnyPlatformPosted && (
        <div className="bg-emerald-950/35 border border-emerald-800/60 rounded-xl px-4 py-3 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong className="text-emerald-100">Already posted to social media</strong>
              {postedPlatformLabels.length > 0 ? ` (${postedPlatformLabels.join(', ')})` : ''}. Duplicate posting is permanently blocked for this Untappd check-in.
            </span>
          </div>
          <span className="font-mono text-[11px] text-emerald-300">
            ID: {checkin.id}
          </span>
        </div>
      )}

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
              <span className="text-xs font-semibold tracking-wide text-amber-400">
                Untappd Check-in
              </span>
            </div>
            <a
              href={`https://untappd.com/user/${checkin.userHandle || 'Albiwan'}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-stone-400 hover:text-stone-200 flex items-center gap-1 transition-colors"
            >
              <span>View Profile</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Photo Slot or Text-Only Graphic */}
          {checkin.photoUrl ? (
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
          ) : (
            <div className="p-8 bg-gradient-to-b from-stone-900 via-stone-950 to-stone-950 border-b border-stone-800 flex flex-col justify-center items-center text-center space-y-2.5">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Beer className="w-6 h-6" />
              </div>
              <span className="text-xs font-bold text-stone-200">
                Text-Only Check-in (No Photo Attached)
              </span>
              <p className="text-[11px] text-stone-400 max-w-xs">
                No artificial image created as requested. This review is published as a clean text post on Bluesky & Facebook.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs font-mono text-amber-400 bg-stone-900 px-2 py-0.5 rounded border border-stone-800">
                  {checkin.style} · ABV {checkin.abv}
                </span>
                <div className="flex items-center gap-1 bg-stone-900 text-amber-400 px-2 py-0.5 rounded border border-stone-800 text-xs font-bold font-mono">
                  <Star className="w-3 h-3 fill-current" />
                  <span>{checkin.rating.toFixed(2)} / 5</span>
                </div>
              </div>
            </div>
          )}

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
                {checkin.venueLocation && (
                  <span className="block text-[11px] text-stone-400 mt-0.5">
                    {checkin.venueLocation}
                  </span>
                )}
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
          <div className="bg-stone-900 border border-stone-800 p-1.5 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                onClick={() => setActivePlatform('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePlatform === 'all'
                    ? 'bg-amber-400 text-stone-950'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                All Platforms (3)
              </button>
              <button
                onClick={() => setActivePlatform('bluesky')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activePlatform === 'bluesky'
                    ? 'bg-blue-500 text-white'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                <span>Bluesky</span>
                <span className="text-[10px] bg-blue-600/60 px-1 py-0.2 rounded font-mono tabular-nums">
                  {blueskyChars}/300
                </span>
              </button>
              <button
                onClick={() => setActivePlatform('instagram')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activePlatform === 'instagram'
                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                <span>Instagram</span>
              </button>
              <button
                onClick={() => setActivePlatform('facebook')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activePlatform === 'facebook'
                    ? 'bg-sky-600 text-white'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                }`}
              >
                <span>Facebook</span>
              </button>
            </div>

            <button
              onClick={() => onRegenerateCopy(checkin, selectedTone, customNotes, selectedPersonality)}
              disabled={isGenerating}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-amber-300 hover:text-amber-200 hover:bg-stone-800 transition-colors flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Generating...' : blueskyDraft ? 'Regenerate Drafts (Stage 2)' : 'Generate Drafts (Stage 2)'}</span>
            </button>
          </div>

          {/* Social Posts Display Container */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            {/* 1. Bluesky Post Box */}
            {(activePlatform === 'all' || activePlatform === 'bluesky') && (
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
                        <span className="text-[11px] text-stone-400">
                          {checkin.blueskyPost?.status === 'published'
                            ? checkin.blueskyPost?.verified
                              ? 'Published & verified live on Bluesky'
                              : 'Published to Bluesky'
                            : blueskyDraft
                            ? 'Stage 2 Draft · Edit or review before posting'
                            : 'Run Stage 2 to generate draft'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {checkin.photoUrl && (
                        <span className="text-[11px] font-mono text-emerald-400">
                          With photo
                        </span>
                      )}
                      <span
                        className={`text-[11px] font-mono tabular-nums font-semibold ${
                          blueskyChars > 300 ? 'text-rose-400' : 'text-stone-300'
                        }`}
                      >
                        {blueskyChars} / 300 chars
                      </span>
                    </div>
                  </div>

                  {/* Editable Bluesky Draft Content */}
                  <textarea
                    rows={5}
                    value={blueskyDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBlueskyDraft(val);
                      onUpdateDraftText?.(checkin.id, 'bluesky', val);
                    }}
                    placeholder="Run Stage 2 (Generate Drafts) to create Bluesky copy for review..."
                    aria-label="Bluesky post draft text"
                    className="w-full mt-4 mb-3 bg-stone-950 border border-stone-800 focus:border-blue-400 focus:outline-none rounded-lg p-3.5 font-sans text-sm text-stone-200 placeholder-stone-500 leading-relaxed resize-y"
                  />

                  {checkin.blueskyPost?.breweryMention?.handle && (
                    <div className="mb-3 px-3 py-1.5 rounded-lg border border-blue-500/20 bg-blue-500/5 text-[11px] text-blue-200 flex items-center justify-between gap-2">
                      <span className="truncate">
                        Brewery tagged:{' '}
                        <a
                          href={checkin.blueskyPost.breweryMention.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-blue-300 hover:text-blue-200 underline decoration-blue-400/40"
                        >
                          @{checkin.blueskyPost.breweryMention.handle}
                        </a>
                      </span>
                      <span className="text-blue-300/70 shrink-0">
                        {checkin.blueskyPost.breweryMention.confidence === 'high' ? 'Verified match' : 'Likely match'}
                      </span>
                    </div>
                  )}

                  {/* Attached Check-in Image Preview for Bluesky */}
                  {checkin.photoUrl && (
                    <div className="mb-3 rounded-lg overflow-hidden border border-stone-800 bg-stone-950">
                      <img
                        src={checkin.photoUrl}
                        alt={`${checkin.beerName} attached for Bluesky`}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-52 object-cover"
                      />
                      <div className="px-3 py-1.5 text-[11px] text-stone-400 flex items-center justify-between border-t border-stone-800">
                        <span>Untappd photo attached for Bluesky upload</span>
                        {checkin.blueskyPost?.hasImage && (
                          <span className="text-emerald-400 font-medium">Uploaded</span>
                        )}
                      </div>
                    </div>
                  )}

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
                <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => copyToClipboard(blueskyDraft, 'bluesky')}
                      disabled={!blueskyDraft}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors flex items-center gap-1.5 border border-stone-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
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

                    {checkin.blueskyPost?.uri && onVerifyPost && (
                      <button
                        type="button"
                        onClick={() => onVerifyPost(checkin, 'bluesky')}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-blue-300 hover:text-blue-200 hover:bg-stone-800 transition-colors border border-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Check Live
                      </button>
                    )}

                    {checkin.blueskyPost?.postUrl && (
                      <a
                        href={checkin.blueskyPost.postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>View Post</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isBlueskyPosted && !confirmBlueskyRepost && (
                      <button
                        type="button"
                        onClick={() => setConfirmBlueskyRepost(true)}
                        disabled={isPublishing || !blueskyDraft.trim() || blueskyChars > 300}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-amber-300 hover:text-amber-200 hover:bg-amber-950/50 border border-amber-800/70 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Override &amp; Repost</span>
                      </button>
                    )}

                    {!confirmBlueskyRepost && (
                      <button
                        onClick={() => onPublishBluesky(blueskyDraft, checkin.id, false)}
                        disabled={isPublishing || !blueskyDraft.trim() || isBlueskyPosted}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 ${
                          isBlueskyPosted
                            ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/70 cursor-not-allowed'
                            : 'bg-blue-500 hover:bg-blue-400 active:bg-blue-600 text-white disabled:opacity-50 cursor-pointer'
                        }`}
                      >
                        {isBlueskyPosted ? <Lock className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                        <span>{isBlueskyPosted ? 'Already Posted · Locked' : 'Post to Bluesky (Stage 3)'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline One-Time Repost Override Confirmation */}
                {isBlueskyPosted && confirmBlueskyRepost && (
                  <div className="mt-3 p-3 rounded-lg bg-amber-950/40 border border-amber-700/60 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <span className="text-amber-200">
                      This check-in is already live on Bluesky. Submit this draft as a new post?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmBlueskyRepost(false)}
                        disabled={isPublishing}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-stone-300 hover:text-white bg-stone-900 border border-stone-700 cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onPublishBluesky(blueskyDraft, checkin.id, true);
                          setConfirmBlueskyRepost(false);
                        }}
                        disabled={isPublishing || !blueskyDraft.trim() || blueskyChars > 300}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{isPublishing ? 'Posting...' : 'Confirm & Repost'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. Instagram Post Box */}
            {(activePlatform === 'all' || activePlatform === 'instagram') && (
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
                        <span className="text-[11px] text-stone-400">
                          {!checkin.photoUrl
                            ? 'No photo · Skipped'
                            : checkin.instagramPost?.status === 'published'
                            ? checkin.instagramPost?.verified
                              ? 'Published & verified live on Instagram'
                              : 'Published to Instagram'
                            : checkin.instagramPost?.status === 'failed'
                            ? 'Not published · Graph API setup required'
                            : instagramDraft
                            ? 'Stage 2 Draft · Edit or review before posting'
                            : 'Run Stage 2 to generate draft'}
                        </span>
                      </div>
                    </div>

                    <span className="text-[11px] font-mono text-stone-400">
                      {checkin.photoUrl ? 'Photo + Caption' : 'Text-only check-in'}
                    </span>
                  </div>

                  {/* Instagram Post Mockup / Editable Draft */}
                  {!checkin.photoUrl ? (
                    <div className="my-4 bg-stone-950 border border-stone-800/80 rounded-lg p-5 text-center space-y-2">
                      <span className="text-xs font-semibold text-amber-400 block">
                        Instagram Post Skipped (No Photo)
                      </span>
                      <p className="text-xs text-stone-400 leading-relaxed max-w-sm mx-auto">
                        This Untappd review has no photo attached. As requested, no artificial image was generated, and Instagram broadcasting was skipped. Bluesky text posting remains active!
                      </p>
                    </div>
                  ) : (
                    <div className="my-4 bg-stone-950 border border-stone-800 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs text-stone-400">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center text-[10px] font-bold text-stone-950">
                            H
                          </div>
                          <span className="font-semibold text-stone-200">hoplogger101</span>
                        </div>
                        <span className="text-[11px] text-stone-400 truncate max-w-[180px]">{checkin.venue}</span>
                      </div>

                      {/* Actual Check-in Picture Inside Instagram Post Preview */}
                      <div className="rounded-lg overflow-hidden border border-stone-800 bg-stone-900">
                        <img
                          src={checkin.photoUrl}
                          alt={`${checkin.beerName} Instagram photo`}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-64 object-cover"
                        />
                      </div>

                      <textarea
                        rows={5}
                        value={instagramDraft}
                        onChange={(e) => {
                          const val = e.target.value;
                          setInstagramDraft(val);
                          onUpdateDraftText?.(checkin.id, 'instagram', val);
                        }}
                        placeholder="Run Stage 2 (Generate Drafts) to create Instagram caption for review..."
                        aria-label="Instagram caption draft text"
                        className="w-full bg-stone-900/60 border border-stone-800 focus:border-pink-400 focus:outline-none rounded-md p-3 font-sans text-xs sm:text-sm text-stone-200 placeholder-stone-500 leading-relaxed resize-y"
                      />

                      {checkin.instagramPost?.status === 'failed' && checkin.instagramPost?.message && (
                        <div className="text-xs text-rose-200 bg-rose-950/40 border border-rose-800/60 rounded-md p-2.5 leading-relaxed">
                          {checkin.instagramPost.message}
                        </div>
                      )}

                      <div className="flex items-center gap-4 pt-2 border-t border-stone-900 text-stone-400 text-xs">
                        <span className="flex items-center gap-1">
                          <Heart className="w-4 h-4" />
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-4 h-4" />
                        </span>
                        <span className="font-mono tabular-nums text-[11px] ml-auto">
                          {instagramDraft.length} chars
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Instagram Actions */}
                <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => copyToClipboard(instagramDraft, 'instagram')}
                      disabled={!instagramDraft}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors flex items-center gap-1.5 border border-stone-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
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

                    {(checkin.instagramPost?.mediaId || checkin.instagramPost?.permalink) && onVerifyPost && (
                      <button
                        type="button"
                        onClick={() => onVerifyPost(checkin, 'instagram')}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-pink-300 hover:text-pink-200 hover:bg-stone-800 transition-colors border border-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Check Live
                      </button>
                    )}

                    {checkin.instagramPost?.permalink && (
                      <a
                        href={checkin.instagramPost.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>View Post</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <button
                    onClick={() =>
                      onPublishInstagram(
                        instagramDraft,
                        checkin.photoUrl,
                        checkin.id
                      )
                    }
                    disabled={isPublishing || !checkin.photoUrl || !instagramDraft.trim() || isInstagramPosted}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 ${
                      isInstagramPosted
                        ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/70 cursor-not-allowed'
                        : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
                    }`}
                    title={
                      isInstagramPosted
                        ? 'Already posted to Instagram — duplicate blocked'
                        : !checkin.photoUrl
                        ? 'Skipped: No photo attached'
                        : 'Post to Instagram'
                    }
                  >
                    {isInstagramPosted ? <Lock className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    <span>
                      {isInstagramPosted
                        ? 'Already Posted · Locked'
                        : !checkin.photoUrl
                        ? 'Skipped (No Photo)'
                        : 'Post to Instagram (Stage 4)'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* 3. Facebook Post Box */}
            {(activePlatform === 'all' || activePlatform === 'facebook') && (
              <div className="md:col-span-2 bg-stone-900 border border-stone-800 rounded-xl p-5 flex flex-col justify-between shadow-sm">
                <div>
                  {/* Platform Brand Lockup */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold text-xs">
                        f
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-stone-100 flex items-center gap-1.5">
                          <span>Facebook Post</span>
                          <span className="text-[10px] text-sky-400 font-mono font-normal">
                            {facebookHandle}
                          </span>
                        </h4>
                        <span className="text-[11px] text-stone-400">
                          {checkin.facebookPost?.status === 'published'
                            ? checkin.facebookPost?.verified
                              ? 'Published & verified live on Facebook'
                              : 'Published to Facebook'
                            : checkin.facebookPost?.status === 'failed'
                            ? 'Not published · Graph API Page token required'
                            : facebookDraft
                            ? 'Stage 2 Draft · Edit or review before posting'
                            : 'Run Stage 2 to generate draft'}
                        </span>
                      </div>
                    </div>

                    <span className="text-[11px] font-mono tabular-nums text-stone-400">
                      {checkin.photoUrl ? 'Photo + Post' : 'Text-only post'} · {facebookDraft.length} chars
                    </span>
                  </div>

                  {/* Facebook Post Card Content */}
                  <div className="my-4 bg-stone-950 border border-stone-800 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-stone-400">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-sky-600 flex items-center justify-center text-[11px] font-bold text-white">
                          H
                        </div>
                        <div>
                          <span className="font-semibold text-stone-200 block leading-tight">Hoplogger</span>
                          <span className="text-[10px] text-stone-400">{checkin.venue}{checkin.venueLocation ? ` · ${checkin.venueLocation}` : ''}</span>
                        </div>
                      </div>
                      <span className="text-[11px] text-stone-400">{facebookHandle}</span>
                    </div>

                    <textarea
                      rows={4}
                      value={facebookDraft}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFacebookDraft(val);
                        onUpdateDraftText?.(checkin.id, 'facebook', val);
                      }}
                      placeholder="Run Stage 2 (Generate Drafts) to create natural-language Facebook copy for review..."
                      aria-label="Facebook post draft text"
                      className="w-full bg-stone-900/60 border border-stone-800 focus:border-sky-400 focus:outline-none rounded-md p-3 font-sans text-xs sm:text-sm text-stone-200 placeholder-stone-500 leading-relaxed resize-y"
                    />

                    {checkin.photoUrl ? (
                      <div className="rounded-lg overflow-hidden border border-stone-800 bg-stone-900">
                        <img
                          src={checkin.photoUrl}
                          alt={`${checkin.beerName} attached for Facebook`}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-64 object-cover"
                        />
                        <div className="px-3 py-1.5 text-[11px] text-stone-400 flex items-center justify-between border-t border-stone-800">
                          <span>Untappd photo attached for Facebook upload</span>
                          {checkin.facebookPost?.hasImage && (
                            <span className="text-emerald-400 font-medium">Uploaded</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-stone-400">
                        Text-only post (no Untappd photo attached; no artificial picture created).
                      </p>
                    )}

                    {checkin.facebookPost?.status === 'failed' && checkin.facebookPost?.message && (
                      <div className="text-xs text-rose-200 bg-rose-950/40 border border-rose-800/60 rounded-md p-2.5 leading-relaxed">
                        {checkin.facebookPost.message}
                      </div>
                    )}
                  </div>
                </div>

                {/* Facebook Actions */}
                <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => copyToClipboard(facebookDraft, 'facebook')}
                      disabled={!facebookDraft}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors flex items-center gap-1.5 border border-stone-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedType === 'facebook' ? (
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

                    {(checkin.facebookPost?.postId || checkin.facebookPost?.permalink) && onVerifyPost && (
                      <button
                        type="button"
                        onClick={() => onVerifyPost(checkin, 'facebook')}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-sky-300 hover:text-sky-200 hover:bg-stone-800 transition-colors border border-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Check Live
                      </button>
                    )}

                    {checkin.facebookPost?.permalink && (
                      <a
                        href={checkin.facebookPost.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>View Post</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <button
                    onClick={() =>
                      onPublishFacebook(
                        facebookDraft,
                        checkin.photoUrl,
                        checkin.id
                      )
                    }
                    disabled={isPublishing || !facebookDraft.trim() || isFacebookPosted}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 ${
                      isFacebookPosted
                        ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/70 cursor-not-allowed'
                        : 'bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
                    }`}
                    title={
                      isFacebookPosted
                        ? 'Already posted to Facebook — duplicate blocked'
                        : 'Post to Facebook'
                    }
                  >
                    {isFacebookPosted ? <Lock className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    <span>
                      {isFacebookPosted
                        ? 'Already Posted · Locked'
                        : 'Post to Facebook (Stage 5)'}
                    </span>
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
