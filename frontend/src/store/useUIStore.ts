import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type AppTab = 'search' | 'found_jobs' | 'tracker' | 'profile' | 'settings';
export type AppTheme = 'dark' | 'light' | 'system';

export interface TrackerFilters {
  search: string;
  status: string;
  source: string;
  tag: string;
  dateStart: string;
  dateEnd: string;
}

interface UIStore {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  
  // Theme Management
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;

  // Tracker Filters
  filters: TrackerFilters;
  setFilters: (filters: Partial<TrackerFilters>) => void;
  resetFilters: () => void;
  
  // Settings (Persistent)
  defaultReminderDays: number;
  setDefaultReminderDays: (days: number) => void;
  enabledAdapters: string[];
  toggleAdapter: (id: string) => void;
  setEnabledAdapters: (ids: string[]) => void;
  activeScraperId: string;
  setActiveScraperId: (id: string) => void;
}

export const applyThemeToDocument = (theme: AppTheme) => {
  const root = document.documentElement;
  if (theme === 'system') {
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.setAttribute('data-theme', systemDark ? 'dark' : 'light');
  } else {
    root.setAttribute('data-theme', theme);
  }
};

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      activeTab: 'search',
      setActiveTab: (tab) => set({ activeTab: tab }),
      
      theme: 'dark',
      setTheme: (theme) => {
        applyThemeToDocument(theme);
        set({ theme });
      },

      filters: {
        search: '',
        status: 'all',
        source: 'all',
        tag: 'all',
        dateStart: '',
        dateEnd: '',
      },
      setFilters: (newFilters) => 
        set((state: UIStore) => ({ filters: { ...state.filters, ...newFilters } })),
      resetFilters: () => 
        set({
          filters: {
            search: '',
            status: 'all',
            source: 'all',
            tag: 'all',
            dateStart: '',
            dateEnd: '',
          }
        }),
      
      // Settings defaults
      defaultReminderDays: 14,
      setDefaultReminderDays: (days) => set({ defaultReminderDays: days }),
      
      enabledAdapters: ['greenhouse', 'ashby', 'lever', 'smartrecruiters', 'workday', 'workable', 'bamboohr', 'rippling', 'dover', 'darwinbox', 'zohorecruit', 'jsonld'],
      toggleAdapter: (id) => 
        set((state: UIStore) => {
          const enabled = state.enabledAdapters.includes(id)
            ? state.enabledAdapters.filter((item: string) => item !== id)
            : [...state.enabledAdapters, id];
          return { enabledAdapters: enabled };
        }),
      setEnabledAdapters: (ids) => set({ enabledAdapters: ids }),
      activeScraperId: 'jobscrap',
      setActiveScraperId: (id) => set({ activeScraperId: id }),
    }),
    {
      name: 'job-tracker-ui-store',
      version: 5,
      migrate: (persistedState: any) => persistedState,
      merge: (persistedState: any, currentState: any) => {
        const allAdapters = ['greenhouse', 'ashby', 'lever', 'smartrecruiters', 'workday', 'workable', 'bamboohr', 'rippling', 'dover', 'darwinbox', 'zohorecruit', 'jsonld'];
        const saved: string[] = (persistedState as any)?.enabledAdapters || [];
        const validSaved = saved.filter((id) => allAdapters.includes(id));
        const combined = validSaved.length > 0 ? validSaved : allAdapters;
        return {
          ...currentState,
          ...(persistedState as any),
          enabledAdapters: combined,
        };
      },
      partialize: (state) => ({
        activeTab: state.activeTab,
        theme: state.theme,
        defaultReminderDays: state.defaultReminderDays,
        enabledAdapters: state.enabledAdapters,
        activeScraperId: state.activeScraperId,
      }),
    }
  )
);
