import React, { useState, useEffect } from 'react';
import { X, KeyRound, Eye, EyeOff, Save, Check, FileCode, Clock, Sliders, Calendar } from 'lucide-react';
import { AppCredentials, POST_TONES, PostTone } from '../types';

interface CredentialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  credentials: AppCredentials | null;
  onSaveCredentials: (creds: AppCredentials) => Promise<void>;
  isSaving: boolean;
}

export const CredentialsModal: React.FC<CredentialsModalProps> = ({
  isOpen,
  onClose,
  credentials,
  onSaveCredentials,
  isSaving,
}) => {
  const [formData, setFormData] = useState<AppCredentials | null>(credentials);
  const [showUntappdPass, setShowUntappdPass] = useState(false);
  const [showBlueskyPass, setShowBlueskyPass] = useState(false);
  const [showInstaPass, setShowInstaPass] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (credentials) {
      setFormData(credentials);
    }
  }, [credentials]);

  if (!isOpen || !formData) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveCredentials(formData);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl text-stone-100">
        {/* Modal Header */}
        <div className="p-5 border-b border-stone-800 flex items-center justify-between sticky top-0 bg-stone-900/95 backdrop-blur z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Stored Credentials Configuration
              </h3>
              <p className="text-xs text-stone-400 flex items-center gap-1.5 mt-0.5">
                <FileCode className="w-3 h-3 text-amber-400" />
                <span>Reading from & saving to: <code className="text-amber-400 font-mono">data/credentials.json</code></span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Section 1: Untappd */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <span>1. Untappd Account Credentials</span>
              </h4>
              <span className="text-[11px] text-stone-400">Target Profile: Albiwan</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Untappd Username
                </label>
                <input
                  type="text"
                  value={formData.untappd.username}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      untappd: { ...formData.untappd, username: e.target.value }
                    })
                  }
                  required
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Untappd Password
                </label>
                <div className="relative">
                  <input
                    type={showUntappdPass ? 'text' : 'password'}
                    value={formData.untappd.password || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        untappd: { ...formData.untappd, password: e.target.value }
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-3 pr-8 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowUntappdPass(!showUntappdPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200"
                  >
                    {showUntappdPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Profile URL
                </label>
                <input
                  type="text"
                  value={formData.untappd.profileUrl}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      untappd: { ...formData.untappd, profileUrl: e.target.value }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-300 focus:outline-none focus:border-amber-400 font-mono text-[11px]"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Bluesky */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                <span>2. Bluesky Account Credentials</span>
              </h4>
              <span className="text-[11px] text-stone-400">ATProto XRPC Service</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Bluesky Handle / Email
                </label>
                <input
                  type="text"
                  value={formData.bluesky.identifier}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      bluesky: { ...formData.bluesky, identifier: e.target.value }
                    })
                  }
                  required
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-blue-400 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Bluesky Password / App Password
                </label>
                <div className="relative">
                  <input
                    type={showBlueskyPass ? 'text' : 'password'}
                    value={formData.bluesky.password || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        bluesky: { ...formData.bluesky, password: e.target.value }
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-3 pr-8 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-blue-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowBlueskyPass(!showBlueskyPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200"
                  >
                    {showBlueskyPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Instagram */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-pink-400 flex items-center gap-1.5">
                <span>3. Instagram Account Credentials</span>
              </h4>
              <span className="text-[11px] text-stone-400">Media & Caption Publisher</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Instagram Username / Email
                </label>
                <input
                  type="text"
                  value={formData.instagram.username}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      instagram: { ...formData.instagram, username: e.target.value }
                    })
                  }
                  required
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-pink-400 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Instagram Password
                </label>
                <div className="relative">
                  <input
                    type={showInstaPass ? 'text' : 'password'}
                    value={formData.instagram.password || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        instagram: { ...formData.instagram, password: e.target.value }
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-3 pr-8 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-pink-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowInstaPass(!showInstaPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200"
                  >
                    {showInstaPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Instagram Business / Creator User ID (Graph API)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1784140..."
                  value={formData.instagram.igUserId || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      instagram: { ...formData.instagram, igUserId: e.target.value }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-pink-400 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Meta Graph API Access Token
                </label>
                <input
                  type="password"
                  placeholder="Required for live Instagram publishing & verification"
                  value={formData.instagram.accessToken || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      instagram: { ...formData.instagram, accessToken: e.target.value }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-pink-400 font-mono"
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-400">
              Live automated Instagram posting and post verification use the official Meta Graph API (Business/Creator account linked to a Facebook Page).
            </p>
          </div>

          {/* Section 4: Polling Interval Settings */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>4. Background Polling Scheduler</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Poll Untappd Every (Minutes)
                </label>
                <input
                  type="number"
                  min="5"
                  max="1440"
                  value={formData.polling.intervalMinutes}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      polling: {
                        ...formData.polling,
                        intervalMinutes: parseInt(e.target.value, 10) || 30
                      }
                    })
                  }
                  required
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-emerald-400 font-mono tabular-nums"
                />
              </div>

              <div className="flex items-center gap-2 pt-4">
                <input
                  type="checkbox"
                  id="pollingActive"
                  checked={formData.polling.active}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      polling: { ...formData.polling, active: e.target.checked }
                    })
                  }
                  className="rounded border-stone-700 text-amber-500 focus:ring-amber-500 h-4 w-4 bg-stone-900 cursor-pointer"
                />
                <label htmlFor="pollingActive" className="text-xs font-medium text-stone-200 cursor-pointer">
                  Enable automatic background polling
                </label>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-stone-900">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="modalCheckFromDate" className="text-xs font-medium text-stone-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Check Check-ins From Date (Today Back To Selected Date)</span>
                  </label>
                  {formData.polling.checkFromDate && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          polling: { ...formData.polling, checkFromDate: null }
                        })
                      }
                      className="text-[11px] text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                    >
                      Reset to Default (1 day)
                    </button>
                  )}
                </div>
                <input
                  id="modalCheckFromDate"
                  type="date"
                  max={(() => {
                    const n = new Date();
                    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
                  })()}
                  value={formData.polling.checkFromDate || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      polling: {
                        ...formData.polling,
                        checkFromDate: e.target.value ? e.target.value : null
                      }
                    })
                  }
                  className="w-full sm:w-64 bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-emerald-400 font-mono [color-scheme:dark]"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  {formData.polling.checkFromDate
                    ? `Looks for check-ins from today back to ${formData.polling.checkFromDate}.`
                    : 'Leave blank to use the default window (same day or 1 day before).'}
                </p>
              </div>
            </div>
          </div>

          {/* Section 5: Default Social Post Tone */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <h4 className="text-xs font-bold tracking-wide text-amber-400 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              <span>5. Default Social Media Post Tone</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Default Tone for Automated Posts
                </label>
                <select
                  value={formData.content?.defaultTone || 'vibrant'}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      content: {
                        defaultTone: e.target.value as PostTone,
                        customToneNotes: formData.content?.customToneNotes || ''
                      }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
                >
                  {POST_TONES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Default Style Notes (Optional)
                </label>
                <input
                  type="text"
                  value={formData.content?.customToneNotes || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      content: {
                        defaultTone: formData.content?.defaultTone || 'vibrant',
                        customToneNotes: e.target.value
                      }
                    })
                  }
                  maxLength={200}
                  placeholder="e.g. British pub slang, light emojis"
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-2 flex items-center justify-between border-t border-stone-800">
            <span className="text-xs text-stone-400">
              {saveSuccess ? (
                <span className="text-emerald-400 font-medium flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Saved to data/credentials.json!
                </span>
              ) : (
                'Changes persist immediately to disk.'
              )}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save to File</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
