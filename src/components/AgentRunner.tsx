import React from 'react';
import { Play, Loader2, Sparkles, Clock, CheckCircle2, ShieldCheck, Plus, Radio, Sliders, Calendar, X, UserCheck } from 'lucide-react';
import { AppCredentials, Checkin, POST_TONES, PostTone, PersonalityProfile } from '../types';

interface AgentRunnerProps {
  isRunning: boolean;
  activeStep: number; // 0 = idle, 1 = untappd, 2 = gemini, 3 = bluesky, 4 = instagram, 5 = facebook
  onRunAgent: () => void;
  onRunStageScrape: () => void;
  onRunStageGenerate: () => void;
  onRunStageBluesky: () => void;
  onRunStageInstagram: () => void;
  onRunStageFacebook: () => void;
  isPullingStage: boolean;
  isGeneratingStage: boolean;
  isPublishingStage: boolean;
  selectedCheckin: Checkin | null;
  pulledCount: number;
  credentials: AppCredentials | null;
  defaultTone: PostTone;
  onChangeDefaultTone: (tone: PostTone) => void;
  personalities: PersonalityProfile[];
  defaultPersonality: string;
  onChangeDefaultPersonality: (personalityId: string) => void;
  checkFromDate: string | null;
  onChangeCheckFromDate: (date: string | null) => void;
  onTogglePolling: () => void;
  onOpenNewCheckinModal: () => void;
  onOpenCredentials: () => void;
  stats: {
    totalCheckins: number;
    blueskyPosts: number;
    instagramPosts: number;
    facebookPosts: number;
  };
}

export const AgentRunner: React.FC<AgentRunnerProps> = ({
  isRunning,
  activeStep,
  onRunAgent,
  onRunStageScrape,
  onRunStageGenerate,
  onRunStageBluesky,
  onRunStageInstagram,
  onRunStageFacebook,
  isPullingStage,
  isGeneratingStage,
  isPublishingStage,
  selectedCheckin,
  pulledCount,
  credentials,
  defaultTone,
  onChangeDefaultTone,
  personalities,
  defaultPersonality,
  onChangeDefaultPersonality,
  checkFromDate,
  onChangeCheckFromDate,
  onTogglePolling,
  onOpenNewCheckinModal,
  onOpenCredentials,
  stats,
}) => {
  const isPollingActive = credentials?.polling?.active ?? true;
  const interval = credentials?.polling?.intervalMinutes ?? 30;
  const untappdUser = credentials?.untappd?.username || 'Albiwan';
  const blueskyId = credentials?.bluesky?.identifier || 'hoplogger.bsky.social';
  const instaId = credentials?.instagram?.username || 'hoplogger101@gmail.com';
  const fbId = credentials?.facebook?.username || 'hoplogger101@gmail.com';
  const now = new Date();
  const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const hasBlueskyDraft = Boolean(selectedCheckin?.blueskyPost?.text?.trim());
  const hasInstaDraft = Boolean(selectedCheckin?.photoUrl && selectedCheckin?.instagramPost?.caption?.trim());
  const hasFacebookDraft = Boolean(selectedCheckin?.facebookPost?.text?.trim());
  const isBlueskyPublished =
    selectedCheckin?.blueskyPost?.status === 'published' ||
    Boolean(selectedCheckin?.postedPlatforms?.includes('bluesky'));
  const isInstaPublished =
    selectedCheckin?.instagramPost?.status === 'published' ||
    Boolean(selectedCheckin?.postedPlatforms?.includes('instagram'));
  const isFacebookPublished =
    selectedCheckin?.facebookPost?.status === 'published' ||
    Boolean(selectedCheckin?.postedPlatforms?.includes('facebook'));

  const stages = [
    {
      num: 1,
      label: 'Pull Untappd',
      desc: checkFromDate ? `${checkFromDate} to today (${pulledCount})` : `Today / yesterday (${pulledCount})`,
      actionLabel: isPullingStage ? 'Pulling...' : 'Run Stage 1',
      onAction: onRunStageScrape,
      busy: isPullingStage,
      disabled: isRunning || isPullingStage,
      completed: pulledCount > 0,
    },
    {
      num: 2,
      label: 'Generate Drafts',
      desc: selectedCheckin ? selectedCheckin.beerName : 'Select a check-in first',
      actionLabel: isGeneratingStage ? 'Writing...' : 'Run Stage 2',
      onAction: onRunStageGenerate,
      busy: isGeneratingStage,
      disabled: isRunning || isGeneratingStage || !selectedCheckin,
      completed: hasBlueskyDraft,
    },
    {
      num: 3,
      label: 'Post Bluesky',
      desc: isBlueskyPublished
        ? selectedCheckin?.blueskyPost?.hasImage
          ? 'Published with photo'
          : 'Published to Bluesky'
        : hasBlueskyDraft
        ? selectedCheckin?.photoUrl
          ? 'Draft + photo ready'
          : 'Draft ready to post'
        : 'Needs Stage 2 draft',
      actionLabel: isPublishingStage ? 'Posting...' : isBlueskyPublished ? 'Already Posted' : 'Run Stage 3',
      onAction: onRunStageBluesky,
      busy: isPublishingStage,
      disabled: isRunning || isPublishingStage || !hasBlueskyDraft || isBlueskyPublished,
      completed: isBlueskyPublished,
    },
    {
      num: 4,
      label: 'Post Instagram',
      desc: !selectedCheckin
        ? 'Select a check-in first'
        : !selectedCheckin.photoUrl
        ? 'No photo (will skip)'
        : isInstaPublished
        ? selectedCheckin.instagramPost?.verified
          ? 'Published & verified'
          : 'Published to Instagram'
        : selectedCheckin.instagramPost?.status === 'failed'
        ? 'Needs Graph API token'
        : hasInstaDraft
        ? 'Photo + caption ready'
        : 'Needs Stage 2 draft',
      actionLabel: isPublishingStage ? 'Posting...' : isInstaPublished ? 'Already Posted' : !selectedCheckin?.photoUrl ? 'No Photo' : 'Run Stage 4',
      onAction: onRunStageInstagram,
      busy: isPublishingStage,
      disabled: isRunning || isPublishingStage || !hasInstaDraft || isInstaPublished,
      completed: isInstaPublished,
    },
    {
      num: 5,
      label: 'Post Facebook',
      desc: !selectedCheckin
        ? 'Select a check-in first'
        : isFacebookPublished
        ? selectedCheckin.facebookPost?.hasImage
          ? 'Published with photo'
          : 'Published to Facebook'
        : selectedCheckin.facebookPost?.status === 'failed'
        ? 'Needs FB Page token'
        : hasFacebookDraft
        ? selectedCheckin.photoUrl
          ? 'Draft + photo ready'
          : 'Text draft ready'
        : 'Needs Stage 2 draft',
      actionLabel: isPublishingStage ? 'Posting...' : isFacebookPublished ? 'Already Posted' : 'Run Stage 5',
      onAction: onRunStageFacebook,
      busy: isPublishingStage,
      disabled: isRunning || isPublishingStage || !hasFacebookDraft || isFacebookPublished,
      completed: isFacebookPublished,
    },
  ];

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-sm text-stone-100">
      {/* Top Meta Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-400">
          <span className="flex items-center gap-1.5 text-stone-300 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Credentials: <code className="text-amber-400 bg-stone-950 px-1 py-0.5 rounded font-mono">data/credentials.json</code></span>
          </span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>Untappd: <strong className="text-stone-200">@{untappdUser}</strong></span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>Bluesky: <strong className="text-stone-200">{blueskyId}</strong></span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>Instagram: <strong className="text-stone-200">{instaId}</strong></span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>Facebook: <strong className="text-stone-200">{fbId}</strong></span>
        </div>

        {/* Tone, Schedule Date Picker & Polling Controls */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 bg-stone-950 px-2.5 py-1.5 rounded-lg border border-stone-800 whitespace-nowrap shrink-0">
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-stone-400">Post Tone:</span>
            <select
              value={defaultTone}
              onChange={(e) => onChangeDefaultTone(e.target.value as PostTone)}
              aria-label="Default social media post tone"
              className="bg-transparent text-amber-400 font-semibold focus:outline-none cursor-pointer"
            >
              {POST_TONES.map((t) => (
                <option key={t.id} value={t.id} className="bg-stone-900 text-stone-100">
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 bg-stone-950 px-2.5 py-1.5 rounded-lg border border-stone-800 whitespace-nowrap shrink-0">
            <UserCheck className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-stone-400">Personality:</span>
            <select
              value={defaultPersonality || 'none'}
              onChange={(e) => onChangeDefaultPersonality(e.target.value)}
              aria-label="Default writing personality"
              className="bg-transparent text-amber-400 font-semibold focus:outline-none cursor-pointer max-w-[200px]"
            >
              <option value="none" className="bg-stone-900 text-stone-100">
                None
              </option>
              {personalities.map((p) => (
                <option key={p.id} value={p.id} className="bg-stone-900 text-stone-100">
                  {p.sourceWork ? `${p.name} (${p.sourceWork})` : p.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-1.5 bg-stone-950 px-2.5 py-1.5 rounded-lg border border-stone-800 whitespace-nowrap shrink-0">
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <label htmlFor="toolbarCheckFromDate" className="text-stone-400 cursor-pointer">
              Check From:
            </label>
            <input
              id="toolbarCheckFromDate"
              type="date"
              max={todayYmd}
              value={checkFromDate || ''}
              onChange={(e) => onChangeCheckFromDate(e.target.value ? e.target.value : null)}
              aria-label="Check Untappd check-ins from date"
              title={
                checkFromDate
                  ? `Searching check-ins from today back to ${checkFromDate}`
                  : 'Default: searches today and yesterday only. Pick a date to look back further.'
              }
              className="bg-transparent text-amber-400 font-semibold font-mono text-xs focus:outline-none cursor-pointer [color-scheme:dark]"
            />
            {checkFromDate ? (
              <button
                type="button"
                onClick={() => onChangeCheckFromDate(null)}
                title="Reset to default (today or yesterday)"
                aria-label="Reset check-from date to default"
                className="p-0.5 text-stone-400 hover:text-stone-200 rounded transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            ) : (
              <span className="text-[11px] text-stone-500 font-normal">(1d)</span>
            )}
          </div>

          <div className="flex items-center gap-2 bg-stone-950 px-2.5 py-1.5 rounded-lg border border-stone-800">
            <Radio className={`w-3.5 h-3.5 ${isPollingActive ? 'text-emerald-400' : 'text-stone-500'}`} />
            <span className="text-stone-300 font-medium">
              Auto-Polling: <strong className="tabular-nums font-mono text-amber-400">{interval}m</strong>
            </span>
            <button
              onClick={onTogglePolling}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isPollingActive
                  ? 'bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900/80 border border-emerald-800/60'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {isPollingActive ? 'Active' : 'Paused'}
            </button>
          </div>

          <button
            onClick={onOpenNewCheckinModal}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center gap-1.5 transition-colors border border-stone-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Test Check-in</span>
          </button>
        </div>
      </div>

      {/* Main Agent Action Area */}
      <div className="pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Primary CTA & Explanation */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Loop & Scheduler</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Untappd to Social Publisher
          </h2>
          <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
            Run each stage separately to pull @{untappdUser}'s check-ins{' '}
            {checkFromDate ? (
              <>
                from today back to <strong className="text-stone-200 font-mono">{checkFromDate}</strong>
              </>
            ) : (
              'from today or yesterday'
            )}
            , review and edit drafts before posting, or trigger the full loop automatically.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={onRunAgent}
              disabled={isRunning}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-stone-950 transition-all flex items-center gap-2 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-stone-950" />
                  <span>Running Full Loop...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current text-stone-950" />
                  <span>Run Full Loop</span>
                </>
              )}
            </button>

            <button
              onClick={onOpenCredentials}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors border border-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Configure Settings
            </button>
          </div>
        </div>

        {/* Right: Individual Runnable Pipeline Stages */}
        <div className="lg:col-span-8 bg-stone-950 border border-stone-800/80 rounded-xl p-4">
          <div className="text-xs font-medium text-stone-400 pb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-stone-400" />
              <span>Individual Pipeline Stages</span>
            </span>
            <span className="font-mono tabular-nums text-stone-400 text-[11px]">
              {isRunning ? `Full loop · Stage ${activeStep} of 5` : 'Click any stage to run independently'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {stages.map((st) => {
              const isCurrent = (isRunning && activeStep === st.num) || st.busy;
              const isPast = isRunning ? activeStep > st.num : st.completed;

              return (
                <div
                  key={st.num}
                  className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 transition-colors ${
                    isCurrent
                      ? 'bg-amber-500/10 border-amber-500/50'
                      : isPast
                      ? 'bg-emerald-950/15 border-emerald-800/40'
                      : 'bg-stone-900/60 border-stone-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between pb-1.5">
                      <span className="text-[11px] font-mono tabular-nums font-semibold text-stone-400">
                        0{st.num}
                      </span>
                      {isCurrent ? (
                        <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                      ) : isPast ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <span className="text-[10px] text-stone-500 font-mono">Ready</span>
                      )}
                    </div>
                    <h4 className="text-xs font-semibold text-stone-100 truncate">
                      {st.label}
                    </h4>
                    <p className="text-[11px] text-stone-400 truncate pt-0.5" title={st.desc}>
                      {st.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={st.onAction}
                    disabled={st.disabled}
                    className={`w-full px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      st.num === 1
                        ? 'bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700'
                        : 'bg-stone-950 hover:bg-stone-800 text-stone-200 border border-stone-800'
                    }`}
                  >
                    {st.actionLabel}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Quick Metrics Bar */}
          <div className="mt-3 pt-3 border-t border-stone-900 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div>
              <span className="text-stone-400 text-[11px] block">Check-ins Synced</span>
              <span className="text-stone-100 font-bold font-mono tabular-nums text-sm">{stats.totalCheckins}</span>
            </div>
            <div>
              <span className="text-stone-400 text-[11px] block">Bluesky Posts</span>
              <span className="text-stone-100 font-bold font-mono tabular-nums text-sm">{stats.blueskyPosts}</span>
            </div>
            <div>
              <span className="text-stone-400 text-[11px] block">Instagram Posts</span>
              <span className="text-stone-100 font-bold font-mono tabular-nums text-sm">{stats.instagramPosts}</span>
            </div>
            <div>
              <span className="text-stone-400 text-[11px] block">Facebook Posts</span>
              <span className="text-stone-100 font-bold font-mono tabular-nums text-sm">{stats.facebookPosts}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

