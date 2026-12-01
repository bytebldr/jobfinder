import React, { useState, useEffect } from 'react';
import { useUIStore } from '../store/useUIStore';
import { useDiscoveredJobsStore } from '../store/useDiscoveredJobsStore';
import { CURRENT_APP_VERSION } from '../utils/updaterService';
import { Search, CheckCircle2, ArrowRight, X, Bell } from 'lucide-react';

export const NotificationBanner: React.FC = () => {
  const { setActiveTab } = useUIStore();
  const isSearching = useDiscoveredJobsStore(state => state.isSearching);
  const searchProgress = useDiscoveredJobsStore(state => state.searchProgress);
  const foundJobs = useDiscoveredJobsStore(state => state.foundJobs);
  const lastSearchQuery = useDiscoveredJobsStore(state => state.lastSearchQuery);

  const [showCompleteNotification, setShowCompleteNotification] = useState(false);
  const [appUpdateNotification, setAppUpdateNotification] = useState<{ tag: string; url: string } | null>(null);

  // When search completes (progress reaches 100 or isSearching switches from true to false with results)
  useEffect(() => {
    if (!isSearching && foundJobs.length > 0 && searchProgress === 100) {
      setShowCompleteNotification(true);
      const timer = setTimeout(() => {
        setShowCompleteNotification(false);
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [isSearching, searchProgress, foundJobs.length]);

  // Check for app update in background once on load (strict semver check)
  useEffect(() => {
    fetch('https://api.github.com/repos/bytebldr/jobfinder/releases/latest')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && data.tag_name) {
          const remoteTag = data.tag_name.trim().toLowerCase().replace(/^v/, '');
          const currentTag = CURRENT_APP_VERSION.trim().toLowerCase().replace(/^v/, '');

          const [rMaj = 0, rMin = 0, rPatch = 0] = remoteTag.split('.').map(Number);
          const [cMaj = 0, cMin = 0, cPatch = 0] = currentTag.split('.').map(Number);

          const isNewer = 
            rMaj > cMaj || 
            (rMaj === cMaj && rMin > cMin) || 
            (rMaj === cMaj && rMin === cMin && rPatch > cPatch);

          if (isNewer) {
            setAppUpdateNotification({
              tag: data.tag_name,
              url: data.html_url || 'https://github.com/bytebldr/jobfinder/releases'
            });
          }
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[1000] w-full max-w-md px-4 pointer-events-none flex flex-col items-center gap-2.5">
      {/* ── 1. ACTIVE SEARCHING PERCENTAGE NOTIFICATION ── */}
      {isSearching && (
        <div 
          className="pointer-events-auto w-full p-3.5 rounded-2xl border shadow-xl backdrop-blur-xl animate-fade-in flex flex-col gap-2.5 bg-surface-raised/90 text-text-primary border-primary/30 shadow-rim"
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="p-2 rounded-xl bg-primary/10 text-primary border border-primary/20 shrink-0">
                <Search size={14} className="animate-spin" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold tracking-tight text-text-primary block truncate">
                  Scanning Company Career Portals... <strong className="text-primary font-mono tabular-nums">{searchProgress}%</strong>
                </span>
                <span className="text-[11px] text-text-muted block truncate">
                  {foundJobs.length} positions discovered across Greenhouse, Ashby, Lever &amp; more
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('found_jobs')}
              className="text-[11px] px-3 py-1.5 rounded-xl bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 font-semibold shrink-0 transition-all cursor-pointer flex items-center space-x-1 active:scale-[0.97]"
            >
              <span>View</span>
              <ArrowRight size={11} />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 rounded-full overflow-hidden bg-surface-base border border-border-subtle">
            <div 
              className="h-full bg-primary transition-all duration-300 rounded-full"
              style={{ width: `${searchProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* ── 2. SEARCH COMPLETE 100% NOTIFICATION ── */}
      {showCompleteNotification && !isSearching && (
        <div 
          className="pointer-events-auto w-full p-3.5 rounded-2xl border shadow-xl backdrop-blur-xl animate-fade-in flex items-center justify-between gap-3 bg-surface-raised/95 text-text-primary border-emerald-500/30 shadow-rim"
        >
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
              <CheckCircle2 size={15} />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold tracking-tight text-text-primary block truncate">
                Scan Complete
              </span>
              <span className="text-[11px] text-text-muted block truncate">
                {foundJobs.length} jobs discovered for "{lastSearchQuery || 'All Positions'}"
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('found_jobs');
                setShowCompleteNotification(false);
              }}
              className="text-xs px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400 transition-all cursor-pointer flex items-center space-x-1 active:scale-[0.97]"
            >
              <span>View Jobs</span>
              <ArrowRight size={12} />
            </button>
            <button
              type="button"
              onClick={() => setShowCompleteNotification(false)}
              className="p-1.5 text-text-muted hover:text-text-primary rounded-lg transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ── 3. IN-APP UPDATE NOTIFICATION ── */}
      {appUpdateNotification && (
        <div 
          className="pointer-events-auto w-full p-3.5 rounded-2xl border shadow-xl backdrop-blur-xl animate-fade-in flex items-center justify-between gap-3 bg-surface-raised/95 text-text-primary border-primary/30 shadow-rim"
        >
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <div className="p-2 rounded-xl bg-primary/10 text-primary border border-primary/20 shrink-0">
              <Bell size={15} />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold tracking-tight text-text-primary block truncate">
                New Update Available ({appUpdateNotification.tag})
              </span>
              <span className="text-[11px] text-text-muted block truncate">
                A new version of JobFinder is ready to install.
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                setAppUpdateNotification(null);
              }}
              className="text-xs px-3 py-1.5 rounded-xl bg-primary text-slate-950 font-bold hover:bg-primary-hover transition-all flex items-center space-x-1 active:scale-[0.97] cursor-pointer"
            >
              <span>Update</span>
              <ArrowRight size={12} />
            </button>
            <button
              type="button"
              onClick={() => setAppUpdateNotification(null)}
              className="p-1.5 text-text-muted hover:text-text-primary rounded-lg transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
