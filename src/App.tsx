import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { AgentRunner } from './components/AgentRunner';
import { CheckinViewer } from './components/CheckinViewer';
import { CheckinsHistory } from './components/CheckinsHistory';
import { AgentLogs } from './components/AgentLogs';
import { CredentialsModal } from './components/CredentialsModal';
import { NewCheckinModal } from './components/NewCheckinModal';
import { PulledCheckinsList } from './components/PulledCheckinsList';
import { BlueskyCommentsPanel } from './components/BlueskyCommentsPanel';
import { BlueskyDiscoverPanel } from './components/BlueskyDiscoverPanel';
import { PostedBeersTracker } from './components/PostedBeersTracker';
import { Checkin, AppCredentials, AgentLog, POST_TONES, PostTone, BlueskyCommentItem, BlueskyDiscoverState, PersonalityProfile, PostedTrackerData } from './types';
import { Beer, CheckCircle2, AlertCircle, Info } from 'lucide-react';

export default function App() {
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [postedTracker, setPostedTracker] = useState<PostedTrackerData | null>(null);
  const [selectedCheckin, setSelectedCheckin] = useState<Checkin | null>(null);
  const [credentials, setCredentials] = useState<AppCredentials | null>(null);
  const [personalities, setPersonalities] = useState<PersonalityProfile[]>([]);
  const [isResearchingPersonality, setIsResearchingPersonality] = useState(false);
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  const [isRunningAgent, setIsRunningAgent] = useState(false);
  const [activeAgentStep, setActiveAgentStep] = useState(0);
  const [isPullingStage, setIsPullingStage] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isSavingCreds, setIsSavingCreds] = useState(false);
  const [isSubmittingCheckin, setIsSubmittingCheckin] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  const [pulledCheckins, setPulledCheckins] = useState<Checkin[]>([]);
  const [pulledWindow, setPulledWindow] = useState<{ start: string; end: string; isCustomRange: boolean } | null>(null);
  const [scrapeMeta, setScrapeMeta] = useState<{
    latestFoundDate: string | null;
    earliestFoundDate: string | null;
    publicFeedCapped: boolean;
    inspectedCount: number;
    liveCount?: number;
    archivedFillCount?: number;
  } | null>(null);
  const [scrapeError, setScrapeError] = useState<string | null>(null);

  const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);
  const [isNewCheckinModalOpen, setIsNewCheckinModalOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [blueskyComments, setBlueskyComments] = useState<BlueskyCommentItem[]>([]);
  const [lastCommentsCheckedAt, setLastCommentsCheckedAt] = useState<string | null>(null);
  const [commentsLastError, setCommentsLastError] = useState<string | null>(null);
  const [isCheckingComments, setIsCheckingComments] = useState(false);
  const [busyCommentUri, setBusyCommentUri] = useState<string | null>(null);

  const [discoverState, setDiscoverState] = useState<BlueskyDiscoverState | null>(null);
  const [isScanningDiscover, setIsScanningDiscover] = useState(false);
  const [busyDiscoverUri, setBusyDiscoverUri] = useState<string | null>(null);

  const getLocalDateKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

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
      const [checkinsRes, credsRes, logsRes, commentsRes, personalitiesRes, postedRes, discoverRes] = await Promise.all([
        fetch('/api/checkins'),
        fetch('/api/credentials'),
        fetch('/api/logs'),
        fetch('/api/bluesky/comments'),
        fetch('/api/personalities'),
        fetch('/api/posted-checkins'),
        fetch('/api/bluesky/discover'),
      ]);

      if (checkinsRes.ok) {
        const cData = await checkinsRes.json();
        setCheckins(cData.checkins || []);
      }

      if (credsRes.ok) {
        const crData = await credsRes.json();
        setCredentials(crData.credentials);
        // Pull Stage 1 Untappd check-ins for the saved period on first load
        if (pulledWindow === null) {
          handleRunStageScrape(crData.credentials?.polling?.checkFromDate ?? null, true);
        }
      }

      if (logsRes.ok) {
        const lData = await logsRes.json();
        setLogs(lData.logs || []);
      }

      if (commentsRes.ok) {
        const cmData = await commentsRes.json();
        setBlueskyComments(cmData.comments || []);
        setLastCommentsCheckedAt(cmData.lastCheckedAt || null);
        setCommentsLastError(cmData.lastError || null);
      }

      if (personalitiesRes.ok) {
        const pData = await personalitiesRes.json();
        setPersonalities(pData.personalities || []);
      }

      if (postedRes.ok) {
        const ptData = await postedRes.json();
        setPostedTracker(ptData.postedCheckins || ptData || null);
      }

      if (discoverRes.ok) {
        const dData = await discoverRes.json();
        if (dData.success) {
          setDiscoverState({
            settings: dData.settings,
            hashtags: dData.hashtags || [],
            suggestedHashtags: dData.suggestedHashtags || [],
            posts: dData.posts || [],
            repliedHistoryCount: dData.repliedHistoryCount,
            likesProfile: dData.likesProfile,
          });
        }
      }
    } catch (e) {
      console.error('Error fetching Hoplogger initial state:', e);
    }
  };

  useEffect(() => {
    fetchData();
    // Refresh logs, check-ins, posted tracker, and Bluesky comments every 12 seconds in background
    const interval = setInterval(() => {
      fetch('/api/logs')
        .then((res) => res.json())
        .then((data) => setLogs(data.logs || []))
        .catch(() => {});
      fetch('/api/checkins')
        .then((res) => res.json())
        .then((data) => setCheckins(data.checkins || []))
        .catch(() => {});
      fetch('/api/posted-checkins')
        .then((res) => res.json())
        .then((data) => setPostedTracker(data.postedCheckins || data || null))
        .catch(() => {});
      fetch('/api/bluesky/comments')
        .then((res) => res.json())
        .then((data) => {
          setBlueskyComments(data.comments || []);
          setLastCommentsCheckedAt(data.lastCheckedAt || null);
          setCommentsLastError(data.lastError || null);
        })
        .catch(() => {});
      fetch('/api/bluesky/discover')
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setDiscoverState({
              settings: data.settings,
              hashtags: data.hashtags || [],
              suggestedHashtags: data.suggestedHashtags || [],
              posts: data.posts || [],
              repliedHistoryCount: data.repliedHistoryCount,
              likesProfile: data.likesProfile,
            });
          }
        })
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

      // Step 4: Instagram & Step 5: Facebook Dispatch
      await new Promise((r) => setTimeout(r, 500));
      setActiveAgentStep(5);

      const activeTone = credentials?.content?.defaultTone || 'vibrant';
      const activePersonality = credentials?.content?.defaultPersonality || 'none';
      const activeNotes = credentials?.content?.customToneNotes || '';
      const activeCheckFromDate = credentials?.polling?.checkFromDate || null;
      const res = await fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tone: activeTone,
          personality: activePersonality,
          customToneNotes: activeNotes,
          checkFromDate: activeCheckFromDate,
          scheduleDate: getLocalDateKey()
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(`Agent loop error: ${data.error || 'Could not complete run.'}`, 'error');
      } else if (data.result?.skipped) {
        if (data.result.checkin) {
          setSelectedCheckin(data.result.checkin);
        }
        await fetchData();
        if (data.result.reason === 'outside_date_window') {
          showToast(data.result.message || 'No check-ins from today or yesterday found. Schedule skipped.', 'info');
        } else {
          showToast(`Notice: '${data.result.checkin?.beerName || 'Latest check-in'}' was already posted. No repeat post made.`, 'info');
        }
      } else if (data.result?.checkin) {
        const updatedCheckin = data.result.checkin;
        setSelectedCheckin(updatedCheckin);
        setPulledCheckins((prev) =>
          prev.map((c) => (c.id === updatedCheckin.id ? { ...updatedCheckin, alreadyPosted: true } : c))
        );
        await fetchData();
        const fbStatus = updatedCheckin.facebookPost?.status === 'published' ? ' & Facebook' : '';
        showToast(`Loop finished! Processed "${updatedCheckin.beerName}" for Bluesky${updatedCheckin.photoUrl ? ', Instagram' : ''}${fbStatus}.`);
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
              defaultPersonality: prev.content?.defaultPersonality || 'none',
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

  // Update default writing personality preference
  const handleChangeDefaultPersonality = async (personalityId: string) => {
    const chosen = personalities.find((p) => p.id === personalityId);
    const label = personalityId === 'none' || !chosen ? 'None' : chosen.name;
    setCredentials((prev) =>
      prev
        ? {
            ...prev,
            content: {
              defaultTone: prev.content?.defaultTone || 'vibrant',
              defaultPersonality: personalityId || 'none',
              customToneNotes: prev.content?.customToneNotes || '',
            },
          }
        : prev
    );
    try {
      const res = await fetch('/api/preferences/personality', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultPersonality: personalityId || 'none' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(
          personalityId === 'none'
            ? 'Writing personality set to None (standard voice).'
            : `Default writing personality set to ${label}.`
        );
      } else {
        showToast(`Could not save default personality: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Could not save default personality: ${err.message}`, 'error');
    }
  };

  // Research & save a new writing personality
  const handleResearchPersonality = async (
    name: string,
    sourceWork?: string,
    notes?: string
  ): Promise<PersonalityProfile | null> => {
    setIsResearchingPersonality(true);
    try {
      const res = await fetch('/api/personalities/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, sourceWork, notes }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.personality) {
        setPersonalities(data.personalities || []);
        showToast(`Researched & added personality: ${data.personality.name}!`);
        return data.personality;
      }
      showToast(`Personality research failed: ${data.error || 'Unknown error'}`, 'error');
      return null;
    } catch (err: any) {
      showToast(`Personality research failed: ${err.message}`, 'error');
      return null;
    } finally {
      setIsResearchingPersonality(false);
    }
  };

  const handleDeletePersonality = async (id: string) => {
    try {
      const res = await fetch(`/api/personalities/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        setPersonalities(data.personalities || []);
        setCredentials((prev) =>
          prev
            ? {
                ...prev,
                content: {
                  defaultTone: prev.content?.defaultTone || 'vibrant',
                  defaultPersonality: data.defaultPersonality || 'none',
                  customToneNotes: prev.content?.customToneNotes || '',
                },
              }
            : prev
        );
        showToast('Custom personality removed.');
      } else {
        showToast(data.error || 'Could not delete personality.', 'error');
      }
    } catch (err: any) {
      showToast(`Delete personality error: ${err.message}`, 'error');
    }
  };

  // Stage 1 Standalone: Pull Untappd check-ins for selected period
  const handleRunStageScrape = async (overrideFromDate?: string | null, silent = false) => {
    setIsPullingStage(true);
    setScrapeError(null);
    try {
      const activeFrom =
        overrideFromDate !== undefined ? overrideFromDate : (credentials?.polling?.checkFromDate ?? null);
      const res = await fetch('/api/agent/stage/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkFromDate: activeFrom, scheduleDate: getLocalDateKey(), recentLimit: 10 }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const list: Checkin[] = (data.checkins || []).slice(0, 10);
        setPulledCheckins(list);
        setPulledWindow(data.window || null);
        setScrapeMeta({
          latestFoundDate: data.latestFoundDate ?? null,
          earliestFoundDate: data.earliestFoundDate ?? null,
          publicFeedCapped: Boolean(data.publicFeedCapped),
          inspectedCount: data.inspectedCount ?? 0,
          liveCount: typeof data.liveCount === 'number' ? data.liveCount : list.length,
          archivedFillCount: typeof data.archivedFillCount === 'number' ? data.archivedFillCount : 0,
        });
        if (list.length > 0) {
          setSelectedCheckin((prev) => {
            if (prev && list.some((item) => item.id === prev.id)) {
              return list.find((item) => item.id === prev.id) || list[0];
            }
            return list.find((item) => !item.alreadyPosted) || list[0];
          });
        } else {
          setSelectedCheckin(null);
        }
        if (!silent) {
          showToast(
            list.length > 0
              ? `Pulled the last ${list.length} Untappd check-in${list.length === 1 ? '' : 's'}.`
              : 'No public Untappd check-ins found.',
            list.length > 0 ? 'success' : 'info'
          );
        }
        fetch('/api/logs')
          .then((r) => r.json())
          .then((l) => setLogs(l.logs || []))
          .catch(() => {});
      } else {
        const errMsg = data.error || 'Could not reach Untappd.';
        setScrapeError(errMsg);
        setPulledCheckins([]);
        setSelectedCheckin(null);
        if (!silent) {
          showToast(`Stage 1 pull failed: ${errMsg}`, 'error');
        }
      }
    } catch (err: any) {
      setScrapeError(err.message);
      setPulledCheckins([]);
      setSelectedCheckin(null);
      if (!silent) {
        showToast(`Stage 1 pull failed: ${err.message}`, 'error');
      }
    } finally {
      setIsPullingStage(false);
    }
  };

  // Update schedule checkFromDate preference
  const handleChangeCheckFromDate = async (newDate: string | null) => {
    const prevDate = credentials?.polling?.checkFromDate ?? null;
    setCredentials((prev) =>
      prev
        ? {
            ...prev,
            polling: {
              ...prev.polling,
              checkFromDate: newDate,
            },
          }
        : prev
    );
    try {
      const res = await fetch('/api/preferences/schedule', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkFromDate: newDate }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(
          newDate
            ? `Schedule window set to check from today back to ${newDate}.`
            : 'Schedule window reset to today & yesterday only.'
        );
        handleRunStageScrape(newDate, true);
      } else {
        setCredentials((prev) =>
          prev
            ? {
                ...prev,
                polling: { ...prev.polling, checkFromDate: prevDate },
              }
            : prev
        );
        showToast(`Could not update schedule date: ${data.error || 'Invalid date'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Could not update schedule date: ${err.message}`, 'error');
    }
  };

  // Update draft text inline while reviewing before publishing
  const handleUpdateDraftText = (checkinId: string, platform: 'bluesky' | 'instagram' | 'facebook', value: string) => {
    const applyPatch = (c: Checkin): Checkin => {
      if (c.id !== checkinId) return c;
      if (platform === 'bluesky') {
        return {
          ...c,
          blueskyPost: {
            ...(c.blueskyPost || { status: 'draft' }),
            text: value,
          },
        };
      }
      if (platform === 'facebook') {
        return {
          ...c,
          facebookPost: {
            ...(c.facebookPost || { status: 'draft', mediaUrl: c.photoUrl }),
            text: value,
          },
        };
      }
      return {
        ...c,
        instagramPost: {
          ...(c.instagramPost || { status: c.photoUrl ? 'draft' : 'skipped', mediaUrl: c.photoUrl }),
          caption: value,
        },
      };
    };

    setSelectedCheckin((prev) => (prev ? applyPatch(prev) : prev));
    setPulledCheckins((prev) => prev.map(applyPatch));
    setCheckins((prev) => prev.map(applyPatch));
  };

  // Stage 2 Standalone: Generate / Regenerate copy draft for a checkin without publishing
  const handleRegenerateCopy = async (
    checkin: Checkin,
    tone: PostTone,
    customToneNotes?: string,
    personalityOverride?: string
  ) => {
    setIsGenerating(true);
    const label = POST_TONES.find((t) => t.id === tone)?.label || tone;
    const activePersonalityId =
      personalityOverride !== undefined
        ? personalityOverride
        : (checkin.personality ?? credentials?.content?.defaultPersonality ?? 'none');
    const activePersonaObj = activePersonalityId !== 'none'
      ? personalities.find((p) => p.id === activePersonalityId)
      : null;

    try {
      const res = await fetch('/api/generate-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...checkin,
          tone,
          personality: activePersonalityId,
          customToneNotes,
          saveDraft: true
        }),
      });
      const data = await res.json();

      if (res.ok && data.success && data.result) {
        const updated: Checkin = data.checkin || {
          ...checkin,
          tone: data.result.tone || tone,
          personality: data.result.personality || activePersonalityId,
          personalityLabel: data.result.personalityLabel,
          customToneNotes: data.result.customToneNotes ?? customToneNotes,
          hookTitle: data.result.hookTitle,
          tastingSummary: data.result.tastingSummary,
          blueskyPost: {
            status: checkin.blueskyPost?.status || 'draft',
            text: data.result.blueskyText,
            breweryMention: data.result.blueskyBreweryMention || null,
          },
          instagramPost: {
            status: checkin.instagramPost?.status || (checkin.photoUrl ? 'draft' : 'skipped'),
            caption: data.result.instagramCaption,
            mediaUrl: checkin.photoUrl,
          },
          facebookPost: {
            status: checkin.facebookPost?.status || 'draft',
            text: data.result.facebookText,
            mediaUrl: checkin.photoUrl,
          },
        };

        setSelectedCheckin(updated);
        setPulledCheckins((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setCheckins((prev) => {
          const exists = prev.some((c) => c.id === updated.id);
          return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
        });
        showToast(
          activePersonaObj
            ? `Stage 2: Generated draft as ${activePersonaObj.name} for "${updated.beerName}". Review before posting.`
            : `Stage 2: Generated ${label.toLowerCase()} draft for "${updated.beerName}". Review before posting.`
        );
      } else {
        showToast(`Copy generation failed: ${data.error || 'Please try again.'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Copy generation failed: ${err.message}`, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Stage 3 Standalone: Publish reviewed Bluesky draft (including optional explicit repost override)
  const handlePublishBluesky = async (text: string, checkinId: string, allowRepost = false) => {
    setIsPublishing(true);
    try {
      const sourceCheckin =
        (selectedCheckin?.id === checkinId ? selectedCheckin : null) ||
        pulledCheckins.find((c) => c.id === checkinId) ||
        checkins.find((c) => c.id === checkinId);

      const res = await fetch('/api/publish/bluesky', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          checkinId,
          photoUrl: sourceCheckin?.photoUrl ?? null,
          checkin: sourceCheckin,
          allowRepost
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        const hasImg = Boolean(data.result?.hasImage);
        const isVerified = Boolean(data.result?.verified);
        showToast(
          data.repostOverride
            ? `Reposted new Bluesky post (override)${hasImg ? ' with photo' : ''}${isVerified ? ' (verified live)' : ''}!`
            : `Stage 3: Published to Bluesky${hasImg ? ' with photo' : ''}${isVerified ? ' (verified live)' : ''}!`
        );
        const applyBlueskyPublish = (c: Checkin): Checkin =>
          c.id !== checkinId
            ? c
            : {
                ...c,
                alreadyPosted: true,
                postedPlatforms: Array.from(new Set([...(c.postedPlatforms || []), 'bluesky'])),
                blueskyPost: {
                  ...(c.blueskyPost || { text }),
                  text,
                  status: 'published',
                  postedAt: data.result?.postedAt || new Date().toISOString(),
                  uri: data.result?.uri,
                  cid: data.result?.cid,
                  postUrl: data.result?.postUrl,
                  mediaUrl: data.result?.mediaUrl ?? c.photoUrl ?? null,
                  hasImage: hasImg,
                  verified: isVerified,
                  mode: data.result?.mode,
                },
              };

        setSelectedCheckin((prev) => (prev ? applyBlueskyPublish(prev) : prev));
        setPulledCheckins((prev) => prev.map(applyBlueskyPublish));
        await fetchData();
      } else if (res.status === 409 || data.duplicateBlocked) {
        showToast(data.error || 'Duplicate blocked: this check-in has already been posted to Bluesky.', 'info');
        await fetchData();
      } else {
        showToast(`Bluesky publish failed: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Bluesky publish error: ${err.message}`, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  // Stage 4 Standalone: Publish & verify reviewed Instagram draft
  const handlePublishInstagram = async (caption: string, photoUrl: string | null, checkinId: string) => {
    setIsPublishing(true);
    try {
      const sourceCheckin =
        (selectedCheckin?.id === checkinId ? selectedCheckin : null) ||
        pulledCheckins.find((c) => c.id === checkinId) ||
        checkins.find((c) => c.id === checkinId);

      const res = await fetch('/api/publish/instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption, photoUrl, checkinId, checkin: sourceCheckin }),
      });
      const data = await res.json();

      const applyInstaResult = (c: Checkin): Checkin =>
        c.id !== checkinId
          ? c
          : {
              ...c,
              alreadyPosted: data.result?.status === 'published' ? true : c.alreadyPosted,
              instagramPost: {
                ...(c.instagramPost || { caption }),
                caption,
                status: data.result?.status || (res.ok ? 'published' : 'failed'),
                postedAt: data.result?.postedAt || null,
                mediaUrl: data.result?.mediaUrl ?? photoUrl,
                mediaId: data.result?.mediaId,
                permalink: data.result?.permalink,
                verified: Boolean(data.result?.verified),
                reason: data.result?.reason,
                message: data.result?.message || data.error,
                mode: data.result?.mode,
              },
            };

      setSelectedCheckin((prev) => (prev ? applyInstaResult(prev) : prev));
      setPulledCheckins((prev) => prev.map(applyInstaResult));

      if (res.ok && data.success) {
        if (data.result?.status === 'skipped') {
          showToast('Stage 4: Instagram skipped (no photo in Untappd check-in).', 'info');
        } else {
          showToast(
            `Stage 4: Published to Instagram${data.result?.verified ? ' and verified live!' : '!'}`
          );
        }
        await fetchData();
      } else if (res.status === 409 || data.duplicateBlocked) {
        showToast(data.error || 'Duplicate blocked: this check-in has already been posted to Instagram.', 'info');
        await fetchData();
      } else {
        showToast(data.error || 'Instagram publish could not be completed.', 'error');
        await fetchData();
      }
    } catch (err: any) {
      showToast(`Instagram publish error: ${err.message}`, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  // Stage 5 Standalone: Publish & verify reviewed Facebook draft
  const handlePublishFacebook = async (text: string, photoUrl: string | null, checkinId: string) => {
    setIsPublishing(true);
    try {
      const sourceCheckin =
        (selectedCheckin?.id === checkinId ? selectedCheckin : null) ||
        pulledCheckins.find((c) => c.id === checkinId) ||
        checkins.find((c) => c.id === checkinId);

      const res = await fetch('/api/publish/facebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, photoUrl, checkinId, checkin: sourceCheckin }),
      });
      const data = await res.json();

      const applyFacebookResult = (c: Checkin): Checkin =>
        c.id !== checkinId
          ? c
          : {
              ...c,
              alreadyPosted: data.result?.status === 'published' ? true : c.alreadyPosted,
              facebookPost: {
                ...(c.facebookPost || { text }),
                text,
                status: data.result?.status || (res.ok ? 'published' : 'failed'),
                postedAt: data.result?.postedAt || null,
                mediaUrl: data.result?.mediaUrl ?? photoUrl,
                hasImage: Boolean(data.result?.hasImage),
                postId: data.result?.postId,
                permalink: data.result?.permalink,
                verified: Boolean(data.result?.verified),
                reason: data.result?.reason,
                message: data.result?.message || data.error,
                mode: data.result?.mode,
              },
            };

      setSelectedCheckin((prev) => (prev ? applyFacebookResult(prev) : prev));
      setPulledCheckins((prev) => prev.map(applyFacebookResult));

      if (res.ok && data.success) {
        const hasImg = Boolean(data.result?.hasImage);
        showToast(
          `Stage 5: Published to Facebook${hasImg ? ' with photo' : ''}${data.result?.verified ? ' and verified live!' : '!'}`
        );
        await fetchData();
      } else if (res.status === 409 || data.duplicateBlocked) {
        showToast(data.error || 'Duplicate blocked: this check-in has already been posted to Facebook.', 'info');
        await fetchData();
      } else {
        showToast(data.error || 'Facebook publish could not be completed.', 'error');
        await fetchData();
      }
    } catch (err: any) {
      showToast(`Facebook publish error: ${err.message}`, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  // Verify live post presence on Bluesky, Instagram, or Facebook page
  const handleVerifyPost = async (checkin: Checkin, platform: 'bluesky' | 'instagram' | 'facebook') => {
    try {
      const payload =
        platform === 'bluesky'
          ? { platform, uri: checkin.blueskyPost?.uri }
          : platform === 'instagram'
          ? {
              platform,
              mediaId: checkin.instagramPost?.mediaId,
              permalink: checkin.instagramPost?.permalink,
            }
          : {
              platform,
              postId: checkin.facebookPost?.postId,
              permalink: checkin.facebookPost?.permalink,
            };
      const res = await fetch('/api/verify-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      const label = platform === 'bluesky' ? 'Bluesky' : platform === 'instagram' ? 'Instagram' : 'Facebook';
      if (res.ok && data.success && data.verified) {
        showToast(
          platform === 'bluesky'
            ? `Verified live on Bluesky${data.hasImage ? ' (image confirmed)' : ''}!`
            : `Verified live on ${label}!`
        );
      } else {
        showToast(
          data.error || `Could not confirm post live on ${label}.`,
          'info'
        );
      }
    } catch (err: any) {
      showToast(`Live check failed: ${err.message}`, 'error');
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
        handleRunStageScrape(newCreds.polling?.checkFromDate ?? null, true);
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
      } else if (res.status === 409 || data.duplicateBlocked) {
        showToast(data.error || 'Duplicate blocked: this beer check-in has already been posted.', 'info');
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

  // Scan Bluesky posts for comments, look up beer details, and draft or auto-reply
  const handleScanBlueskyComments = async (autoReply: boolean) => {
    setIsCheckingComments(true);
    try {
      const res = await fetch('/api/bluesky/comments/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoReply }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBlueskyComments(data.comments || []);
        setLastCommentsCheckedAt(data.lastCheckedAt || new Date().toISOString());
        setCommentsLastError(null);
        await fetchData();
        if (data.repliedCount > 0) {
          showToast(`Checked ${data.scannedPosts} Bluesky posts and replied live to ${data.repliedCount} comment(s)!`);
        } else if (data.draftedCount > 0) {
          showToast(`Found ${data.discoveredComments} comment(s) and drafted ${data.draftedCount} British English reply!`);
        } else {
          showToast(`Checked ${data.scannedPosts} Bluesky posts — ${data.discoveredComments} comment(s) tracked.`, 'info');
        }
      } else {
        setCommentsLastError(data.error || 'Could not scan Bluesky comments.');
        showToast(`Bluesky comment check failed: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      setCommentsLastError(err.message);
      showToast(`Bluesky comment check error: ${err.message}`, 'error');
    } finally {
      setIsCheckingComments(false);
    }
  };

  const handleRegenerateCommentReply = async (commentUri: string) => {
    setBusyCommentUri(commentUri);
    try {
      const res = await fetch('/api/bluesky/comments/generate-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentUri, forceLookup: true }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.comment) {
        setBlueskyComments((prev) => prev.map((c) => (c.commentUri === commentUri ? data.comment : c)));
        showToast('Refreshed beer lookup & British English reply draft!');
      } else {
        showToast(`Could not regenerate reply: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Reply generation error: ${err.message}`, 'error');
    } finally {
      setBusyCommentUri(null);
    }
  };

  const handlePublishCommentReply = async (commentUri: string, replyText: string) => {
    setBusyCommentUri(commentUri);
    try {
      const res = await fetch('/api/bluesky/comments/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentUri, replyText }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.comment) {
        setBlueskyComments((prev) => prev.map((c) => (c.commentUri === commentUri ? data.comment : c)));
        showToast(`Posted conversational reply live on Bluesky${data.comment.verified ? ' (verified)' : ''}!`);
        await fetchData();
      } else {
        showToast(`Could not post reply: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Post reply error: ${err.message}`, 'error');
    } finally {
      setBusyCommentUri(null);
    }
  };

  const handleUpdateBlueskyMonitor = async (settings: {
    autoReplyComments?: boolean;
    commentPollIntervalMinutes?: number;
  }) => {
    try {
      const res = await fetch('/api/preferences/bluesky-monitor', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.success && data.bluesky) {
        setCredentials((prev) =>
          prev
            ? {
                ...prev,
                bluesky: {
                  ...prev.bluesky,
                  autoReplyComments: data.bluesky.autoReplyComments,
                  commentPollIntervalMinutes: data.bluesky.commentPollIntervalMinutes,
                },
              }
            : prev
        );
        showToast(
          `Bluesky monitor updated: every ${data.bluesky.commentPollIntervalMinutes}m (${data.bluesky.autoReplyComments ? 'Auto-Reply On' : 'Draft Review'}).`
        );
      } else {
        showToast(`Monitor update failed: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Monitor update error: ${err.message}`, 'error');
    }
  };

  // ---------------- BLUESKY COMMUNITY DISCOVERY HANDLERS ---------------- //

  const handleScanDiscoverNow = async () => {
    setIsScanningDiscover(true);
    try {
      const res = await fetch('/api/bluesky/discover/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok && data.success && data.state) {
        setDiscoverState({
          settings: data.state.settings,
          hashtags: data.state.hashtags || [],
          suggestedHashtags: data.state.suggestedHashtags || [],
          posts: data.state.posts || [],
          repliedHistoryCount: data.repliedHistoryCount,
          likesProfile: data.state.likesProfile,
        });
        const learnedMsg = data.newlyLearnedTags?.length
          ? ` Learned ${data.newlyLearnedTags.length} new hashtag${data.newlyLearnedTags.length === 1 ? '' : 's'}!`
          : '';
        const likesMsg = data.likesSync?.likesScanned
          ? ` Analysed ${data.likesSync.likesScanned} liked posts.`
          : '';
        showToast(
          data.discoveredCount > 0
            ? `Found ${data.discoveredCount} beer check-in${data.discoveredCount === 1 ? '' : 's'} and drafted ${data.draftedCount} reply box item${data.draftedCount === 1 ? '' : 's'}.${learnedMsg}${likesMsg}`
            : `Scanned ${data.scannedTags?.length || 0} hashtags, ${data.scannedTopics?.length || 0} topics & ${data.scannedAuthors?.length || 0} liked accounts — no new beer check-ins right now.${learnedMsg}${likesMsg}`,
          data.discoveredCount > 0 ? 'success' : 'info'
        );
      } else if (res.status === 409) {
        showToast(data.message || 'A Bluesky discovery scan is already running.', 'info');
      } else {
        showToast(`Bluesky discovery scan failed: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Bluesky discovery scan error: ${err.message}`, 'error');
    } finally {
      setIsScanningDiscover(false);
    }
  };

  const handleUpdateDiscoverSettings = async (patch: {
    enabled?: boolean;
    intervalMinutes?: number;
    lookbackHours?: number;
    autoResearchTopMatches?: boolean;
    defaultPersonality?: string;
  }) => {
    try {
      const res = await fetch('/api/bluesky/discover/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.success && data.settings) {
        setDiscoverState((prev) => (prev ? { ...prev, settings: data.settings } : prev));
        showToast(
          data.settings.enabled
            ? `Discovery schedule set to every ${data.settings.intervalMinutes === 60 ? 'hour' : `${data.settings.intervalMinutes}m`} (${data.settings.lookbackHours}h window).`
            : 'Hourly Bluesky discovery paused.'
        );
      } else {
        showToast(`Could not update discovery settings: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Discovery settings error: ${err.message}`, 'error');
    }
  };

  const handleResearchDiscoverPost = async (uri: string, personality: string, forceResearch: boolean) => {
    setBusyDiscoverUri(uri);
    try {
      const res = await fetch('/api/bluesky/discover/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uri, personality, forceResearch }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.post) {
        setDiscoverState((prev) =>
          prev
            ? { ...prev, posts: prev.posts.map((p) => (p.uri === uri ? data.post : p)) }
            : prev
        );
        showToast('Researched beer and updated your review draft!');
      } else {
        if (data.post) {
          setDiscoverState((prev) =>
            prev
              ? { ...prev, posts: prev.posts.map((p) => (p.uri === uri ? data.post : p)) }
              : prev
          );
        }
        showToast(`Research & draft failed: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Research error: ${err.message}`, 'error');
    } finally {
      setBusyDiscoverUri(null);
    }
  };

  const handleApproveDiscoverReply = async (uri: string, replyText: string) => {
    setBusyDiscoverUri(uri);
    try {
      const res = await fetch('/api/bluesky/discover/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uri, replyText }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.post) {
        setDiscoverState((prev) =>
          prev
            ? { ...prev, posts: prev.posts.map((p) => (p.uri === uri ? data.post : p)) }
            : prev
        );
        showToast(`Posted reply live to @${data.post.authorHandle}!`);
        fetch('/api/bluesky/discover')
          .then((r) => r.json())
          .then((d) => {
            if (d.success) {
              setDiscoverState({
                settings: d.settings,
                hashtags: d.hashtags || [],
                suggestedHashtags: d.suggestedHashtags || [],
                posts: d.posts || [],
                repliedHistoryCount: d.repliedHistoryCount,
                likesProfile: d.likesProfile,
              });
            }
          })
          .catch(() => {});
      } else if (res.status === 409) {
        if (data.post) {
          setDiscoverState((prev) =>
            prev
              ? { ...prev, posts: prev.posts.map((p) => (p.uri === uri ? data.post : p)) }
              : prev
          );
        }
        showToast(data.error || 'Already replied to this Bluesky post.', 'info');
      } else {
        showToast(`Could not post reply: ${data.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showToast(`Reply error: ${err.message}`, 'error');
    } finally {
      setBusyDiscoverUri(null);
    }
  };

  const handleUpdateDiscoverPostStatus = async (uri: string, status: 'dismissed' | 'draft' | 'new') => {
    setBusyDiscoverUri(uri);
    try {
      const res = await fetch('/api/bluesky/discover/post-status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uri, status }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.post) {
        setDiscoverState((prev) =>
          prev
            ? { ...prev, posts: prev.posts.map((p) => (p.uri === uri ? data.post : p)) }
            : prev
        );
        showToast(status === 'dismissed' ? 'Post dismissed from review queue.' : 'Post restored to review queue.', 'info');
      } else {
        showToast(data.error || 'Could not update post status.', 'error');
      }
    } catch (err: any) {
      showToast(`Status update error: ${err.message}`, 'error');
    } finally {
      setBusyDiscoverUri(null);
    }
  };

  const handleAddDiscoverHashtag = async (tag: string, notes?: string) => {
    try {
      const res = await fetch('/api/bluesky/discover/hashtags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag, notes }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDiscoverState((prev) =>
          prev
            ? { ...prev, hashtags: data.hashtags || [], suggestedHashtags: data.suggestedHashtags || [] }
            : prev
        );
        showToast(`Added #${tag.replace(/^#+/, '').toLowerCase()} to discovery hashtags.`);
      } else {
        showToast(data.error || 'Could not add hashtag.', 'error');
      }
    } catch (err: any) {
      showToast(`Add hashtag error: ${err.message}`, 'error');
    }
  };

  const handleToggleDiscoverHashtag = async (tag: string, enabled: boolean) => {
    try {
      const res = await fetch(`/api/bluesky/discover/hashtags/${encodeURIComponent(tag)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDiscoverState((prev) =>
          prev
            ? { ...prev, hashtags: data.hashtags || [], suggestedHashtags: data.suggestedHashtags || [] }
            : prev
        );
      }
    } catch (err: any) {
      showToast(`Toggle hashtag error: ${err.message}`, 'error');
    }
  };

  const handleDeleteDiscoverHashtag = async (tag: string) => {
    try {
      const res = await fetch(`/api/bluesky/discover/hashtags/${encodeURIComponent(tag)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDiscoverState((prev) =>
          prev
            ? { ...prev, hashtags: data.hashtags || [], suggestedHashtags: data.suggestedHashtags || [] }
            : prev
        );
        showToast(`Removed #${tag} from active hashtags.`, 'info');
      }
    } catch (err: any) {
      showToast(`Delete hashtag error: ${err.message}`, 'error');
    }
  };

  const handleDismissDiscoverSuggestion = async (tag: string) => {
    try {
      const res = await fetch(`/api/bluesky/discover/hashtags/${encodeURIComponent(tag)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dismissSuggestion: true }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDiscoverState((prev) =>
          prev
            ? { ...prev, hashtags: data.hashtags || [], suggestedHashtags: data.suggestedHashtags || [] }
            : prev
        );
      }
    } catch (err: any) {
      showToast(`Ignore hashtag error: ${err.message}`, 'error');
    }
  };

  const pendingBlueskyComments = blueskyComments.filter((c) => c.status !== 'replied').length;
  const pendingDiscoverCount = (discoverState?.posts || []).filter(
    (p) => p.status === 'new' || p.status === 'draft' || p.status === 'failed'
  ).length;

  // Calculate live stats
  const stats = {
    totalCheckins: checkins.length,
    blueskyPosts: checkins.filter((c) => c.blueskyPost?.status === 'published').length,
    instagramPosts: checkins.filter((c) => c.instagramPost?.status === 'published').length,
    facebookPosts: checkins.filter((c) => c.facebookPost?.status === 'published').length,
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
        pendingBlueskyComments={pendingBlueskyComments}
        pendingDiscoverCount={pendingDiscoverCount}
        postedCount={postedTracker?.summary?.totalPosted ?? postedTracker?.history?.length ?? 0}
      />

      {/* Main Content Viewport */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Agent Runner & Individual Pipeline Controls */}
        <AgentRunner
          isRunning={isRunningAgent}
          activeStep={activeAgentStep}
          onRunAgent={handleRunAgent}
          onRunStageScrape={() => handleRunStageScrape()}
          onRunStageGenerate={() => {
            if (!selectedCheckin) return;
            const tone = selectedCheckin.tone || credentials?.content?.defaultTone || 'vibrant';
            const notes = selectedCheckin.customToneNotes ?? credentials?.content?.customToneNotes ?? '';
            const persona = selectedCheckin.personality ?? credentials?.content?.defaultPersonality ?? 'none';
            handleRegenerateCopy(selectedCheckin, tone, notes, persona);
          }}
          onRunStageBluesky={() => {
            if (!selectedCheckin?.blueskyPost?.text) return;
            handlePublishBluesky(selectedCheckin.blueskyPost.text, selectedCheckin.id);
          }}
          onRunStageInstagram={() => {
            if (!selectedCheckin?.photoUrl || !selectedCheckin?.instagramPost?.caption) return;
            handlePublishInstagram(selectedCheckin.instagramPost.caption, selectedCheckin.photoUrl, selectedCheckin.id);
          }}
          onRunStageFacebook={() => {
            if (!selectedCheckin?.facebookPost?.text) return;
            handlePublishFacebook(selectedCheckin.facebookPost.text, selectedCheckin.photoUrl, selectedCheckin.id);
          }}
          isPullingStage={isPullingStage}
          isGeneratingStage={isGenerating}
          isPublishingStage={isPublishing}
          selectedCheckin={selectedCheckin}
          pulledCount={pulledCheckins.length}
          credentials={credentials}
          defaultTone={credentials?.content?.defaultTone || 'vibrant'}
          onChangeDefaultTone={handleChangeDefaultTone}
          personalities={personalities}
          defaultPersonality={credentials?.content?.defaultPersonality || 'none'}
          onChangeDefaultPersonality={handleChangeDefaultPersonality}
          checkFromDate={credentials?.polling?.checkFromDate || null}
          onChangeCheckFromDate={handleChangeCheckFromDate}
          onTogglePolling={handleTogglePolling}
          onOpenNewCheckinModal={() => setIsNewCheckinModalOpen(true)}
          onOpenCredentials={() => setIsCredentialsModalOpen(true)}
          stats={stats}
        />

        {/* Tab 1: Live Review & Post Transformation Studio */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <PulledCheckinsList
              checkins={pulledCheckins}
              windowRange={pulledWindow}
              scrapeMeta={scrapeMeta}
              scrapeError={scrapeError}
              selectedCheckinId={selectedCheckin?.id || ''}
              isPulling={isPullingStage}
              onPullCheckins={() => handleRunStageScrape()}
              onQuickSetFromDate={(dateStr) => handleChangeCheckFromDate(dateStr)}
              onSelectCheckin={(c) => {
                setSelectedCheckin(c);
              }}
              onGenerateForCheckin={(c) => {
                setSelectedCheckin(c);
                const tone = c.tone || credentials?.content?.defaultTone || 'vibrant';
                const notes = c.customToneNotes ?? credentials?.content?.customToneNotes ?? '';
                const persona = c.personality ?? credentials?.content?.defaultPersonality ?? 'none';
                handleRegenerateCopy(c, tone, notes, persona);
              }}
            />

            <CheckinViewer
              checkin={selectedCheckin}
              defaultTone={credentials?.content?.defaultTone || 'vibrant'}
              personalities={personalities}
              defaultPersonality={credentials?.content?.defaultPersonality || 'none'}
              onRegenerateCopy={handleRegenerateCopy}
              onResearchPersonality={handleResearchPersonality}
              onUpdateDraftText={handleUpdateDraftText}
              onPublishBluesky={handlePublishBluesky}
              onPublishInstagram={handlePublishInstagram}
              onPublishFacebook={handlePublishFacebook}
              onVerifyPost={handleVerifyPost}
              facebookHandle={credentials?.facebook?.username || 'hoplogger101@gmail.com'}
              isGenerating={isGenerating}
              isPublishing={isPublishing}
              isResearchingPersonality={isResearchingPersonality}
            />

            <PostedBeersTracker
              tracker={postedTracker}
              compact
              onInspectCheckin={(checkinId) => {
                const match =
                  checkins.find((c) => c.id === checkinId) ||
                  pulledCheckins.find((c) => c.id === checkinId);
                if (match) {
                  setSelectedCheckin(match);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            />

            <BlueskyCommentsPanel
              comments={blueskyComments}
              lastCheckedAt={lastCommentsCheckedAt}
              lastError={commentsLastError}
              autoReplyComments={credentials?.bluesky?.autoReplyComments ?? true}
              commentPollIntervalMinutes={credentials?.bluesky?.commentPollIntervalMinutes ?? 5}
              isScanning={isCheckingComments}
              busyCommentUri={busyCommentUri}
              onScanComments={handleScanBlueskyComments}
              onRegenerateReply={handleRegenerateCommentReply}
              onPublishReply={handlePublishCommentReply}
              onUpdateMonitorSettings={handleUpdateBlueskyMonitor}
            />

            {/* Quick switcher list */}
            <CheckinsHistory
              checkins={checkins}
              selectedCheckinId={selectedCheckin?.id || ''}
              untappdUser={credentials?.untappd?.username || 'Albiwan'}
              checkFromDate={credentials?.polling?.checkFromDate || null}
              onSelectCheckin={(c) => {
                setSelectedCheckin(c);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}

        {/* Tab: Dedicated Posted Beers Tracker */}
        {activeTab === 'tracker' && (
          <div className="space-y-6">
            <PostedBeersTracker
              tracker={postedTracker}
              onInspectCheckin={(checkinId) => {
                const match =
                  checkins.find((c) => c.id === checkinId) ||
                  pulledCheckins.find((c) => c.id === checkinId);
                if (match) {
                  setSelectedCheckin(match);
                  setActiveTab('dashboard');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            />
          </div>
        )}

        {/* Tab: Dedicated Bluesky Comment Monitor & Replies */}
        {activeTab === 'bluesky' && (
          <div className="space-y-6">
            <BlueskyCommentsPanel
              comments={blueskyComments}
              lastCheckedAt={lastCommentsCheckedAt}
              lastError={commentsLastError}
              autoReplyComments={credentials?.bluesky?.autoReplyComments ?? true}
              commentPollIntervalMinutes={credentials?.bluesky?.commentPollIntervalMinutes ?? 5}
              isScanning={isCheckingComments}
              busyCommentUri={busyCommentUri}
              onScanComments={handleScanBlueskyComments}
              onRegenerateReply={handleRegenerateCommentReply}
              onPublishReply={handlePublishCommentReply}
              onUpdateMonitorSettings={handleUpdateBlueskyMonitor}
            />
          </div>
        )}

        {/* Tab: Bluesky Beer Discovery & Review Box */}
        {activeTab === 'discover' && (
          <div className="space-y-6">
            <BlueskyDiscoverPanel
              discoverState={discoverState}
              personalities={personalities}
              isScanning={isScanningDiscover}
              busyPostUri={busyDiscoverUri}
              onScanNow={handleScanDiscoverNow}
              onUpdateSettings={handleUpdateDiscoverSettings}
              onResearchAndDraft={handleResearchDiscoverPost}
              onApproveReply={handleApproveDiscoverReply}
              onUpdatePostStatus={handleUpdateDiscoverPostStatus}
              onAddHashtag={handleAddDiscoverHashtag}
              onToggleHashtag={handleToggleDiscoverHashtag}
              onDeleteHashtag={handleDeleteDiscoverHashtag}
              onDismissSuggestion={handleDismissDiscoverSuggestion}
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
              checkFromDate={credentials?.polling?.checkFromDate || null}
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

          <div className="flex flex-wrap items-center gap-4">
            <span>Untappd: <strong className="text-stone-300">@{credentials?.untappd?.username || 'Albiwan'}</strong></span>
            <span>Bluesky: <strong className="text-stone-300">{credentials?.bluesky?.identifier || 'hoplogger.bsky.social'}</strong></span>
            <span>Instagram: <strong className="text-stone-300">{credentials?.instagram?.username || 'hoplogger101@gmail.com'}</strong></span>
            <span>Facebook: <strong className="text-stone-300">{credentials?.facebook?.username || 'hoplogger101@gmail.com'}</strong></span>
            <span aria-hidden="true" className="text-stone-700">|</span>
            <a
              href={/^https?:\/\//i.test(credentials?.legal?.privacyPolicyUrl || '') ? credentials?.legal?.privacyPolicyUrl : '/privacy-policy'}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-amber-400 transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href={/^https?:\/\//i.test(credentials?.legal?.termsOfServiceUrl || '') ? credentials?.legal?.termsOfServiceUrl : '/terms-of-service'}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-amber-400 transition-colors"
            >
              Terms of Service
            </a>
            <a
              href={/^https?:\/\//i.test(credentials?.legal?.dataDeletionUrl || '') ? credentials?.legal?.dataDeletionUrl : '/data-deletion'}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-amber-400 transition-colors"
            >
              User Data Deletion
            </a>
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
        personalities={personalities}
        onResearchPersonality={handleResearchPersonality}
        onDeletePersonality={handleDeletePersonality}
        isResearchingPersonality={isResearchingPersonality}
      />

      {/* New Check-in Simulation Modal */}
      <NewCheckinModal
        isOpen={isNewCheckinModalOpen}
        onClose={() => setIsNewCheckinModalOpen(false)}
        onSubmit={handleSubmitNewCheckin}
        isSubmitting={isSubmittingCheckin}
        defaultTone={credentials?.content?.defaultTone || 'vibrant'}
        personalities={personalities}
        defaultPersonality={credentials?.content?.defaultPersonality || 'none'}
      />
    </div>
  );
}
