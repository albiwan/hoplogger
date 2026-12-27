import React, { useState, useEffect } from 'react';
import { X, KeyRound, Eye, EyeOff, Save, Check, FileCode, Clock, Sliders, Calendar, Shield, Copy, ExternalLink, UserCheck, Sparkles, Trash2, Loader2 } from 'lucide-react';
import { AppCredentials, POST_TONES, PostTone, PersonalityProfile } from '../types';

interface CredentialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  credentials: AppCredentials | null;
  onSaveCredentials: (creds: AppCredentials) => Promise<void>;
  isSaving: boolean;
  personalities: PersonalityProfile[];
  onResearchPersonality: (name: string, sourceWork?: string, notes?: string) => Promise<PersonalityProfile | null>;
  onDeletePersonality: (id: string) => Promise<void>;
  isResearchingPersonality?: boolean;
}

const DEFAULT_LEGAL = {
  privacyPolicyUrl: 'https://albiwan.github.io/hoplogger/privacy-policy.html',
  termsOfServiceUrl: 'https://albiwan.github.io/hoplogger/terms-of-service.html',
  dataDeletionUrl: 'https://albiwan.github.io/hoplogger/data-deletion.html',
  dataDeletionCallbackUrl: 'https://ais-pre-auydnyofajumwdimpi54j7-742984686083.europe-west2.run.app/data-deletion',
  contactEmail: 'hoplogger101@gmail.com',
  hostedSource: 'GitHub Pages (albiwan/hoplogger)',
};

export const CredentialsModal: React.FC<CredentialsModalProps> = ({
  isOpen,
  onClose,
  credentials,
  onSaveCredentials,
  isSaving,
  personalities,
  onResearchPersonality,
  onDeletePersonality,
  isResearchingPersonality = false,
}) => {
  const [formData, setFormData] = useState<AppCredentials | null>(credentials);
  const [showUntappdPass, setShowUntappdPass] = useState(false);
  const [showUntappdCookie, setShowUntappdCookie] = useState(false);
  const [showBlueskyPass, setShowBlueskyPass] = useState(false);
  const [showInstaPass, setShowInstaPass] = useState(false);
  const [showFbPass, setShowFbPass] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testingIg, setTestingIg] = useState(false);
  const [igTestStatus, setIgTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingFb, setTestingFb] = useState(false);
  const [fbTestStatus, setFbTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [verifyingLegal, setVerifyingLegal] = useState(false);
  const [legalVerifyStatus, setLegalVerifyStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [newPersonaName, setNewPersonaName] = useState('');
  const [newPersonaSource, setNewPersonaSource] = useState('');
  const [newPersonaNotes, setNewPersonaNotes] = useState('');

  useEffect(() => {
    if (credentials) {
      setFormData({
        ...credentials,
        facebook: credentials.facebook || {
          username: 'hoplogger101@gmail.com',
          password: 'Alexander1081@',
          pageId: '',
          accessToken: '',
          enabled: true,
        },
        legal: credentials.legal || { ...DEFAULT_LEGAL },
      });
    }
  }, [credentials]);

  if (!isOpen || !formData) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveCredentials(formData);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleTestInstagram = async () => {
    setTestingIg(true);
    setIgTestStatus(null);
    try {
      const res = await fetch('/api/instagram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          igUserId: formData.instagram.igUserId || '',
          accessToken: formData.instagram.accessToken || ''
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.igUserId && !formData.instagram.igUserId) {
          setFormData({
            ...formData,
            instagram: {
              ...formData.instagram,
              igUserId: data.igUserId
            }
          });
        }
        setIgTestStatus({ ok: true, message: data.message });
      } else {
        setIgTestStatus({ ok: false, message: data.error || 'Instagram connection test failed.' });
      }
    } catch (err: any) {
      setIgTestStatus({ ok: false, message: err.message || 'Network error while testing Instagram API.' });
    } finally {
      setTestingIg(false);
    }
  };

  const handleTestFacebook = async () => {
    setTestingFb(true);
    setFbTestStatus(null);
    try {
      const res = await fetch('/api/facebook/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: formData.facebook?.pageId || '',
          accessToken: formData.facebook?.accessToken || ''
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFormData({
          ...formData,
          facebook: {
            username: formData.facebook?.username || 'hoplogger101@gmail.com',
            password: formData.facebook?.password || 'Alexander1081@',
            enabled: formData.facebook?.enabled ?? true,
            pageId: data.pageId || formData.facebook?.pageId || '',
            accessToken: data.pageAccessToken || formData.facebook?.accessToken || '',
          }
        });
        setFbTestStatus({ ok: true, message: data.message });
      } else {
        setFbTestStatus({ ok: false, message: data.error || 'Facebook connection test failed.' });
      }
    } catch (err: any) {
      setFbTestStatus({ ok: false, message: err.message || 'Network error while testing Facebook API.' });
    } finally {
      setTestingFb(false);
    }
  };

  const copyText = (value: string, key: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleVerifyLegalUrls = async () => {
    setVerifyingLegal(true);
    setLegalVerifyStatus(null);
    try {
      const res = await fetch('/api/legal/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          privacyPolicyUrl: formData.legal?.privacyPolicyUrl || DEFAULT_LEGAL.privacyPolicyUrl,
          termsOfServiceUrl: formData.legal?.termsOfServiceUrl || DEFAULT_LEGAL.termsOfServiceUrl,
          dataDeletionUrl: formData.legal?.dataDeletionUrl || DEFAULT_LEGAL.dataDeletionUrl,
          contactEmail: formData.legal?.contactEmail || DEFAULT_LEGAL.contactEmail,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.legal) {
        setFormData({
          ...formData,
          legal: data.legal,
        });
        setLegalVerifyStatus({
          ok: Boolean(data.allReachable),
          message: data.allReachable
            ? 'All 3 URLs verified publicly (HTTP 200 OK) and saved to data/credentials.json.'
            : 'Requested external URLs and saved details to data/credentials.json, though one or more URLs did not return HTTP 200.',
        });
      } else {
        setLegalVerifyStatus({
          ok: false,
          message: data.error || 'Could not verify external legal URLs.',
        });
      }
    } catch (err: any) {
      setLegalVerifyStatus({
        ok: false,
        message: err.message || 'Network error while verifying legal URLs.',
      });
    } finally {
      setVerifyingLegal(false);
    }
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

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-medium text-stone-300">
                    Session Cookie (<span className="font-mono text-amber-300">untappd_user_v3_e</span>)
                  </label>
                  {formData.untappd.hasSessionCookie && !formData.untappd.clearSessionCookie && (
                    <span className="text-[11px] text-emerald-400 font-medium">
                      Saved on server
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showUntappdCookie ? 'text' : 'password'}
                    value={formData.untappd.sessionCookie || ''}
                    placeholder={
                      formData.untappd.hasSessionCookie
                        ? 'Stored on server — paste a new value to replace'
                        : 'Paste untappd_user_v3_e value to pull more than 3 live check-ins'
                    }
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        untappd: {
                          ...formData.untappd,
                          sessionCookie: e.target.value,
                          clearSessionCookie: false,
                        }
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-3 pr-8 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowUntappdCookie(!showUntappdCookie)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200"
                  >
                    {showUntappdCookie ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Used strictly on the server to read your full Untappd feed beyond the 3-item public wall. Leave blank to keep the saved cookie.
                </p>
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

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Monitor Comments Every (Minutes)
                </label>
                <input
                  type="number"
                  min="1"
                  max="1440"
                  value={formData.bluesky.commentPollIntervalMinutes ?? 5}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      bluesky: {
                        ...formData.bluesky,
                        commentPollIntervalMinutes: Math.max(1, parseInt(e.target.value, 10) || 5)
                      }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-blue-400 font-mono tabular-nums"
                />
              </div>

              <div className="flex items-center gap-2 pt-5">
                <input
                  type="checkbox"
                  id="blueskyAutoReply"
                  checked={formData.bluesky.autoReplyComments ?? true}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      bluesky: {
                        ...formData.bluesky,
                        autoReplyComments: e.target.checked
                      }
                    })
                  }
                  className="rounded border-stone-700 text-blue-500 focus:ring-blue-500 h-4 w-4 bg-stone-900 cursor-pointer"
                />
                <label htmlFor="blueskyAutoReply" className="text-xs font-medium text-stone-200 cursor-pointer">
                  Auto-reply to Bluesky comments (British English)
                </label>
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
                  Meta App ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1724047239230562"
                  value={formData.instagram.metaAppId || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      instagram: { ...formData.instagram, metaAppId: e.target.value },
                      facebook: {
                        ...(formData.facebook || { username: 'hoplogger101@gmail.com' }),
                        metaAppId: e.target.value,
                      },
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-pink-400 font-mono"
                />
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

              <div className="sm:col-span-2">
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
            <div className="bg-stone-900/70 border border-stone-800 rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-stone-300 font-medium">
                  Instagram blocks password logins from cloud servers. To publish & verify live:
                </p>
                <button
                  type="button"
                  onClick={handleTestInstagram}
                  disabled={testingIg}
                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 border border-pink-500/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {testingIg ? 'Testing...' : 'Test / Discover IG Connection'}
                </button>
              </div>
              <ol className="text-[11px] text-stone-400 list-decimal list-inside space-y-0.5">
                <li>Switch your Instagram account to a free <strong className="text-stone-200">Business or Creator</strong> account and link it to a Facebook Page.</li>
                <li>Generate a Meta Graph API token with <code className="text-pink-300">instagram_basic</code>, <code className="text-pink-300">instagram_content_publish</code>, <code className="text-pink-300">pages_show_list</code>, and <code className="text-pink-300">pages_read_engagement</code>.</li>
                <li>Paste the token above and click <strong className="text-stone-200">Test / Discover IG Connection</strong> to auto-fill your IG User ID, then save.</li>
              </ol>
              {igTestStatus && (
                <p className={`text-[11px] font-medium pt-1 ${igTestStatus.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {igTestStatus.message}
                </p>
              )}
            </div>
          </div>

          {/* Section 4: Facebook */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <span>4. Facebook Account Credentials</span>
              </h4>
              <span className="text-[11px] text-stone-400">Page Photo & Post Publisher</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Facebook Username / Email
                </label>
                <input
                  type="text"
                  value={formData.facebook?.username || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      facebook: {
                        ...(formData.facebook || { username: '' }),
                        username: e.target.value,
                      }
                    })
                  }
                  required
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-sky-400 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Facebook Password
                </label>
                <div className="relative">
                  <input
                    type={showFbPass ? 'text' : 'password'}
                    value={formData.facebook?.password || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        facebook: {
                          ...(formData.facebook || { username: 'hoplogger101@gmail.com' }),
                          password: e.target.value,
                        }
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-3 pr-8 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-sky-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFbPass(!showFbPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200 cursor-pointer"
                  >
                    {showFbPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Facebook Page ID (Graph API)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1029384756..."
                  value={formData.facebook?.pageId || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      facebook: {
                        ...(formData.facebook || { username: 'hoplogger101@gmail.com' }),
                        pageId: e.target.value,
                      }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-sky-400 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Facebook Page Access Token
                </label>
                <input
                  type="password"
                  placeholder="Required for live Facebook publishing & verification"
                  value={formData.facebook?.accessToken || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      facebook: {
                        ...(formData.facebook || { username: 'hoplogger101@gmail.com' }),
                        accessToken: e.target.value,
                      }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-sky-400 font-mono"
                />
              </div>
            </div>

            <div className="bg-stone-900/70 border border-stone-800 rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-stone-300 font-medium">
                  Meta blocks password logins from cloud servers. To publish & verify live to Facebook:
                </p>
                <button
                  type="button"
                  onClick={handleTestFacebook}
                  disabled={testingFb}
                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {testingFb ? 'Testing...' : 'Test / Discover FB Page'}
                </button>
              </div>
              <ol className="text-[11px] text-stone-400 list-decimal list-inside space-y-0.5">
                <li>Use a Facebook Page (the same Page linked to your Instagram Business account works too).</li>
                <li>Generate a Meta Graph API token with <code className="text-sky-300">pages_manage_posts</code> and <code className="text-sky-300">pages_read_engagement</code>.</li>
                <li>Paste the token above and click <strong className="text-stone-200">Test / Discover FB Page</strong> to auto-fill your Page ID & Page token, then save.</li>
              </ol>
              {fbTestStatus && (
                <p className={`text-[11px] font-medium pt-1 ${fbTestStatus.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {fbTestStatus.message}
                </p>
              )}
            </div>
          </div>

          {/* Section 5: Privacy Policy, Terms of Service & Data Deletion URLs */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-violet-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span>5. Privacy Policy, Terms &amp; User Data Deletion URLs</span>
              </h4>
              <button
                type="button"
                onClick={handleVerifyLegalUrls}
                disabled={verifyingLegal}
                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {verifyingLegal ? 'Requesting External URLs...' : 'Verify External URLs & Save'}
              </button>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  {
                    key: 'privacyPolicyUrl',
                    verifyKey: 'privacyPolicy',
                    label: 'Privacy Policy URL',
                    value: formData.legal?.privacyPolicyUrl || DEFAULT_LEGAL.privacyPolicyUrl,
                  },
                  {
                    key: 'termsOfServiceUrl',
                    verifyKey: 'termsOfService',
                    label: 'Terms of Service URL',
                    value: formData.legal?.termsOfServiceUrl || DEFAULT_LEGAL.termsOfServiceUrl,
                  },
                  {
                    key: 'dataDeletionUrl',
                    verifyKey: 'dataDeletion',
                    label: 'User Data Deletion URL',
                    value: formData.legal?.dataDeletionUrl || DEFAULT_LEGAL.dataDeletionUrl,
                  },
                ] as const
              ).map((item) => {
                const v = formData.legal?.verification?.[item.verifyKey];
                const safeHref = /^https?:\/\//i.test(item.value) ? item.value : '#';
                return (
                  <div key={item.key}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-stone-300">{item.label}</label>
                      {v && (
                        <span className={`text-[10px] font-mono ${v.reachable ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {v.reachable ? `HTTP ${v.statusCode} · Verified` : v.error || `HTTP ${v.statusCode ?? 'Err'}`}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={item.value}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            legal: {
                              ...(formData.legal || DEFAULT_LEGAL),
                              [item.key]: e.target.value,
                            },
                          })
                        }
                        required
                        className="flex-1 bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-violet-400 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => copyText(item.value, item.key)}
                        title="Copy URL"
                        className="px-2 py-1.5 rounded-lg text-[11px] font-medium bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedField === item.key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedField === item.key ? 'Copied' : 'Copy'}</span>
                      </button>
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open URL"
                        className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800 shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-medium text-stone-300 block mb-1">
                    Contact / Compliance Email
                  </label>
                  <input
                    type="email"
                    value={formData.legal?.contactEmail || DEFAULT_LEGAL.contactEmail}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        legal: {
                          ...(formData.legal || DEFAULT_LEGAL),
                          contactEmail: e.target.value,
                        },
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-violet-400 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-stone-300 block mb-1">
                    Meta Deletion Callback URL
                  </label>
                  <input
                    type="url"
                    value={formData.legal?.dataDeletionCallbackUrl || DEFAULT_LEGAL.dataDeletionCallbackUrl}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        legal: {
                          ...(formData.legal || DEFAULT_LEGAL),
                          dataDeletionCallbackUrl: e.target.value,
                        },
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-300 focus:outline-none focus:border-violet-400 font-mono text-[11px]"
                  />
                </div>
              </div>
            </div>

            {legalVerifyStatus && (
              <p className={`text-[11px] font-medium ${legalVerifyStatus.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                {legalVerifyStatus.message}
              </p>
            )}
          </div>

          {/* Section 6: Polling Interval Settings */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>6. Background Polling Scheduler</span>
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

          {/* Section 7: Default Social Post Tone & Personality Selector */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800/80 space-y-4">
            <h4 className="text-xs font-bold tracking-wide text-amber-400 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              <span>7. Default Social Media Post Tone &amp; Writing Personality</span>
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
                        defaultPersonality: formData.content?.defaultPersonality || 'none',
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
                <label className="text-xs font-medium text-stone-300 block mb-1 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Default Writing Personality</span>
                </label>
                <select
                  value={formData.content?.defaultPersonality || 'none'}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      content: {
                        defaultTone: formData.content?.defaultTone || 'vibrant',
                        defaultPersonality: e.target.value,
                        customToneNotes: formData.content?.customToneNotes || ''
                      }
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-amber-300 font-medium focus:outline-none focus:border-amber-400"
                >
                  <option value="none">None (Write in my standard British English voice)</option>
                  {personalities.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sourceWork ? `${p.name} (${p.sourceWork})` : p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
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
                        defaultPersonality: formData.content?.defaultPersonality || 'none',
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

            {/* Researched Personalities Library & Add Form */}
            <div className="pt-3 border-t border-stone-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-200">
                  Researched Writing Personalities ({personalities.length})
                </span>
                <span className="text-[11px] text-stone-400">
                  Posts are written in first person as the chosen character
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {personalities.map((p) => {
                  const isActiveDefault = (formData.content?.defaultPersonality || 'none') === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                        isActiveDefault
                          ? 'bg-amber-950/20 border-amber-500/40'
                          : 'bg-stone-900/70 border-stone-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-stone-100 flex flex-wrap items-center gap-1.5">
                            <span>{p.name}</span>
                            {p.sourceWork && (
                              <span className="text-amber-400 font-normal">({p.sourceWork})</span>
                            )}
                            {isActiveDefault && (
                              <span className="text-[10px] font-mono text-emerald-400">· Default</span>
                            )}
                          </div>
                          {p.eraOrRole && (
                            <p className="text-[11px] text-stone-400">{p.eraOrRole}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                content: {
                                  defaultTone: formData.content?.defaultTone || 'vibrant',
                                  defaultPersonality: isActiveDefault ? 'none' : p.id,
                                  customToneNotes: formData.content?.customToneNotes || ''
                                }
                              })
                            }
                            className="px-2 py-1 rounded text-[11px] font-medium bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700 cursor-pointer"
                          >
                            {isActiveDefault ? 'Set None' : 'Use Default'}
                          </button>
                          {!p.isBuiltIn && (
                            <button
                              type="button"
                              onClick={() => onDeletePersonality(p.id)}
                              title="Delete custom personality"
                              className="p-1 rounded text-stone-400 hover:text-rose-400 hover:bg-stone-800 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-stone-300 leading-relaxed">
                        <strong className="text-stone-200">Tone &amp; Sarcasm:</strong> {p.sarcasmAndHumour}
                      </p>
                      {p.signaturePhrases && p.signaturePhrases.length > 0 && (
                        <p className="text-[11px] text-stone-400">
                          <strong className="text-stone-300">Signature cues:</strong>{' '}
                          {p.signaturePhrases.slice(0, 3).map((phrase) => `"${phrase}"`).join(' · ')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="bg-stone-900/60 border border-stone-800 rounded-lg p-3 space-y-2.5">
                <span className="text-[11px] font-semibold text-stone-200 block">
                  Research &amp; Add Another Personality
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      value={newPersonaName}
                      onChange={(e) => setNewPersonaName(e.target.value)}
                      placeholder="Name (e.g. Basil Fawlty)"
                      className="w-full bg-stone-950 border border-stone-800 rounded-md px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      value={newPersonaSource}
                      onChange={(e) => setNewPersonaSource(e.target.value)}
                      placeholder="Show / Book / Role (optional)"
                      className="w-full bg-stone-950 border border-stone-800 rounded-md px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <button
                      type="button"
                      disabled={isResearchingPersonality || !newPersonaName.trim()}
                      onClick={async () => {
                        const created = await onResearchPersonality(
                          newPersonaName.trim(),
                          newPersonaSource.trim(),
                          newPersonaNotes.trim()
                        );
                        if (created) {
                          setNewPersonaName('');
                          setNewPersonaSource('');
                          setNewPersonaNotes('');
                        }
                      }}
                      className="w-full px-3 py-1.5 rounded-md text-xs font-semibold bg-amber-400/90 hover:bg-amber-300 text-stone-950 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      {isResearchingPersonality ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Researching...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Research Personality</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={newPersonaNotes}
                  onChange={(e) => setNewPersonaNotes(e.target.value)}
                  placeholder="Optional focus (e.g. sarcastic tone, Victorian wit, pub snobbery)"
                  className="w-full bg-stone-950 border border-stone-800 rounded-md px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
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
