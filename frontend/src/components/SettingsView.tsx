import { 
  fetchLatestRelease, 
  downloadApkInternally, 
  type ReleaseInfo, 
  checkScraperUpdate, 
  applyScraperUpdate, 
  type ScraperUpdateStatus, 
  getInstalledScraperInfo, 
  type InstalledScraperInfo,
  isNewerVersion
} from '../utils/updaterService';
import React, { useState, useEffect } from 'react';
import { db, getUserProfile, saveUserProfile, type JobApplication, type UserProfile } from '../db/schema';
import { useUIStore, type AppTheme } from '../store/useUIStore';
import { adapters } from '../adapters';
import { ConfirmModal } from './ConfirmModal';
import { 
  AI_PROVIDERS, 
  autoDetectWorkingModel, 
  type AIProviderId 
} from '../utils/aiService';
import { 
  Clock, 
  Database, 
  Sliders, 
  Trash2, 
  Check, 
  RefreshCw, 
  Globe, 
  Sun, 
  Moon, 
  Monitor, 
  Palette, 
  Sparkles, 
  Key, 
  Cpu, 
  Zap, 
  Save, 
  Eye, 
  EyeOff, 
  ExternalLink,
  Wand2,
  Info,
  ChevronDown,
  ChevronUp,
  Download,
  CheckCircle2,
  AlertCircle,
  Server,
  Wifi
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import {
  getBackendUrl,
  setBackendUrl,
  pingBackend,
  fetchScrapersList,
  installScraperEngine,
  selectActiveScraper,
  deleteInstalledScraper,
  type InstalledScraperEntry
} from '../utils/backendService';

const CURRENT_VERSION = 'v0.0.1';

export const SettingsView: React.FC = () => {
  const { 
    defaultReminderDays, 
    setDefaultReminderDays, 
    enabledAdapters, 
    toggleAdapter, 
    activeScraperId,
    setActiveScraperId,
    theme, 
    setTheme 
  } = useUIStore();

  // Detect if running inside Android APK (Capacitor native container)
  const isAndroidApk = Capacitor.isNativePlatform() || 
                       Capacitor.getPlatform() === 'android' || 
                       (typeof window !== 'undefined' && typeof (window as any).NativeUpdater !== 'undefined');

  const [activeSubTab, setActiveSubTab] = useState<'ai' | 'scrapers' | 'preferences' | 'database' | 'about'>('ai');
  
  // Accordion Expand/Shrink state for Android APK layout
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    ai: true,
    scrapers: false,
    preferences: false,
    database: false,
    about: false,
  });

  const toggleSection = (id: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const allExpanded = Object.values(expandedSections).every(Boolean);

  const handleToggleAll = () => {
    const nextState = !allExpanded;
    setExpandedSections({
      ai: nextState,
      scrapers: nextState,
      preferences: nextState,
      database: nextState,
      about: nextState,
    });
  };
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [dbSuccessMessage, setDbSuccessMessage] = useState<string | null>(null);
  const [jobspyStatus, setJobspyStatus] = useState<'checking' | 'running' | 'offline'>('checking');
  const [backendUrl, setBackendUrlState] = useState<string>(getBackendUrl());
  const [isTestingBackend, setIsTestingBackend] = useState(false);
  const [backendPingResult, setBackendPingResult] = useState<{ ok: boolean; latencyMs?: number; version?: string; engine?: string; error?: string } | null>(null);
  const [installedScrapers, setInstalledScrapers] = useState<InstalledScraperEntry[]>([]);
  const [scrapersDir, setScrapersDir] = useState<string>('backend/scrapers');
  const [newScraperId, setNewScraperId] = useState('');
  const [newScraperName, setNewScraperName] = useState('');
  const [newScraperRepo, setNewScraperRepo] = useState('');
  const [isInstallingScraper, setIsInstallingScraper] = useState(false);
  const [scraperMgrMsg, setScraperMgrMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadScrapers = async () => {
    const res = await fetchScrapersList();
    if (res.ok && res.data) {
      setInstalledScrapers(res.data.scrapers || []);
      setScrapersDir(res.data.scrapers_dir || 'backend/scrapers');
      if (res.data.active_scraper) {
        setActiveScraperId(res.data.active_scraper);
      }
    }
  };

  const handleInstallScraper = async (id: string, name: string, repoUrl: string) => {
    setIsInstallingScraper(true);
    setScraperMgrMsg(null);
    const res = await installScraperEngine(id, name, repoUrl, true);
    setIsInstallingScraper(false);
    if (res.ok && res.data) {
      setActiveScraperId(res.data.active_scraper);
      setScraperMgrMsg({ text: `Installed and activated "${res.data.scraper.name}" in ${res.data.scraper.path}` });
      setNewScraperId('');
      setNewScraperName('');
      setNewScraperRepo('');
      await loadScrapers();
    } else {
      setScraperMgrMsg({ text: res.error || 'Failed to install scraper.', isError: true });
    }
  };

  const handleSelectScraper = async (id: string) => {
    setScraperMgrMsg(null);
    const res = await selectActiveScraper(id);
    if (res.ok && res.data) {
      setActiveScraperId(res.data.active_scraper);
      setScraperMgrMsg({ text: `Switched active scraper preference to "${res.data.scraper.name}".` });
    } else {
      setScraperMgrMsg({ text: res.error || 'Failed to switch scraper.', isError: true });
    }
  };

  const handleDeleteScraper = async (id: string) => {
    setScraperMgrMsg(null);
    const res = await deleteInstalledScraper(id);
    if (res.ok && res.data) {
      setActiveScraperId(res.data.active_scraper);
      setScraperMgrMsg({ text: `Deleted scraper "${id}" from backend/scrapers/.` });
      await loadScrapers();
    } else {
      setScraperMgrMsg({ text: res.error || 'Failed to delete scraper.', isError: true });
    }
  };

  const handleSaveAndTestBackend = async (overrideUrl?: string) => {
    const targetUrl = overrideUrl !== undefined ? overrideUrl : backendUrl;
    setBackendUrl(targetUrl);
    setBackendUrlState(targetUrl);
    setIsTestingBackend(true);
    setBackendPingResult(null);

    const res = await pingBackend(targetUrl);
    setBackendPingResult(res);
    setJobspyStatus(res.ok ? 'running' : 'offline');
    setIsTestingBackend(false);
  };
  // Scraper Check for Update State
  const [scraperUpdate, setScraperUpdate] = useState<ScraperUpdateStatus | null>(null);
  const [installedScraper, setInstalledScraper] = useState<InstalledScraperInfo>(getInstalledScraperInfo);
  const [isCheckingScraper, setIsCheckingScraper] = useState(false);
  const [isUpdatingScraper, setIsUpdatingScraper] = useState(false);
  const [scraperUpdateNotice, setScraperUpdateNotice] = useState<{ message: string; isError?: boolean } | null>(null);



  // AI Configuration State
  const [aiProvider, setAiProvider] = useState<AIProviderId>('gemini');
  const [expandedProvider, setExpandedProvider] = useState<AIProviderId | null>('gemini');
  const [aiApiKey, setAiApiKey] = useState('');



  const [aiBaseUrl, setAiBaseUrl] = useState('');
  const [aiModel, setAiModel] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectResult, setDetectResult] = useState<{ success: boolean; message: string; latencyMs: number; model?: string } | null>(null);

  // Database Management State
  const [allJobs, setAllJobs] = useState<JobApplication[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);

  // About & Update State
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [latestReleaseInfo, setLatestReleaseInfo] = useState<ReleaseInfo | null>(null);
  const [updateStatus, setUpdateStatus] = useState<{ checked: boolean; isLatest: boolean; latestTag?: string; releaseUrl?: string; error?: string } | null>(null);
  
  // In-App Download Progress State (No External Redirects)
  const [isDownloadingInternally, setIsDownloadingInternally] = useState(false);
  const [downloadPct, setDownloadPct] = useState(0);
  const [downloadMb, setDownloadMb] = useState('');
  const [downloadDone, setDownloadDone] = useState(false);

  useEffect(() => {
    // Load AI Config
    getUserProfile().then((p: UserProfile) => {
      const prov = (p.aiProvider as AIProviderId) || 'gemini';
      setAiProvider(prov);
      setExpandedProvider(prov);
      setAiApiKey(p.aiApiKey || '');
      setAiBaseUrl(p.aiBaseUrl || '');
      setAiModel(p.aiModel || '');
    });

    // Check JobScrap Backend via unified backendService
    pingBackend().then(res => {
      setJobspyStatus(res.ok ? 'running' : 'offline');
      if (res.ok) {
        setBackendPingResult(res);
        loadScrapers();
      }
    }).catch(() => setJobspyStatus('offline'));

    // Load Database Jobs
    db.jobs.toArray().then(setAllJobs);
  }, []);

  const selectedProviderConfig = AI_PROVIDERS.find(p => p.id === aiProvider) || AI_PROVIDERS[0];

  const handleAutoDetectModel = async (keyOverride?: string, provOverride?: AIProviderId) => {
    const key = keyOverride !== undefined ? keyOverride : aiApiKey;
    const prov = provOverride || aiProvider;
    
    setIsDetecting(true);
    setDetectResult(null);

    const result = await autoDetectWorkingModel(prov, key, aiBaseUrl);
    setDetectResult({
      success: result.success,
      message: result.message,
      latencyMs: result.latencyMs,
      model: result.workingModel
    });

    if (result.success && result.workingModel) {
      setAiModel(result.workingModel);
      // Auto-save active configuration
      await saveUserProfile({
        aiProvider: prov,
        aiApiKey: key,
        aiBaseUrl,
        aiModel: result.workingModel
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    }

    setIsDetecting(false);
  };

  const handleProviderToggle = (prov: AIProviderId) => {
    if (expandedProvider === prov) {
      // Collapse when clicked again
      setExpandedProvider(null);
      return;
    }
    
    // Expand and set active provider
    setExpandedProvider(prov);
    setAiProvider(prov);
    const cfg = AI_PROVIDERS.find(p => p.id === prov);
    if (cfg) {
      setAiModel(cfg.defaultModel);
      if (prov === 'custom' && !aiBaseUrl) {
        setAiBaseUrl('http://localhost:11434/v1');
      }
    }
    setDetectResult(null);
  };

  const handleSaveAIConfig = async () => {
    await saveUserProfile({
      aiProvider,
      aiApiKey,
      aiBaseUrl,
      aiModel: aiModel || selectedProviderConfig.defaultModel
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleCheckForUpdates = async () => {
    setIsCheckingUpdate(true);
    setUpdateStatus(null);
    setDownloadDone(false);
    try {
      const info = await fetchLatestRelease();
      setLatestReleaseInfo(info);
      if (info) {
        // Strict semver check: only prompt update if GitHub release is strictly higher than CURRENT_VERSION
        const hasUpdate = isNewerVersion(info.tag, CURRENT_VERSION);
        setUpdateStatus({
          checked: true,
          isLatest: !hasUpdate,
          latestTag: info.tag,
          releaseUrl: info.htmlUrl
        });
      }
    } catch (err) {
      setUpdateStatus({
        checked: true,
        isLatest: true,
        latestTag: CURRENT_VERSION,
        releaseUrl: 'https://github.com/bytebldr/jobfinder/releases'
      });
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleStartInternalDownload = async () => {
    setIsDownloadingInternally(true);
    setDownloadPct(0);
    setDownloadDone(false);

    const url = latestReleaseInfo?.apkDownloadUrl || `https://github.com/bytebldr/jobfinder/releases/download/${CURRENT_VERSION}/JobFinder-${CURRENT_VERSION}.apk`;
    const fileName = latestReleaseInfo?.apkFileName || `JobFinder-${CURRENT_VERSION}.apk`;

    const res = await downloadApkInternally(url, fileName, (pct, loaded, total) => {
      setDownloadPct(pct);
      setDownloadMb(`${loaded}MB / ${total}MB`);
    });

    setIsDownloadingInternally(false);
    if (res.success) {
      setDownloadDone(true);
    }
  };
  
  const handleCheckScraperUpdate = async () => {
    setIsCheckingScraper(true);
    setScraperUpdateNotice(null);
    try {
      const status = await checkScraperUpdate();
      setScraperUpdate(status);
    } finally {
      setIsCheckingScraper(false);
    }
  };

  const handleApplyScraperUpdate = async () => {
    setIsUpdatingScraper(true);
    setScraperUpdateNotice(null);
    try {
      const res = await applyScraperUpdate();
      setScraperUpdateNotice({ message: res.message, isError: !res.success });
      if (res.updatedInfo) {
        setInstalledScraper(res.updatedInfo);
      }
      const refreshed = await checkScraperUpdate();
      setScraperUpdate(refreshed);
    } catch (err) {
      setScraperUpdateNotice({ 
        message: (err as Error).message || 'Scraper update failed. Please check network.', 
        isError: true 
      });
    } finally {
      setIsUpdatingScraper(false);
    }
  };

  const handleDaysChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const days = parseInt(e.target.value, 10);
    if (!isNaN(days) && days > 0) {
      setDefaultReminderDays(days);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    }
  };

  const handleExportDatabase = async () => {
    setIsExporting(true);
    const jobs = await db.jobs.toArray();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(jobs, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `jobfinder_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setIsExporting(false);
    setDbSuccessMessage('Database exported successfully!');
    setTimeout(() => setDbSuccessMessage(null), 3000);
  };

  const handleImportDatabase = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const importedJobs = JSON.parse(event.target?.result as string);
        if (!Array.isArray(importedJobs)) throw new Error('Invalid file format. Expected JSON array of jobs.');

        let newCount = 0;
        let dupCount = 0;
        const currentJobs = await db.jobs.toArray();
        const existingKeys = new Set(currentJobs.map(j => `${String(j.company).toLowerCase()}__${String(j.role).toLowerCase()}`));

        for (const j of importedJobs) {
          if (!j.company || !j.role) continue;
          const key = `${String(j.company).toLowerCase()}__${String(j.role).toLowerCase()}`;
          if (existingKeys.has(key)) {
            dupCount++;
          } else {
            const sanitizedJob = {
              company: String(j.company || '').slice(0, 200),
              role: String(j.role || '').slice(0, 200),
              location: String(j.location || '').slice(0, 200),
              salary: j.salary ? String(j.salary).slice(0, 100) : undefined,
              sourceSite: String(j.sourceSite || 'Imported').slice(0, 100),
              dateApplied: String(j.dateApplied || new Date().toISOString().split('T')[0]),
              lastStatusChange: String(j.lastStatusChange || new Date().toISOString().split('T')[0]),
              status: (['Wishlist', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected', 'Withdrawn'].includes(j.status) ? j.status : 'Wishlist') as any,
              statusHistory: Array.isArray(j.statusHistory) ? j.statusHistory.map((h: any) => ({ status: h.status || 'Wishlist', date: String(h.date || new Date().toISOString()) })) : [],
              link: j.link ? String(j.link).slice(0, 1000) : '',
              notes: String(j.notes || '').slice(0, 10000),
              tags: Array.isArray(j.tags) ? j.tags.map(String).slice(0, 20) : [],
            };
            await db.jobs.add(sanitizedJob as any);
            existingKeys.add(key);
            newCount++;
          }
        }

        const updated = await db.jobs.toArray();
        setAllJobs(updated);
        setDbSuccessMessage(`Import complete: ${newCount} added, ${dupCount} skipped.`);
      } catch (err) {
        alert('Failed to import database file: ' + (err as Error).message);
      } finally {
        setIsImporting(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleClearDatabase = async () => {
    await db.jobs.clear();
    setAllJobs([]);
    setShowClearModal(false);
    setDbSuccessMessage('All application records have been permanently cleared.');
    setTimeout(() => setDbSuccessMessage(null), 3000);
  };

  const SUB_TABS = [
    { id: 'ai', label: 'AI Providers & API Keys', icon: Sparkles, color: 'text-cyan-400' },
    { id: 'scrapers', label: 'JobScrap Scrapers', icon: Sliders, color: 'text-indigo-400' },
    { id: 'preferences', label: 'Preferences & Theme', icon: Palette, color: 'text-purple-400' },
    { id: 'database', label: 'Database & Backups', icon: Database, color: 'text-emerald-400' },
    { id: 'about', label: 'About & Updates', icon: Info, color: 'text-sky-400' },
  ] as const;


  const renderAiSection = () => (
    <div className="space-y-5 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-text-primary font-display flex items-center space-x-2">
                    <Sparkles className="h-4 w-4 text-cyan-400" />
                    <span>AI Providers &amp; Auto-Detect Engine</span>
                  </h3>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    Click any provider below to expand and configure its API keys and active models inline.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSaveAIConfig}
                  className="btn-primary text-xs px-4 py-2 flex items-center space-x-1.5 font-bold cursor-pointer shrink-0"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saveSuccess ? 'Saved!' : 'Save Config'}</span>
                </button>
              </div>

              {saveSuccess && (
                <div className="p-3 rounded-xl border text-xs font-semibold flex items-center space-x-2 animate-fade-in" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--status-success)', borderColor: 'rgba(16, 185, 129, 0.25)' }}>
                  <Check className="h-4 w-4 shrink-0" />
                  <span>AI configuration saved successfully! Resume generation will use these live credentials.</span>
                </div>
              )}

              {/* Accordion Provider Cards List */}
              <div className="space-y-3">
                {AI_PROVIDERS.map((prov) => {
                  const isExpanded = expandedProvider === prov.id;
                  
                  return (
                    <div
                      key={prov.id}
                      className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                        isExpanded ? 'shadow-lg' : 'hover:border-cyan-500/30'
                      }`}
                      style={{
                        background: 'var(--bg-card)',
                        borderColor: isExpanded ? prov.badgeColor : 'var(--border-subtle)',
                      }}
                    >
                      {/* Provider Card Header */}
                      <div
                        onClick={() => handleProviderToggle(prov.id)}
                        className="p-3.5 sm:p-4 flex items-center justify-between cursor-pointer select-none"
                        style={{
                          background: isExpanded ? 'var(--sidebar-item-active)' : 'transparent'
                        }}
                      >
                        <div className="flex items-center space-x-3 min-w-0 flex-1">
                          <span 
                            className="w-3 h-3 rounded-full shrink-0 shadow-xs" 
                            style={{ background: prov.badgeColor }} 
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs sm:text-sm font-bold text-text-primary truncate font-display">
                                {prov.name}
                              </span>
                              <span 
                                className="text-[9px] font-bold px-1.5 py-0.2 rounded-md shrink-0"
                                style={{ background: 'var(--bg-surface-raised)', color: prov.badgeColor }}
                              >
                                {prov.badge}
                              </span>
                            </div>
                            <p className="text-[10px] sm:text-[11px] text-text-muted line-clamp-1 mt-0.5">
                              {prov.tagline}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0 ml-2">
                          {isExpanded && (
                            <span className="text-[10px] text-cyan-400 font-bold hidden sm:inline">Active</span>
                          )}
                          <div className="p-1 rounded-lg text-text-muted">
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </div>
                        </div>
                      </div>

                      {/* Inline Expanded Configuration Form */}
                      {isExpanded && (
                        <div className="p-4 sm:p-5 border-t space-y-4 animate-fade-in" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                          
                          {/* Top key link */}
                          <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                            <span className="text-xs font-semibold text-text-secondary">
                              Configure {prov.name} Credentials
                            </span>
                            {prov.keyDashboardUrl && (
                              <a
                                href={prov.keyDashboardUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-cyan-400 hover:underline flex items-center space-x-1"
                              >
                                <span>Get API Key</span>
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </div>

                          {/* API Key Input & Auto-Detect Button */}
                          {prov.id !== 'offline' && (
                            <div>
                              <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1.5 flex items-center justify-between">
                                <span className="flex items-center space-x-1.5">
                                  <Key className="h-3 w-3" />
                                  <span>API Key</span>
                                </span>
                                {prov.isFreeTier && (
                                  <span className="text-[10px] text-emerald-400 font-normal">✓ Free Tier Eligible</span>
                                )}
                              </label>

                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                <div className="relative flex-1 min-w-0">
                                  <input
                                    type={showApiKey ? 'text' : 'password'}
                                    placeholder={prov.keyPlaceholder}
                                    value={aiApiKey}
                                    onChange={(e) => {
                                      setAiApiKey(e.target.value);
                                      setDetectResult(null);
                                    }}
                                    className="w-full border rounded-xl pl-3.5 pr-10 py-2 text-xs font-mono text-text-primary focus:outline-none"
                                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowApiKey(!showApiKey)}
                                    className="absolute right-3 top-2 text-text-muted hover:text-text-primary cursor-pointer"
                                    title={showApiKey ? 'Hide key' : 'Show key'}
                                  >
                                    {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleAutoDetectModel(aiApiKey, prov.id)}
                                  disabled={isDetecting || (!aiApiKey && prov.id !== 'custom')}
                                  className="btn-primary text-xs px-3.5 py-2 font-bold flex items-center justify-center space-x-1.5 shrink-0 disabled:opacity-40 cursor-pointer"
                                  title="Ping provider and auto-select the best working model"
                                >
                                  <Wand2 size={13} className={isDetecting ? 'animate-spin' : ''} />
                                  <span>{isDetecting ? 'Detecting...' : 'Auto-Detect Model'}</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Auto-Detect Result Badge */}
                          {detectResult && (
                            <div 
                              className="p-3 rounded-xl border text-xs font-semibold flex items-center space-x-2 animate-fade-in"
                              style={{
                                background: detectResult.success ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                color: detectResult.success ? 'var(--status-success)' : 'var(--status-danger)',
                                borderColor: detectResult.success ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'
                              }}
                            >
                              {detectResult.success ? <Check size={14} className="shrink-0" /> : <Zap size={14} className="shrink-0" />}
                              <div className="flex-1 flex flex-wrap items-center justify-between gap-1">
                                <span>{detectResult.message}</span>
                                <span className="text-[10px] opacity-80">{detectResult.latencyMs}ms latency</span>
                              </div>
                            </div>
                          )}

                          {/* Active Model Identifier */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                              <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1.5 flex items-center space-x-1.5">
                                <Cpu className="h-3 w-3" />
                                <span>Active Model</span>
                              </label>
                              <input
                                type="text"
                                placeholder={prov.defaultModel}
                                value={aiModel}
                                onChange={(e) => setAiModel(e.target.value)}
                                className="w-full border rounded-xl px-3.5 py-1.5 text-xs font-mono text-text-primary focus:outline-none"
                                style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                              />
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {prov.candidateModels.map(m => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => { setAiModel(m); setDetectResult(null); }}
                                    className={`text-[9px] px-2 py-0.5 rounded-md border font-mono transition-all cursor-pointer ${
                                      aiModel === m 
                                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-bold' 
                                        : 'bg-surface-raised text-text-muted hover:text-text-primary border-subtle'
                                    }`}
                                  >
                                    {m}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Base URL (for Ollama or Custom) */}
                            {prov.id === 'custom' && (
                              <div>
                                <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1.5 flex items-center space-x-1.5">
                                  <Globe className="h-3 w-3" />
                                  <span>Custom Endpoint / Base URL</span>
                                </label>
                                <input
                                  type="text"
                                  placeholder="http://localhost:11434/v1"
                                  value={aiBaseUrl}
                                  onChange={(e) => setAiBaseUrl(e.target.value)}
                                  className="w-full border rounded-xl px-3.5 py-1.5 text-xs font-mono text-text-primary focus:outline-none"
                                  style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                                />
                                <span className="text-[10px] text-text-muted block mt-1">
                                  Default: Ollama OpenAI-compatible endpoint
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Save CTA */}
                          <div className="pt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={handleSaveAIConfig}
                              className="btn-primary text-xs px-4 py-2 flex items-center space-x-1.5 font-bold cursor-pointer"
                            >
                              <Save size={13} />
                              <span>Save {prov.name}</span>
                            </button>
                          </div>

                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
  );

  const renderScrapersSection = () => (
    <div className="space-y-6 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-text-primary font-display flex items-center space-x-2">
                  <Sliders className="h-4 w-4 text-indigo-400" />
                  <span>JobScrap v0.5 Direct Career Engine</span>
                </h3>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Toggle direct-to-company ATS engines used during live searches across 3,197+ pre-indexed employers (Greenhouse, Ashby HQ, Lever, SmartRecruiters &amp; Workday CX).
                </p>
              </div>

              {/* Status Indicator */}
              <div className="p-4 rounded-2xl border flex items-center justify-between" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center space-x-3">
                  <div className={`w-3 h-3 rounded-full ${jobspyStatus === 'running' ? 'bg-emerald-400 shadow-xs' : 'bg-amber-400'}`} />
                  <div>
                    <h4 className="text-xs font-bold text-text-primary">FastAPI Python Scraper Microservice</h4>
                    <p className="text-[10px] text-text-muted">
                      {jobspyStatus === 'running'
                        ? `Connected to JobScrap Server (${backendPingResult?.latencyMs ? backendPingResult.latencyMs + 'ms' : 'Live'})`
                        : 'Standalone Mode (Zero-Config Direct APIs & Verified Dataset Active)'}
                    </p>
                  </div>
                </div>
                <span 
                  className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                    jobspyStatus === 'running' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-amber-400 border-amber-500/30 bg-amber-500/10'
                  }`}
                >
                  {jobspyStatus === 'running' ? 'Connected' : 'Standalone Mode'}
                </span>
              </div>

              {/* Backend Server Configuration & Mobile Network */}
              <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Server className="h-4 w-4 text-cyan-400" />
                    <h4 className="text-xs font-bold text-text-primary">JobScrap Backend Server URL</h4>
                  </div>
                  {isAndroidApk && (
                    <span className="text-[10px] font-semibold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 rounded-full flex items-center space-x-1">
                      <Wifi size={10} />
                      <span>Mobile Supported</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={backendUrl}
                    onChange={e => setBackendUrlState(e.target.value)}
                    placeholder="http://192.168.1.X:8000 or http://localhost:8000"
                    className="flex-1 border rounded-xl px-3.5 py-2 text-xs font-mono text-text-primary focus:outline-none"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveAndTestBackend()}
                    disabled={isTestingBackend}
                    className="btn-primary text-xs px-3.5 py-2 font-bold flex items-center justify-center space-x-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={isTestingBackend ? 'animate-spin' : ''} />
                    <span>{isTestingBackend ? 'Testing...' : 'Test & Save'}</span>
                  </button>
                </div>

                {/* Preset Fast-Fill Pills */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] text-text-muted mr-1">Presets:</span>
                  <button
                    type="button"
                    onClick={() => handleSaveAndTestBackend('http://localhost:8000')}
                    className="text-[10px] px-2 py-0.5 rounded-md border font-mono bg-surface-raised text-text-muted hover:text-text-primary border-subtle hover:border-cyan-500/40 cursor-pointer"
                  >
                    Localhost (PC)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndTestBackend('http://10.0.2.2:8000')}
                    className="text-[10px] px-2 py-0.5 rounded-md border font-mono bg-surface-raised text-text-muted hover:text-text-primary border-subtle hover:border-cyan-500/40 cursor-pointer"
                  >
                    Android Emulator (10.0.2.2)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndTestBackend('')}
                    className="text-[10px] px-2 py-0.5 rounded-md border font-mono bg-surface-raised text-amber-400 border-amber-500/30 hover:bg-amber-500/10 cursor-pointer"
                  >
                    Clear (Standalone)
                  </button>
                </div>

                {/* Ping Result Feedback */}
                {backendPingResult && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center space-x-2 animate-fade-in ${
                      backendPingResult.ok
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }`}
                  >
                    {backendPingResult.ok ? (
                      <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                    ) : (
                      <AlertCircle size={15} className="shrink-0 text-amber-400" />
                    )}
                    <div className="flex-1 flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {backendPingResult.ok
                          ? `${backendPingResult.engine || 'JobScrap'} ${backendPingResult.version || 'v0.5.0'} is reachable!`
                          : `Server check: ${backendPingResult.error || 'Offline'} — Standalone mode is active.`}
                      </span>
                      {backendPingResult.latencyMs !== undefined && (
                        <span className="text-[10px] opacity-80">{backendPingResult.latencyMs}ms latency</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Helpful Note for Mobile */}
                <p className="text-[10px] text-text-muted leading-relaxed">
                  📱 <strong>Mobile Note:</strong> When running on Android phone, <code className="text-cyan-300">localhost</code> refers to the phone itself. To connect to your PC's Python scraper, enter your PC's local Wi-Fi IP (e.g. <code className="text-cyan-300">http://192.168.1.15:8000</code>). If no backend is running, JobFinder will seamlessly use direct live APIs and verified datasets.
                </p>
              </div>

              {/* Multi-Scraper Directory & Preference Manager */}
              <div className="p-4 rounded-2xl border space-y-4" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-text-primary flex items-center space-x-2">
                      <Download className="h-4 w-4 text-emerald-400" />
                      <span>Scraper Engine Manager</span>
                    </h4>
                    <p className="text-[10px] text-text-muted mt-0.5">
                      Install our official JobScrap engine or any GitHub scraper into isolated directories under <code className="text-cyan-300">{scrapersDir}</code>.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isInstallingScraper || jobspyStatus !== 'running'}
                    onClick={() => handleInstallScraper('jobscrap', 'JobScrap (Official Direct-to-Company)', 'https://github.com/bytebldr/jobscrap')}
                    className="btn-primary text-[11px] px-3 py-1.5 font-bold flex items-center space-x-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Download size={12} />
                    <span>{isInstallingScraper ? 'Installing...' : 'Install / Sync Official JobScrap'}</span>
                  </button>
                </div>

                {/* Installed Scrapers List */}
                {installedScrapers.length > 0 && (
                  <div className="space-y-2">
                    {installedScrapers.map((sc) => {
                      const isActive = activeScraperId === sc.id;
                      return (
                        <div
                          key={sc.id}
                          className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                            isActive ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-subtle'
                          }`}
                          style={{ background: isActive ? undefined : 'var(--bg-surface-raised)' }}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-bold text-text-primary truncate">{sc.name}</span>
                              {isActive && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                  Active Preference
                                </span>
                              )}
                              {sc.builtin && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                  Official
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-text-muted font-mono truncate mt-0.5">{sc.path}</p>
                          </div>

                          <div className="flex items-center space-x-2 shrink-0">
                            {!isActive && (
                              <button
                                type="button"
                                onClick={() => handleSelectScraper(sc.id)}
                                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10 cursor-pointer"
                              >
                                Use This
                              </button>
                            )}
                            {!sc.builtin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteScraper(sc.id)}
                                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 flex items-center space-x-1 cursor-pointer"
                              >
                                <Trash2 size={11} />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Install Another GitHub Scraper */}
                <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
                    Install Another Scraper from GitHub
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-[0.8fr_1fr_1.6fr_auto] gap-2">
                    <input
                      type="text"
                      value={newScraperId}
                      onChange={(e) => setNewScraperId(e.target.value)}
                      placeholder="Folder ID (e.g. jobspy)"
                      className="border rounded-xl px-3 py-1.5 text-xs font-mono text-text-primary outline-none"
                      style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    />
                    <input
                      type="text"
                      value={newScraperName}
                      onChange={(e) => setNewScraperName(e.target.value)}
                      placeholder="Display Name"
                      className="border rounded-xl px-3 py-1.5 text-xs text-text-primary outline-none"
                      style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    />
                    <input
                      type="text"
                      value={newScraperRepo}
                      onChange={(e) => setNewScraperRepo(e.target.value)}
                      placeholder="https://github.com/owner/repo"
                      className="border rounded-xl px-3 py-1.5 text-xs font-mono text-text-primary outline-none"
                      style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    />
                    <button
                      type="button"
                      disabled={isInstallingScraper || !newScraperId.trim() || !newScraperRepo.trim() || jobspyStatus !== 'running'}
                      onClick={() => handleInstallScraper(newScraperId.trim(), newScraperName.trim() || newScraperId.trim(), newScraperRepo.trim())}
                      className="btn-primary text-xs px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                    >
                      Install
                    </button>
                  </div>
                </div>

                {scraperMgrMsg && (
                  <div className={`p-2.5 rounded-xl border text-xs ${scraperMgrMsg.isError ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'}`}>
                    {scraperMgrMsg.text}
                  </div>
                )}
              </div>

              {/* Scraper Toggles */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
                  Enabled Job Board Scrapers
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {adapters.map((adp) => {
                    const isEnabled = enabledAdapters.includes(adp.id);
                    return (
                      <div
                        key={adp.id}
                        onClick={() => toggleAdapter(adp.id)}
                        className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          isEnabled ? 'border-indigo-500/40' : 'opacity-60 border-subtle'
                        }`}
                        style={{ background: 'var(--bg-card)' }}
                      >
                        <div className="flex items-center space-x-2.5">
                          <Globe className="h-4 w-4 text-indigo-400" />
                          <div>
                            <span className="text-xs font-bold text-text-primary block">{adp.name}</span>
                            <span className="text-[10px] text-text-muted">{adp.protocol || 'Direct ATS Career API'}</span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={() => {}}
                          className="h-4 w-4 rounded accent-indigo-500 pointer-events-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
  );

  const renderPreferencesSection = () => (
    <div className="space-y-6 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-text-primary font-display flex items-center space-x-2">
                  <Palette className="h-4 w-4 text-purple-400" />
                  <span>UI Preferences &amp; Notification Triggers</span>
                </h3>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Configure visual theme and follow-up reminder thresholds.
                </p>
              </div>

              {/* Theme Selector */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
                  Application Color Scheme
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'dark', label: 'Dark Mode', icon: Moon },
                    { id: 'light', label: 'Light Mode', icon: Sun },
                    { id: 'system', label: 'System Auto', icon: Monitor },
                  ].map((t) => {
                    const Icon = t.icon;
                    const isSelected = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id as AppTheme)}
                        className={`p-3.5 rounded-xl border flex flex-col items-center justify-center space-y-2 transition-all cursor-pointer ${
                          isSelected ? 'border-purple-500 shadow-md ring-1 ring-purple-500/30 font-bold' : 'hover:border-slate-500/40'
                        }`}
                        style={{
                          background: isSelected ? 'var(--sidebar-item-active)' : 'var(--bg-card)',
                          borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        }}
                      >
                        <Icon className={`h-5 w-5 ${isSelected ? 'text-purple-400' : 'text-text-muted'}`} />
                        <span className="text-xs text-text-primary">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Follow-up Reminder Days */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
                  Follow-up Stale Threshold (Days)
                </label>
                <div className="card p-4 rounded-xl border flex items-center justify-between gap-4" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center space-x-2.5">
                    <Clock className="h-4 w-4 text-purple-400 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-text-primary block">Automatic Stale Job Flagging</span>
                      <span className="text-[10px] text-text-muted">Applications with no status change beyond this threshold show a follow-up indicator</span>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={defaultReminderDays}
                    onChange={handleDaysChange}
                    className="w-20 border rounded-xl px-3 py-1.5 text-xs text-center font-bold text-text-primary focus:outline-none"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              </div>
            </div>
  );

  const renderDatabaseSection = () => (
    <div className="space-y-6 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-text-primary font-display flex items-center space-x-2">
                  <Database className="h-4 w-4 text-emerald-400" />
                  <span>Offline Storage &amp; Database Backups</span>
                </h3>
                <p className="text-[11px] text-text-muted mt-0.5">
                  JobFinder stores all records locally in IndexedDB (Dexie.js). You have complete offline ownership of your data.
                </p>
              </div>

              {dbSuccessMessage && (
                <div className="p-3 rounded-xl border text-xs font-semibold flex items-center space-x-2 animate-fade-in" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--status-success)', borderColor: 'rgba(16, 185, 129, 0.25)' }}>
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{dbSuccessMessage}</span>
                </div>
              )}

              {/* Database Stats Card */}
              <div className="p-4 rounded-2xl border flex items-center justify-between" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                <div>
                  <h4 className="text-xs font-bold text-text-primary">IndexedDB Local Pipeline</h4>
                  <p className="text-[10px] text-text-muted">Stored securely in your local browser sandbox</p>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-lg font-black font-display text-emerald-400">{allJobs.length}</span>
                  <span className="text-xs text-text-muted font-medium">applications stored</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={handleExportDatabase}
                  disabled={isExporting}
                  className="btn-secondary text-xs p-3 flex flex-col items-center justify-center space-y-1.5 cursor-pointer font-bold"
                >
                  <Download className="h-4 w-4 text-emerald-400" />
                  <span>{isExporting ? 'Exporting...' : 'Export Backup (JSON)'}</span>
                </button>

                <label className="btn-secondary text-xs p-3 flex flex-col items-center justify-center space-y-1.5 cursor-pointer font-bold">
                  <RefreshCw className={`h-4 w-4 text-cyan-400 ${isImporting ? 'animate-spin' : ''}`} />
                  <span>{isImporting ? 'Importing...' : 'Import Backup (JSON)'}</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportDatabase}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowClearModal(true)}
                  className="p-3 rounded-xl border flex flex-col items-center justify-center space-y-1.5 text-xs font-bold text-rose-400 hover:bg-rose-500/10 border-rose-500/30 transition-all cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Clear All Data</span>
                </button>
              </div>
            </div>
  );

  const renderAboutSection = () => (
    <div className="space-y-6 animate-fade-in">
              {/* Section Header */}
              <div className="border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center space-x-2">
                  <div className="p-1.5 rounded-xl bg-cyan-500/15 text-cyan-400">
                    <Info className="h-4 w-4" />
                  </div>
                  <h3 className="text-base font-bold text-text-primary font-display">
                    About JobFinder &amp; System Updates
                  </h3>
                </div>
                <p className="text-xs text-text-muted mt-1">
                  Manage app version updates internally (no browser redirection) and check live JobScrap scraper definitions.
                </p>
              </div>

              {/* 1. JobFinder Main App Version & In-App OTA Update Card */}
              <div className="card p-5 sm:p-6 rounded-2xl border space-y-5" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-4">
                    <div className="h-12 w-12 rounded-xl flex items-center justify-center font-semibold text-lg text-text-primary bg-surface-raised border border-border-default select-none shrink-0">
                      JF
                    </div>
                    <div>
                      <div className="flex items-center space-x-2.5">
                        <h4 className="text-base font-semibold text-text-primary font-display">JobFinder</h4>
                        <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/25 tabular-nums">
                          {CURRENT_VERSION}
                        </span>
                      </div>
                      <p className="text-xs text-text-muted mt-1">Local-First ATS Resume Studio &amp; Direct-to-Company Job Scanner</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCheckForUpdates}
                    disabled={isCheckingUpdate || isDownloadingInternally}
                    className="btn-primary text-xs px-4 py-2 font-medium flex items-center justify-center space-x-2 cursor-pointer shrink-0"
                  >
                    <RefreshCw size={14} strokeWidth={1.5} className={isCheckingUpdate ? 'animate-spin' : ''} />
                    <span>{isCheckingUpdate ? 'Checking GitHub...' : 'Check for Updates'}</span>
                  </button>
                </div>

                {/* In-App Internal Download Progress */}
                {isDownloadingInternally && (
                  <div className="p-4 rounded-2xl border space-y-3 animate-fade-in" style={{ background: 'rgba(6, 182, 212, 0.12)', borderColor: 'rgba(6, 182, 212, 0.35)' }}>
                    <div className="flex items-center justify-between text-xs font-bold text-cyan-400">
                      <span className="flex items-center space-x-2">
                        <Download size={15} className="animate-bounce" />
                        <span>Downloading update internally inside JobFinder... (No browser redirect)</span>
                      </span>
                      <span className="font-mono">{downloadPct}% {downloadMb && `(${downloadMb})`}</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full overflow-hidden bg-slate-800">
                      <div className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 transition-all duration-200" style={{ width: `${downloadPct}%` }} />
                    </div>
                  </div>
                )}

                {/* Download Done Alert */}
                {downloadDone && (
                  <div className="p-4 rounded-2xl border space-y-2 animate-fade-in" style={{ background: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center space-x-2 text-emerald-400 font-bold text-xs">
                        <CheckCircle2 size={18} />
                        <span>Update downloaded internally! Android package installer launched.</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleStartInternalDownload}
                        className="btn-primary text-xs px-3.5 py-1.5 font-bold cursor-pointer"
                      >
                        <span>Re-launch Installer</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-text-muted opacity-85 leading-relaxed pt-1">
                      💡 Note: If Android shows &ldquo;package conflicts with an existing package&rdquo;, please uninstall the older legacy APK once. All releases from v2.1.2 onward use a unified permanent signing key for seamless updates.
                    </p>
                  </div>
                )}

                {/* Update Available / Up-to-date banner */}
                {updateStatus && !isDownloadingInternally && !downloadDone && (
                  <div 
                    className="p-4 rounded-xl border text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in"
                    style={{
                      background: updateStatus.isLatest ? 'rgba(16, 185, 129, 0.12)' : 'rgba(56, 189, 248, 0.15)',
                      color: updateStatus.isLatest ? 'var(--status-success)' : 'var(--accent-cool)',
                      borderColor: updateStatus.isLatest ? 'rgba(16, 185, 129, 0.25)' : 'rgba(56, 189, 248, 0.3)'
                    }}
                  >
                    <div className="flex items-center space-x-2.5">
                      {updateStatus.isLatest ? <CheckCircle2 size={18} className="shrink-0" /> : <Sparkles size={18} className="shrink-0" />}
                      <span className="leading-snug">
                        {updateStatus.isLatest 
                          ? `JobFinder ${CURRENT_VERSION} is up to date (Latest Stable Release).`
                          : `New version available: ${updateStatus.latestTag}`}
                      </span>
                    </div>

                    {!updateStatus.isLatest && (
                      <button
                        type="button"
                        onClick={handleStartInternalDownload}
                        className="btn-primary text-xs px-4 py-2.5 font-bold flex items-center justify-center space-x-1.5 w-full sm:w-auto shrink-0 cursor-pointer shadow-md hover:scale-[1.02] transition-all"
                      >
                        <Download size={13} />
                        <span>Download &amp; Install Update</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Architecture Highlights Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="p-3 rounded-xl bg-surface-raised border space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider block">UI &amp; Mobile</span>
                    <span className="text-xs font-bold text-text-primary block">React 19 + Capacitor</span>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-raised border space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider block">Scraper Core</span>
                    <span className="text-xs font-bold text-text-primary block">5 ATS Engines + FTS5</span>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-raised border space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider block">ATS Resume</span>
                    <span className="text-xs font-bold text-text-primary block">Jake's LaTeX Studio</span>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-raised border space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider block">Data Privacy</span>
                    <span className="text-xs font-bold text-text-primary block">100% Local IndexedDB</span>
                  </div>
                </div>
              </div>

              {/* 2. JobScrap Custom Scraping Engine Card */}
              <div className="card p-5 sm:p-6 rounded-2xl border space-y-4 shadow-sm" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-3.5">
                    <div className="h-11 w-11 rounded-xl flex items-center justify-center font-semibold text-base text-emerald-500 bg-emerald-500/10 border border-emerald-500/25 select-none shrink-0">
                      JS
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h4 className="text-sm font-semibold text-text-primary font-display">JobScrap Direct Career Engine</h4>
                        <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 tabular-nums">
                          {installedScraper.version} ({installedScraper.shortSha})
                        </span>
                      </div>
                      <p className="text-xs text-text-muted mt-0.5">
                        Direct-to-Company ATS Extraction: Greenhouse, Ashby HQ, Lever, SmartRecruiters, Workday CX &amp; Auto-Resolver (3,197+ Employers).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCheckScraperUpdate}
                      disabled={isCheckingScraper || isUpdatingScraper}
                      className="btn-secondary text-xs px-3.5 py-2 font-medium flex items-center justify-center space-x-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} strokeWidth={1.5} className={isCheckingScraper ? 'animate-spin' : ''} />
                      <span>{isCheckingScraper ? 'Checking...' : 'Check for Update'}</span>
                    </button>

                    {/* Show Update button ONLY IF an update is available */}
                    {scraperUpdate?.hasUpdate && (
                      <button
                        type="button"
                        onClick={handleApplyScraperUpdate}
                        disabled={isUpdatingScraper}
                        className="btn-primary text-xs px-3.5 py-2 font-medium flex items-center justify-center space-x-1.5 cursor-pointer"
                      >
                        <Download size={13} strokeWidth={1.5} />
                        <span>{isUpdatingScraper ? 'Updating...' : 'Update Scraper'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Status Notice after checking */}
                {scraperUpdate && !scraperUpdateNotice && (
                  <div 
                    className="p-3 rounded-xl border text-xs font-semibold flex items-center space-x-2 animate-fade-in"
                    style={{
                      background: scraperUpdate.error
                        ? 'rgba(239, 68, 68, 0.12)'
                        : scraperUpdate.hasUpdate 
                        ? 'rgba(59, 130, 246, 0.12)' 
                        : 'rgba(16, 185, 129, 0.12)',
                      color: scraperUpdate.error
                        ? '#f87171'
                        : scraperUpdate.hasUpdate 
                        ? 'var(--status-info)' 
                        : 'var(--status-success)',
                      borderColor: scraperUpdate.error
                        ? 'rgba(239, 68, 68, 0.25)'
                        : scraperUpdate.hasUpdate 
                        ? 'rgba(59, 130, 246, 0.25)' 
                        : 'rgba(16, 185, 129, 0.25)'
                    }}
                  >
                    {scraperUpdate.error ? (
                      <AlertCircle size={15} className="shrink-0 text-rose-400" />
                    ) : scraperUpdate.hasUpdate ? (
                      <Sparkles size={15} className="shrink-0" />
                    ) : (
                      <CheckCircle2 size={15} className="shrink-0" />
                    )}
                    <div className="flex-1 flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {scraperUpdate.error
                          ? `Scraper check notice: ${scraperUpdate.error}`
                          : scraperUpdate.hasUpdate
                          ? `New update available: ${scraperUpdate.latestMessage || scraperUpdate.shortSha} (${scraperUpdate.shortSha})`
                          : `JobScrap ${scraperUpdate.installedVersion} (${scraperUpdate.installedSha}) is up to date with GitHub.`}
                      </span>
                      {scraperUpdate.latestDate && !scraperUpdate.error && (
                        <span className="text-[10px] opacity-80">{scraperUpdate.latestDate}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Status Notice after updating */}
                {scraperUpdateNotice && (
                  <div className={`p-3 rounded-xl border text-xs font-semibold flex items-center space-x-2 animate-fade-in ${
                    scraperUpdateNotice.isError 
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' 
                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  }`}>
                    {scraperUpdateNotice.isError ? (
                      <AlertCircle size={15} className="shrink-0 text-rose-400" />
                    ) : (
                      <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                    )}
                    <span>{scraperUpdateNotice.message}</span>
                  </div>
                )}
              </div>

              {/* 3. Open Source Repository Card */}
              <div className="p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div>
                  <h4 className="text-xs font-bold text-text-primary">Open Source Repository</h4>
                  <p className="text-[11px] text-text-muted mt-0.5">Licensed under MIT. Star or view source code on GitHub!</p>
                </div>
                <a
                  href="https://github.com/bytebldr/jobfinder"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary text-xs px-4 py-2 flex items-center justify-center space-x-1.5 font-bold shrink-0"
                >
                  <Globe size={14} />
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>
  );

  const SECTIONS_CONFIG = [
    {
      id: 'ai',
      title: 'AI Providers & Engine',
      subtitle: 'Gemini, Groq, Ollama & Custom APIs',
      Icon: Sparkles,
      iconColor: 'text-cyan-400',
      iconBg: 'bg-cyan-500/10',
      badge: aiProvider.toUpperCase(),
      render: renderAiSection
    },
    {
      id: 'scrapers',
      title: 'JobScrap Scrapers',
      subtitle: '5 Direct-to-Company ATS Engines',
      Icon: Sliders,
      iconColor: 'text-indigo-400',
      iconBg: 'bg-indigo-500/10',
      badge: `${enabledAdapters.filter(id => adapters.some(a => a.id === id)).length} Engines`,
      render: renderScrapersSection
    },
    {
      id: 'preferences',
      title: 'Preferences & Theme',
      subtitle: 'Color schemes & stale reminder threshold',
      Icon: Palette,
      iconColor: 'text-purple-400',
      iconBg: 'bg-purple-500/10',
      badge: theme === 'system' ? 'Auto' : (theme === 'dark' ? 'Dark' : 'Light'),
      render: renderPreferencesSection
    },
    {
      id: 'database',
      title: 'Database & Backups',
      subtitle: 'Local IndexedDB JSON Export & Import',
      Icon: Database,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10',
      badge: `${allJobs.length} Jobs`,
      render: renderDatabaseSection
    },
    {
      id: 'about',
      title: 'About & System Updates',
      subtitle: 'Native OTA updates & scraper definitions',
      Icon: Info,
      iconColor: 'text-sky-400',
      iconBg: 'bg-sky-500/10',
      badge: CURRENT_VERSION,
      render: renderAboutSection
    }
  ] as const;
  return (
    <div className="page-content w-full max-w-full px-3 sm:px-8 py-3 sm:py-6 pb-24 sm:pb-10 overflow-y-auto overflow-x-hidden">
      {isAndroidApk ? (
        /* ══════════════════════════════════════════════════════════════
            ANDROID APK: EXPAND & SHRINK ACCORDION SYSTEM (NO HORIZONTAL SCROLL)
            ══════════════════════════════════════════════════════════════ */
        <div className="w-full max-w-3xl mx-auto space-y-3 pb-8 animate-fade-in">
          {/* Header Bar with Quick Expand/Shrink All */}
          <div className="flex items-center justify-between px-1 py-1">
            <div>
              <h2 className="text-sm font-bold text-text-primary font-display flex items-center space-x-2">
                <Sliders className="h-4 w-4 text-cyan-400" />
                <span>Settings &amp; Configuration</span>
              </h2>
              <p className="text-[11px] text-text-muted mt-0.5">Tap any section below to expand or shrink settings</p>
            </div>
            <button
              type="button"
              onClick={handleToggleAll}
              className="text-[11px] px-3 py-1.5 rounded-xl border font-bold flex items-center space-x-1.5 text-text-muted hover:text-text-primary transition-all cursor-pointer"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <span>{allExpanded ? 'Shrink All' : 'Expand All'}</span>
            </button>
          </div>

          {/* 5 Collapsible Accordion Section Cards */}
          {SECTIONS_CONFIG.map((sec) => {
            const isExpanded = !!expandedSections[sec.id];
            const Icon = sec.Icon;

            return (
              <div 
                key={sec.id}
                className="rounded-2xl border transition-all duration-200 overflow-hidden shadow-sm"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: isExpanded ? 'rgba(6, 182, 212, 0.4)' : 'var(--border-subtle)'
                }}
              >
                {/* Accordion Header - Tap to Expand or Shrink */}
                <button
                  type="button"
                  onClick={() => toggleSection(sec.id)}
                  className="w-full p-4 flex items-center justify-between text-left cursor-pointer hover:bg-surface-raised/40 transition-colors"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className={`p-2.5 rounded-xl ${sec.iconBg} ${sec.iconColor} shrink-0`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <h3 className="text-xs font-bold text-text-primary truncate font-display">{sec.title}</h3>
                        {sec.badge && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shrink-0">
                            {sec.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-text-muted truncate mt-0.5">{sec.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0 ml-2">
                    <span className="text-[10px] font-bold text-text-muted hidden sm:inline">
                      {isExpanded ? 'Shrink' : 'Expand'}
                    </span>
                    <div className={`p-1.5 rounded-lg bg-surface-raised text-text-muted transition-transform duration-200 ${isExpanded ? 'rotate-180 text-cyan-400' : ''}`}>
                      <ChevronDown size={15} />
                    </div>
                  </div>
                </button>

                {/* Collapsible Content */}
                {isExpanded && (
                  <div className="p-4 border-t space-y-5 animate-fade-in" style={{ borderColor: 'var(--border-subtle)' }}>
                    {sec.render()}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* ══════════════════════════════════════════════════════════════
            DESKTOP / WEB: STANDARD 2-COLUMN SIDEBAR & SUB-TABS
            ══════════════════════════════════════════════════════════════ */
        <div className="w-full max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
          {/* Left Navigation Sub-Tabs */}
          <div className="w-full card p-2 shrink-0 flex md:flex-col overflow-x-auto md:overflow-visible gap-1.5 md:space-y-1.5 shadow-rim border scrollbar-none" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            {SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`w-auto md:w-full whitespace-nowrap text-left px-3 py-2 md:px-3.5 md:py-2.5 rounded-xl text-xs font-semibold tracking-tight flex items-center justify-between transition-all cursor-pointer border shrink-0 active:scale-[0.98] ${
                    isActive 
                      ? 'text-text-primary shadow-xs' 
                      : 'text-text-muted hover:text-text-primary hover:bg-surface-raised/50'
                  }`}
                  style={{
                    background: isActive ? 'var(--sidebar-item-active)' : 'transparent',
                    borderColor: isActive ? 'var(--border-glow)' : 'transparent'
                  }}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`h-4 w-4 ${tab.color}`} />
                    <span>{tab.label}</span>
                  </div>
                  {isActive && <span className="w-1.5 h-1.5 rounded-full bg-primary shadow-xs" />}
                </button>
              );
            })}
          </div>

          {/* Right Content Area */}
          <div className="w-full min-w-0 card p-4 sm:p-6 space-y-6 shadow-rim" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            {activeSubTab === 'ai' && renderAiSection()}
            {activeSubTab === 'scrapers' && renderScrapersSection()}
            {activeSubTab === 'preferences' && renderPreferencesSection()}
            {activeSubTab === 'database' && renderDatabaseSection()}
            {activeSubTab === 'about' && renderAboutSection()}
          </div>
        </div>
      )}

{/* Clear Database Confirmation Modal */}
      {showClearModal && (
        <ConfirmModal
          isOpen={showClearModal}
          title="Clear Entire Database?"
          message="Are you sure you want to delete all job applications, status histories, and notes? This action is permanent and cannot be undone."
          confirmText="Yes, Delete Everything"
          variant="danger"
          onConfirm={handleClearDatabase}
          onCancel={() => setShowClearModal(false)}
        />
      )}
    </div>
  );
};
