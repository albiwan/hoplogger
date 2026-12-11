import React from 'react';
import { Play, Loader2, Sparkles, Clock, CheckCircle2, ShieldCheck, Plus, Radio, Sliders } from 'lucide-react';
import { AppCredentials, POST_TONES, PostTone } from '../types';

interface AgentRunnerProps {
  isRunning: boolean;
  activeStep: number; // 0 = idle, 1 = untappd, 2 = gemini, 3 = bluesky, 4 = instagram, 5 = done
  onRunAgent: () => void;
  credentials: AppCredentials | null;
  defaultTone: PostTone;
  onChangeDefaultTone: (tone: PostTone) => void;
  onTogglePolling: () => void;
  onOpenNewCheckinModal: () => void;
  onOpenCredentials: () => void;
  stats: {
    totalCheckins: number;
    blueskyPosts: number;
    instagramPosts: number;
  };
}

export const AgentRunner: React.FC<AgentRunnerProps> = ({
  isRunning,
  activeStep,
  onRunAgent,
  credentials,
  defaultTone,
  onChangeDefaultTone,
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

  const steps = [
    { num: 1, label: 'Scrape Untappd', desc: `@${untappdUser} check-in & photo` },
    { num: 2, label: 'Gemini AI Copy', desc: 'Craft natural social posts' },
    { num: 3, label: 'Bluesky Publish', desc: 'ATProto record post' },
    { num: 4, label: 'Instagram Publish', desc: 'Media & caption broadcast' },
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
        </div>

        {/* Tone & Polling Scheduler Controls */}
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

          <div className="flex items-center gap-2 bg-stone-950 px-2.5 py-1.5 rounded-lg border border-stone-800">
            <Radio className={`w-3.5 h-3.5 ${isPollingActive ? 'text-emerald-400 animate-pulse' : 'text-stone-500'}`} />
            <span className="text-stone-300 font-medium">
              Auto-Polling: <strong className="tabular-nums font-mono text-amber-400">{interval}m</strong>
            </span>
            <button
              onClick={onTogglePolling}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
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
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center gap-1.5 transition-colors border border-stone-700"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Test Check-in</span>
          </button>
        </div>
      </div>

      {/* Main Agent Action Area */}
      <div className="pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Primary CTA & Explanation */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Automated Social Agent Loop</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Untappd to Social Publisher
          </h2>
          <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
            Polls Albiwan's Untappd review feed, extracts beer, venue, star rating & photo, converts them into vibrant social copy via Gemini AI, and posts straight to Bluesky & Instagram.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={onRunAgent}
              disabled={isRunning}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-stone-950 transition-all flex items-center gap-2.5 shadow-md disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-stone-950" />
                  <span>Agent Executing Loop...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current text-stone-950" />
                  <span>Execute Full Agent Loop</span>
                </>
              )}
            </button>

            <button
              onClick={onOpenCredentials}
              className="px-3 py-2 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors border border-stone-800"
            >
              Configure Credentials
            </button>
          </div>
        </div>

        {/* Right: Step-by-Step Visual Pipeline */}
        <div className="lg:col-span-7 bg-stone-950 border border-stone-800/80 rounded-xl p-4">
          <div className="text-xs font-medium text-stone-400 pb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-stone-400" />
              <span>Pipeline Stages</span>
            </span>
            <span className="font-mono text-stone-500 text-[11px]">
              {isRunning ? `Step ${activeStep} of 4` : 'Ready for trigger'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {steps.map((st) => {
              const isCurrent = isRunning && activeStep === st.num;
              const isPast = isRunning ? activeStep > st.num : false;

              return (
                <div
                  key={st.num}
                  className={`p-3 rounded-lg border transition-all ${
                    isCurrent
                      ? 'bg-amber-500/10 border-amber-500/50 shadow-sm'
                      : isPast
                      ? 'bg-emerald-950/20 border-emerald-800/50'
                      : 'bg-stone-900/60 border-stone-800'
                  }`}
                >
                  <div className="flex items-center justify-between pb-1.5">
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">
                      0{st.num}
                    </span>
                    {isCurrent ? (
                      <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                    ) : isPast ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-stone-700" />
                    )}
                  </div>
                  <h4 className="text-xs font-semibold text-stone-200 truncate">
                    {st.label}
                  </h4>
                  <p className="text-[11px] text-stone-400 truncate pt-0.5">
                    {st.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Quick Metrics Bar */}
          <div className="mt-3 pt-3 border-t border-stone-900 grid grid-cols-3 gap-2 text-center text-xs">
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
          </div>
        </div>
      </div>
    </div>
  );
};
