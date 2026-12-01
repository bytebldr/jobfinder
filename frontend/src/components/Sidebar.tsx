import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { useDiscoveredJobsStore } from '../store/useDiscoveredJobsStore';
import { useUIStore, type AppTheme } from '../store/useUIStore';
import { Logo } from './Logo';
import {
  KanbanSquare,
  Layers,
  Search,
  User,
  Settings,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';

const THEME_OPTIONS: {
  id: AppTheme;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  label: string;
}[] = [
  { id: 'light', icon: Sun, label: 'Light' },
  { id: 'dark', icon: Moon, label: 'Dark' },
  { id: 'system', icon: Monitor, label: 'Auto' },
];

export const TopNavbar: React.FC = () => {
  const { activeTab, setActiveTab, theme, setTheme } = useUIStore();
  const foundJobsCount = useDiscoveredJobsStore((s) => s.foundJobs.length);

  const navItems = [
    { id: 'search', label: 'Search', icon: Search },
    { id: 'found_jobs', label: 'Found Jobs', icon: Layers, count: foundJobsCount },
    { id: 'tracker', label: 'Tracker', icon: KanbanSquare },
    { id: 'profile', label: 'Profile & ATS', icon: User, tag: 'Beta' },
  ] as const;

  return (
    <header
      className="app-topbar relative hidden md:flex items-center justify-between px-6 border-b"
      style={{ borderColor: 'var(--border-subtle)', background: 'var(--sidebar-bg)' }}
    >
      {/* Left: Brand */}
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setActiveTab('search')}
          className="flex items-center space-x-2.5 cursor-pointer select-none border-none bg-transparent"
          title="JobFinder"
        >
          <Logo size={24} />
          <div className="flex items-center space-x-2">
            <span className="font-display font-semibold text-sm tracking-tight text-text-primary">
              JobFinder
            </span>
            <span className="text-[11px] font-mono tabular-nums text-text-muted">
              v0.0.1
            </span>
          </div>
        </button>
      </div>

      {/* Center: Navigation Segmented Bar (R_outer=12px, p=4px -> R_inner=8px) */}
      <nav
        aria-label="Primary navigation"
        className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-xl border"
        style={{
          background: 'var(--bg-surface)',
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
              className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
              style={{
                background: isActive ? 'var(--sidebar-item-active)' : 'transparent',
                color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                border: isActive ? '1px solid var(--border-default)' : '1px solid transparent',
                boxShadow: isActive ? 'var(--shadow-rim)' : 'none',
              }}
            >
              <Icon size={15} strokeWidth={1.5} />
              <span>{item.label}</span>
              {'count' in item && item.count !== undefined && item.count > 0 && (
                <span className="ml-0.5 text-[11px] font-mono tabular-nums text-primary font-medium">
                  {item.count}
                </span>
              )}
              {'tag' in item && item.tag && (
                <Badge variant="neutral" label={item.tag} />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Settings & Theme Switcher */}
      <div className="flex items-center space-x-2">
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
          style={{
            background: activeTab === 'settings' ? 'var(--sidebar-item-active)' : 'transparent',
            color: activeTab === 'settings' ? 'var(--text-primary)' : 'var(--text-secondary)',
            border: activeTab === 'settings' ? '1px solid var(--border-default)' : '1px solid transparent',
          }}
          title="Settings"
        >
          <Settings size={15} strokeWidth={1.5} />
          <span className="hidden sm:inline">Settings</span>
        </button>

        <div
          role="group"
          aria-label="Color theme"
          className="flex items-center p-1 rounded-xl border gap-0.5"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                aria-label={`${opt.label} theme`}
                aria-pressed={isSelected}
                className="px-2 py-1 rounded-lg text-xs font-medium flex items-center space-x-1 transition-colors cursor-pointer"
                style={{
                  background: isSelected ? 'var(--bg-surface-raised)' : 'transparent',
                  color: isSelected ? 'var(--text-primary)' : 'var(--text-muted)',
                  border: isSelected ? '1px solid var(--border-default)' : '1px solid transparent',
                }}
                title={`${opt.label} theme`}
              >
                <Icon size={14} strokeWidth={1.5} />
                <span className="hidden xl:inline text-[11px]">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};

export const Sidebar = TopNavbar;
