import React from 'react';
import { Beer, Play, Loader2, KeyRound, ExternalLink, Moon, Sun } from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isRunningAgent: boolean;
  onRunAgent: () => void;
  onOpenCredentials: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  untappdUser: string;
  pendingBlueskyComments?: number;
  pendingDiscoverCount?: number;
  postedCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  isRunningAgent,
  onRunAgent,
  onOpenCredentials,
  isDarkMode,
  onToggleTheme,
  untappdUser,
  pendingBlueskyComments = 0,
  pendingDiscoverCount = 0,
  postedCount = 0,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full bg-stone-900/95 dark:bg-stone-950/95 backdrop-blur border-b border-stone-800 text-stone-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Beer className="w-5 h-5" />
          </div>
          <button
            onClick={() => setActiveTab('dashboard')}
            className="text-lg font-bold tracking-tight text-white hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 text-left"
          >
            <span>Hoplogger</span>
            <span className="text-xs font-mono font-normal text-amber-400/80 bg-amber-950/60 border border-amber-800/60 px-1.5 py-0.5 rounded">
              v1.0
            </span>
          </button>
        </div>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-300">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 ${
              activeTab === 'dashboard'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'text-stone-300 hover:text-white border-transparent'
            }`}
          >
            Live Review & Post
          </button>
          <button
            onClick={() => setActiveTab('bluesky')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 flex items-center gap-1.5 ${
              activeTab === 'bluesky'
                ? 'text-blue-400 border-blue-400 font-semibold'
                : 'text-stone-300 hover:text-white border-transparent'
            }`}
          >
            <span>Bluesky Replies</span>
            {pendingBlueskyComments > 0 && (
              <span className="text-[10px] font-mono tabular-nums bg-blue-500/20 text-blue-300 px-1.5 py-0.2 rounded">
                {pendingBlueskyComments}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('discover')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 flex items-center gap-1.5 ${
              activeTab === 'discover'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'text-stone-300 hover:text-white border-transparent'
            }`}
          >
            <span>Discover Beer</span>
            {pendingDiscoverCount > 0 && (
              <span className="text-[10px] font-mono tabular-nums bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded">
                {pendingDiscoverCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('tracker')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 flex items-center gap-1.5 ${
              activeTab === 'tracker'
                ? 'text-emerald-400 border-emerald-400 font-semibold'
                : 'text-stone-300 hover:text-white border-transparent'
            }`}
          >
            <span>Posted Tracker</span>
            {postedCount > 0 && (
              <span className="text-[10px] font-mono tabular-nums bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded">
                {postedCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 ${
              activeTab === 'history'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'text-stone-300 hover:text-white border-transparent'
            }`}
          >
            Check-ins Feed
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 ${
              activeTab === 'logs'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'text-stone-300 hover:text-white border-transparent'
            }`}
          >
            Agent Logs
          </button>
          <button
            onClick={onOpenCredentials}
            className="whitespace-nowrap shrink-0 text-stone-300 hover:text-amber-300 transition-colors flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Credentials File</span>
          </button>
          <a
            href={`https://untappd.com/user/${untappdUser || 'Albiwan'}`}
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap shrink-0 text-stone-400 hover:text-stone-200 transition-colors flex items-center gap-1 text-xs"
          >
            <span>@{untappdUser || 'Albiwan'}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </nav>

        {/* Zone 3: Primary Action & Theme Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onToggleTheme}
            aria-label="Toggle colour theme"
            className="p-2 text-stone-400 hover:text-stone-200 hover:bg-stone-800 rounded-lg transition-colors"
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onRunAgent}
            disabled={isRunningAgent}
            className="px-4 py-2 text-xs font-semibold text-stone-950 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 rounded-lg transition-all shadow-sm flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isRunningAgent ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Running Agent Loop...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Agent Loop</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
