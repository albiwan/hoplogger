import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { AgentRunner } from './components/AgentRunner';
import { CheckinViewer } from './components/CheckinViewer';
import { CheckinsHistory } from './components/CheckinsHistory';
import { AgentLogs } from './components/AgentLogs';
import { CredentialsModal } from './components/CredentialsModal';
import { NewCheckinModal } from './components/NewCheckinModal';
import { Checkin, AppCredentials, AgentLog, POST_TONES, PostTone } from './types';
import { Beer, CheckCircle2, AlertCircle, Info, ExternalLink } from 'lucide-react';

export default function App() {
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [selectedCheckin, setSelectedCheckin] = useState<Checkin | null>(null);
  const [credentials, setCredentials] = useState<AppCredentials | null>(null);
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  const [isRunningAgent, setIsRunningAgent] = useState(false);
  const [activeAgentStep, setActiveAgentStep] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isSavingCreds, setIsSavingCreds] = useState(false);
  const [isSubmittingCheckin, setIsSubmittingCheckin] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);
  const [isNewCheckinModalOpen, setIsNewCheckinModalOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Sync dark class on document element
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Load initial data
  const fetchData = async () => {
    try {
      const [checkinsRes, credsRes, logsRes] = await Promise.all([
        fetch('/api/checkins'),
        fetch('/api/credentials'),
        fetch('/api/logs'),
      ]);

      if (checkinsRes.ok) {
        const cData = await checkinsRes.json();
        setCheckins(cData.checkins || []);
        if (cData.checkins?.length > 0 && !selectedCheckin) {
          setSelectedCheckin(cData.checkins[0]);
        }
      }

      if (credsRes.ok) {
        const crData = await credsRes.json();
        setCredentials(crData.credentials);
      }

      if (logsRes.ok) {
        const lData = await logsRes.json();
        setLogs(lData.logs || []);
      }
    } catch (e) {
      console.error('Error fetching Hoplogger initial state:', e);
    }
  };

  useEffect(() => {
    fetchData();
    // Refresh logs and check-ins every 12 seconds in background
    const interval = setInterval(() => {
      fetch('/api/logs')
        .then((res) => res.json())
        .then((data) => setLogs(data.logs || []))
        .catch(() => {});
      fetch('/api/checkins')
        .then((res) => res.json())
        .then((data) => setCheckins(data.checkins || []))
        .catch(() => {});
    }, 12000);
    return () => clearInterval(interval);
  }, []);

  // Run full Agent Loop
  const handleRunAgent = async () => {
    setIsRunningAgent(true);
    setActiveAgentStep(1);

    try {
      // Step 1: Untappd Scrape
      await new Promise((r) => setTimeout(r, 700));
      setActiveAgentStep(2);

      // Step 2: Gemini Copy Generation
      await new Promise((r) => setTimeout(r, 900));
      setActiveAgentStep(3);

      // Step 3: Bluesky Dispatch
      await new Promise((r) => setTimeout(r, 800));
      setActiveAgentStep(4);

      // Step 4: Instagram Dispatch & Complete
      const activeTone = credentials?.content?.defaultTone || 'vibrant';
      const activeNotes = credentials?.content?.customToneNotes || '';
      const res = await fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tone: activeTone, customToneNotes: activeNotes }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(`Agent loop error: ${data.error || 'Could not complete run.'}`, 'error');
      } else if (data.result?.skipped) {
        if (data.result.checkin) {
          setSelectedCheckin(data.result.checkin);
        }
        await fetchData();
        showToast(`Notice: '${data.result.checkin?.beerName || 'Latest check-in'}' was already posted. No repeat post made.`, 'info');
      } else if (data.result?.checkin) {
        setSelectedCheckin(data.result.checkin);
        await fetchData();
        showToast(`Loop finished! Posted "${data.result.checkin.beerName}" to Bluesky${data.result.checkin.photoUrl ? ' & Instagram' : ' (Instagram skipped: no photo)'}.`);
      } else {
        showToast('Agent loop executed and recorded in logs.', 'info');
      }
    } catch (err: any) {
      showToast(`Agent loop error: ${err.message}`, 'error');
    } finally {
      setIsRunningAgent(false);
      setActiveAgentStep(0);
      fetchData();
    }
  };

  // Update default post tone preference
  const handleChangeDefaultTone = async (newTone: PostTone) => {
    const label = POST_TONES.find((t) => t.id === newTone)?.label || newTone;
    setCredentials((prev) =>
      prev
        ? {
            ...prev,
            content: {
              defaultTone: newTone,
              customToneNotes: prev.content?.customToneNotes || '',
            },
          }
        : prev
    );
    try {
      const res = await fetch('/api/preferences/tone', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultTone: newTone }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Default post tone updated to ${label}.`);
      } else {
        showToast(`Could not save default tone: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Could not save default tone: ${err.message}`, 'error');
    }
  };

  // Regenerate copy for a checkin
  const handleRegenerateCopy = async (checkin: Checkin, tone: PostTone, customToneNotes?: string) => {
    setIsGenerating(true);
    const label = POST_TONES.find((t) => t.id === tone)?.label || tone;
    try {
      const res = await fetch('/api/generate-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...checkin, tone, customToneNotes }),
      });
      const data = await res.json();

      if (res.ok && data.success && data.result) {
        const updated: Checkin = {
          ...checkin,
          tone: data.result.tone || tone,
          customToneNotes: data.result.customToneNotes ?? customToneNotes,
          hookTitle: data.result.hookTitle,
          tastingSummary: data.result.tastingSummary,
          blueskyPost: {
            status: checkin.blueskyPost?.status || 'draft',
            text: data.result.blueskyText,
          },
          instagramPost: {
            status: checkin.instagramPost?.status || (checkin.photoUrl ? 'draft' : 'skipped'),
            caption: data.result.instagramCaption,
            mediaUrl: checkin.photoUrl,
          },
        };

        setSelectedCheckin(updated);
        setCheckins((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        showToast(`Generated ${label.toLowerCase()} social copy.`);
      } else {
        showToast(`Copy generation failed: ${data.error || 'Please try again.'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Copy generation failed: ${err.message}`, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Publish to Bluesky
  const handlePublishBluesky = async (text: string, checkinId: string) => {
    setIsPublishing(true);
    try {
      const res = await fetch('/api/publish/bluesky', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, checkinId }),
      });
      const data = await res.json();

      if (data.success) {
        showToast('Post broadcasted to Bluesky successfully!');
        if (selectedCheckin && selectedCheckin.id === checkinId) {
          setSelectedCheckin({
            ...selectedCheckin,
            blueskyPost: {
              ...(selectedCheckin.blueskyPost || { text }),
              status: 'published',
              postedAt: new Date().toISOString(),
              uri: data.result?.uri,
            },
          });
        }
        await fetchData();
      }
    } catch (err: any) {
      showToast(`Bluesky publish error: ${err.message}`, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  // Publish to Instagram
  const handlePublishInstagram = async (caption: string, photoUrl: string | null, checkinId: string) => {
    setIsPublishing(true);
    try {
      const res = await fetch('/api/publish/instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption, photoUrl, checkinId }),
      });
      const data = await res.json();

      if (data.success) {
        showToast('Post broadcasted to Instagram successfully!');
        if (selectedCheckin && selectedCheckin.id === checkinId) {
          setSelectedCheckin({
            ...selectedCheckin,
            instagramPost: {
              ...(selectedCheckin.instagramPost || { caption }),
              status: 'published',
              postedAt: new Date().toISOString(),
              mediaUrl: photoUrl,
            },
          });
        }
        await fetchData();
      }
    } catch (err: any) {
      showToast(`Instagram publish error: ${err.message}`, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  // Save Credentials to data/credentials.json
  const handleSaveCredentials = async (newCreds: AppCredentials) => {
    setIsSavingCreds(true);
    try {
      const res = await fetch('/api/credentials', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCreds),
      });
      const data = await res.json();
      if (data.success) {
        setCredentials(newCreds);
        showToast('Credentials saved to data/credentials.json!');
        await fetchData();
      }
    } catch (err: any) {
      showToast(`Failed to save credentials: ${err.message}`, 'error');
    } finally {
      setIsSavingCreds(false);
    }
  };

  // Toggle Polling
  const handleTogglePolling = async () => {
    try {
      const res = await fetch('/api/polling/toggle', { method: 'POST' });
      const data = await res.json();
      if (data.success && credentials) {
        setCredentials({
          ...credentials,
          polling: {
            ...credentials.polling,
            active: data.active,
          },
        });
        showToast(data.active ? 'Polling scheduler activated!' : 'Polling scheduler paused.');
      }
    } catch (err: any) {
      showToast(`Toggle polling error: ${err.message}`, 'error');
    }
  };

  // Add / Test Checkin
  const handleSubmitNewCheckin = async (formData: any) => {
    setIsSubmittingCheckin(true);
    try {
      const res = await fetch('/api/checkins/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok && data.success && data.checkin) {
        setCheckins((prev) => [data.checkin, ...prev]);
        setSelectedCheckin(data.checkin);
        showToast(`Created & published check-in for "${data.checkin.beerName}"!`);
        await fetchData();
      } else {
        showToast(`Failed to add check-in: ${data.error || 'Please try again.'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Failed to add checkin: ${err.message}`, 'error');
    } finally {
      setIsSubmittingCheckin(false);
    }
  };

  // Calculate live stats
  const stats = {
    totalCheckins: checkins.length,
    blueskyPosts: checkins.filter((c) => c.blueskyPost?.status === 'published').length,
    instagramPosts: checkins.filter((c) => c.instagramPost?.status === 'published').length,
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
      {/* Toast Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-stone-900 border border-stone-700 text-stone-100 shadow-xl text-xs animate-in slide-in-from-bottom duration-200">
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-blue-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Bar Contract Header */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isRunningAgent={isRunningAgent}
        onRunAgent={handleRunAgent}
        onOpenCredentials={() => setIsCredentialsModalOpen(true)}
        isDarkMode={isDarkMode}
        onToggleTheme={() => setIsDarkMode(!isDarkMode)}
        untappdUser={credentials?.untappd?.username || 'Albiwan'}
      />

      {/* Main Content Viewport */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Agent Runner & Polling Control Strip */}
        <AgentRunner
          isRunning={isRunningAgent}
          activeStep={activeAgentStep}
          onRunAgent={handleRunAgent}
          credentials={credentials}
          defaultTone={credentials?.content?.defaultTone || 'vibrant'}
          onChangeDefaultTone={handleChangeDefaultTone}
          onTogglePolling={handleTogglePolling}
          onOpenNewCheckinModal={() => setIsNewCheckinModalOpen(true)}
          onOpenCredentials={() => setIsCredentialsModalOpen(true)}
          stats={stats}
        />

        {/* Tab 1: Live Review & Post Transformation Studio */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <CheckinViewer
              checkin={selectedCheckin}
              defaultTone={credentials?.content?.defaultTone || 'vibrant'}
              onRegenerateCopy={handleRegenerateCopy}
              onPublishBluesky={handlePublishBluesky}
              onPublishInstagram={handlePublishInstagram}
              isGenerating={isGenerating}
              isPublishing={isPublishing}
            />

            {/* Quick switcher list */}
            <CheckinsHistory
              checkins={checkins}
              selectedCheckinId={selectedCheckin?.id || ''}
              untappdUser={credentials?.untappd?.username || 'Albiwan'}
              onSelectCheckin={(c) => {
                setSelectedCheckin(c);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}

        {/* Tab 2: Full Check-ins Feed */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <CheckinsHistory
              checkins={checkins}
              selectedCheckinId={selectedCheckin?.id || ''}
              untappdUser={credentials?.untappd?.username || 'Albiwan'}
              onSelectCheckin={(c) => {
                setSelectedCheckin(c);
                setActiveTab('dashboard');
              }}
            />
          </div>
        )}

        {/* Tab 3: Agent Console & Logs */}
        {activeTab === 'logs' && (
          <div className="space-y-6">
            <AgentLogs
              logs={logs}
              onRefreshLogs={() => {
                setIsLoadingLogs(true);
                fetch('/api/logs')
                  .then((res) => res.json())
                  .then((data) => setLogs(data.logs || []))
                  .finally(() => setIsLoadingLogs(false));
              }}
              isLoading={isLoadingLogs}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-800/80 mt-12 py-8 bg-stone-950 text-stone-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Beer className="w-4 h-4 text-amber-500" />
            <span className="font-semibold text-stone-400">Hoplogger</span>
            <span>· Untappd Review & Social Publisher</span>
          </div>

          <div className="flex items-center gap-4">
            <span>Untappd: <strong className="text-stone-300">@{credentials?.untappd?.username || 'Albiwan'}</strong></span>
            <span>Bluesky: <strong className="text-stone-300">{credentials?.bluesky?.identifier || 'hoplogger.bsky.social'}</strong></span>
            <span>Instagram: <strong className="text-stone-300">{credentials?.instagram?.username || 'hoplogger101@gmail.com'}</strong></span>
          </div>
        </div>
      </footer>

      {/* Credentials File Manager Modal */}
      <CredentialsModal
        isOpen={isCredentialsModalOpen}
        onClose={() => setIsCredentialsModalOpen(false)}
        credentials={credentials}
        onSaveCredentials={handleSaveCredentials}
        isSaving={isSavingCreds}
      />

      {/* New Check-in Simulation Modal */}
      <NewCheckinModal
        isOpen={isNewCheckinModalOpen}
        onClose={() => setIsNewCheckinModalOpen(false)}
        onSubmit={handleSubmitNewCheckin}
        isSubmitting={isSubmittingCheckin}
        defaultTone={credentials?.content?.defaultTone || 'vibrant'}
      />
    </div>
  );
}
