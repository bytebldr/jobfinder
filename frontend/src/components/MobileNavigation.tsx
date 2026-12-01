import React from 'react';
import { useUIStore } from '../store/useUIStore';
import { useDiscoveredJobsStore } from '../store/useDiscoveredJobsStore';
import { Logo } from './Logo';
import {
  Layers,
  Search,
  KanbanSquare,
  User,
  Settings,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';

export const MobileHeader: React.FC = () => {
  const { activeTab, setActiveTab, theme, setTheme } = useUIStore();

  const getTabTitle = () => {
    switch (activeTab) {
      case 'search': return 'Search jobs';
      case 'found_jobs': return 'Found jobs';
      case 'tracker': return 'Application tracker';
      case 'profile': return 'Candidate profile (Beta)';
      case 'settings': return 'Settings';
      default: return 'JobFinder';
    }
  };

  const nextTheme = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light';
  const CurrentThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

  return (
    <header
      className="mobile-header md:hidden sticky top-0 z-[900] w-full px-4 py-2.5 flex items-center justify-between border-b shrink-0 select-none"
      style={{
        background: 'var(--glass-bg)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <button
        type="button"
        onClick={() => setActiveTab('search')}
        className="cursor-pointer p-1 rounded-lg hover:opacity-80 transition-opacity bg-transparent border-none"
        aria-label="JobFinder home"
      >
        <Logo size={24} />
      </button>

      <div
        onClick={() => setActiveTab('search')}
        className="flex flex-col items-center justify-center text-center cursor-pointer"
      >
        <span className="font-display font-semibold text-sm tracking-tight text-text-primary">
          JobFinder
        </span>
        <span className="text-[11px] text-text-muted font-medium">
          {getTabTitle()}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setTheme(nextTheme)}
        className="p-2 rounded-lg border flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors cursor-pointer shrink-0"
        style={{ background: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
        aria-label={`Switch theme (current: ${theme})`}
      >
        <CurrentThemeIcon size={15} strokeWidth={1.5} />
      </button>
    </header>
  );
};

export const MobileBottomNav: React.FC = () => {
  const { activeTab, setActiveTab } = useUIStore();
  const foundCount = useDiscoveredJobsStore((state) => state.foundJobs.length);

  const navItems = [
    { id: 'search', label: 'Search', icon: Search, badge: null },
    { id: 'found_jobs', label: 'Found', icon: Layers, badge: foundCount > 0 ? foundCount : null },
    { id: 'tracker', label: 'Tracker', icon: KanbanSquare, badge: null },
    { id: 'profile', label: 'Profile', icon: User, badge: null },
    { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  ] as const;

  return (
    <nav
      aria-label="Mobile navigation"
      className="mobile-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-[950] border-t flex items-center justify-around px-2 pb-[env(safe-area-inset-bottom,6px)] pt-1.5 select-none"
      style={{
        background: 'var(--glass-bg)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className="relative flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition-colors cursor-pointer"
            style={{
              color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
              background: isActive ? 'var(--bg-surface-raised)' : 'transparent',
            }}
          >
            <div className="relative">
              <Icon size={18} strokeWidth={isActive ? 2 : 1.5} />
              {item.badge !== null && (
                <span
                  className="absolute -top-1.5 -right-2.5 text-[9px] font-mono tabular-nums font-semibold px-1 rounded bg-primary text-white"
                >
                  {item.badge}
                </span>
              )}
            </div>
            <span className={`text-[10px] mt-0.5 ${isActive ? 'font-semibold' : 'font-medium'}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
