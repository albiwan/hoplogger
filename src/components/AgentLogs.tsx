import React, { useState } from 'react';
import { Terminal, RefreshCw, CheckCircle2, AlertCircle, Info, ChevronDown, ChevronRight, Filter } from 'lucide-react';
import { AgentLog } from '../types';

interface AgentLogsProps {
  logs: AgentLog[];
  onRefreshLogs: () => void;
  isLoading: boolean;
}

export const AgentLogs: React.FC<AgentLogsProps> = ({ logs, onRefreshLogs, isLoading }) => {
  const [filterLevel, setFilterLevel] = useState<'all' | 'success' | 'info' | 'warn' | 'error'>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const filteredLogs = logs.filter((log) => {
    if (filterLevel === 'all') return true;
    return log.level === filterLevel;
  });

  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'warn':
        return <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />;
      default:
        return <Info className="w-4 h-4 text-blue-400 shrink-0" />;
    }
  };

  const getLevelBadge = (level: string) => {
    switch (level) {
      case 'success':
        return 'text-emerald-400 bg-emerald-950/60 border-emerald-800/60';
      case 'warn':
        return 'text-amber-400 bg-amber-950/60 border-amber-800/60';
      case 'error':
        return 'text-rose-400 bg-rose-950/60 border-rose-800/60';
      default:
        return 'text-blue-400 bg-blue-950/60 border-blue-800/60';
    }
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-sm space-y-4 text-stone-100">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-800">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-amber-400" />
          <h3 className="text-base font-bold tracking-tight text-white">
            Agent Execution Console & Audit Logs
          </h3>
          <span className="text-xs font-mono text-stone-400 bg-stone-950 px-2 py-0.5 rounded border border-stone-800">
            {filteredLogs.length} events
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Level Filter Tabs */}
          <div className="flex items-center gap-1 bg-stone-950 border border-stone-800 p-0.5 rounded-lg text-xs">
            {(['all', 'success', 'info', 'warn', 'error'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setFilterLevel(lvl)}
                className={`px-2 py-1 rounded text-[11px] font-medium capitalize transition-colors ${
                  filterLevel === lvl
                    ? 'bg-stone-800 text-stone-100'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <button
            onClick={onRefreshLogs}
            disabled={isLoading}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors border border-stone-800"
            title="Refresh logs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Logs Stream List */}
      <div className="bg-stone-950 border border-stone-800 rounded-lg p-2 max-h-[500px] overflow-y-auto space-y-1.5 font-mono text-xs">
        {filteredLogs.length === 0 ? (
          <div className="py-8 text-center text-stone-500">
            No agent events recorded for this filter.
          </div>
        ) : (
          filteredLogs.map((log) => {
            const isExpanded = expandedLogId === log.id;
            const hasDetails = log.details && Object.keys(log.details).length > 0;

            return (
              <div
                key={log.id}
                className="p-2.5 rounded hover:bg-stone-900/60 transition-colors border border-transparent hover:border-stone-800/80"
              >
                <div
                  className="flex items-start justify-between gap-3 cursor-pointer"
                  onClick={() => hasDetails && setExpandedLogId(isExpanded ? null : log.id)}
                >
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    {getLevelIcon(log.level)}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold border ${getLevelBadge(log.level)}`}>
                          {log.step}
                        </span>
                        <span className="text-stone-500 text-[10px] tabular-nums">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-stone-200 text-xs mt-1 font-sans leading-relaxed break-words">
                        {log.message}
                      </p>
                    </div>
                  </div>

                  {hasDetails && (
                    <button className="text-stone-500 hover:text-stone-300 mt-1">
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Expanded Details JSON Block */}
                {isExpanded && hasDetails && (
                  <div className="mt-2.5 pl-6">
                    <pre className="bg-stone-900 text-amber-300/90 p-2.5 rounded text-[11px] overflow-x-auto border border-stone-800">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
