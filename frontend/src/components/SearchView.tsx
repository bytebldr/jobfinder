import { useDiscoveredJobsStore } from '../store/useDiscoveredJobsStore';
import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { useUIStore } from '../store/useUIStore';
import { adapters, type JobListing } from '../adapters';
import { normalizeV05Job } from '../adapters/atsEngineAdapter';
import { searchJobsNaturalLanguage, fetchNewJobsFeed, fetchFilterFacets, fetchGeoLocation, type BackendFilterFacets } from '../utils/backendService';
import { classifyExperience } from '../utils/experienceClassifier';
import { dedupeJobs } from '../utils/dedupeJobs';
import { 
  Search, 
  MapPin, 
  Briefcase, 
  ExternalLink, 
  Clock, 
  ChevronDown, 
  Square,
  RotateCw,
  Sparkles,
  Radar,
  SlidersHorizontal
} from 'lucide-react';

const SALARY_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'Min Salary' },
  { value: '6', label: '₹6+ LPA' },
  { value: '10', label: '₹10+ LPA' },
  { value: '15', label: '₹15+ LPA' },
  { value: '25', label: '₹25+ LPA' },
];

const parseSalaryToLpa = (salaryStr?: string): number | null => {
  if (!salaryStr || salaryStr === 'Not Specified') return null;
  const s = salaryStr.toLowerCase().trim();
  
  const lpaMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(\d+(?:\.\d+)?)?\s*lpa/i);
  if (lpaMatch) {
    return parseFloat(lpaMatch[2] || lpaMatch[1]);
  }
  
  const yearMatch = s.match(/₹?\s*([\d,]+)\s*(?:-|to)?\s*₹?\s*([\d,]+)?\s*(?:\/|\s*per\s*)year/i);
  if (yearMatch) {
    const rawVal = (yearMatch[2] || yearMatch[1]).replace(/,/g, '');
    const num = parseFloat(rawVal);
    if (!isNaN(num) && num > 1000) {
      return num / 100000;
    }
  }

  const monthMatch = s.match(/₹?\s*([\d,]+)\s*(?:-|to)?\s*₹?\s*([\d,]+)?\s*(?:\/|\s*per\s*)month/i);
  if (monthMatch) {
    const rawVal = (monthMatch[2] || monthMatch[1]).replace(/,/g, '');
    const num = parseFloat(rawVal);
    if (!isNaN(num)) {
      return (num * 12) / 100000;
    }
  }

  return null;
};

// ─── Custom Filter Select Options & Component (Matches image design) ─────────
interface FilterOption {
  value: string;
  label: string;
}

interface CustomFilterSelectProps {
  id?: string;
  value: string;
  onChange: (val: string) => void;
  options: FilterOption[];
  placeholder?: string;
}

const CustomFilterSelect: React.FC<CustomFilterSelectProps> = ({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select option',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find(o => o.value === value);
  const selectedLabel = selectedOption ? selectedOption.label : placeholder;
  const isCustomized = value !== 'all' && value !== '';

  return (
    <div id={id} ref={containerRef} className="relative flex-1 min-w-[130px]">
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className="w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-xs font-semibold cursor-pointer transition-all duration-150"
        style={{
          background: isCustomized ? 'var(--bg-surface-raised)' : 'var(--bg-input)',
          borderColor: isOpen ? 'var(--accent-primary)' : isCustomized ? 'var(--border-highlight)' : 'var(--border-subtle)',
          color: isCustomized ? 'var(--accent-primary)' : 'var(--text-primary)',
        }}
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-text-muted shrink-0 ml-1.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border shadow-2xl overflow-hidden py-1 animate-fade-in"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            minWidth: '160px',
            boxShadow: 'var(--shadow-xl)',
          }}
        >
          {options.map(opt => {
            const isSelected = opt.value === value;
            return (
              <div
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className="px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors duration-150 flex items-center justify-between"
                style={{
                  background: isSelected ? 'var(--sidebar-item-active)' : 'transparent',
                  color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                }}
                onMouseEnter={e => {
                  if (!isSelected) {
                    (e.currentTarget as HTMLElement).style.background = 'var(--bg-surface-raised)';
                  }
                }}
                onMouseLeave={e => {
                  if (!isSelected) {
                    (e.currentTarget as HTMLElement).style.background = 'transparent';
                  }
                }}
              >
                <span>{opt.label}</span>
                {isSelected && <span className="text-[11px] font-bold text-primary">✓</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ─── Custom Autocomplete Dropdown Component ──────────────────────────────────
interface AutocompleteInputProps {
  id: string;
  value?: string;
  onChange?: (val: string) => void;
  multi?: boolean;
  values?: string[];
  onToggle?: (item: string) => void;
  onClearAll?: () => void;
  placeholder: string;
  icon: React.ReactNode;
  groups: { group: string; items: string[] }[];
  accentColor?: string;
}

const AutocompleteInput: React.FC<AutocompleteInputProps> = ({
  id,
  value = '',
  onChange,
  multi = false,
  values = [],
  onToggle,
  onClearAll,
  placeholder,
  icon,
  groups,
  accentColor = 'var(--accent-primary)',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filterText, setFilterText] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredGroups = useMemo(() => {
    const q = filterText.toLowerCase().trim();
    if (!q) return groups;
    return groups
      .map(g => ({
        group: g.group,
        items: g.items.filter(item => item.toLowerCase().includes(q)),
      }))
      .filter(g => g.items.length > 0);
  }, [groups, filterText]);

  return (
    <div id={id} ref={containerRef} className="relative flex-1 min-w-[200px] h-12">
      <div
        onClick={() => setIsOpen(prev => !prev)}
        className="card rounded-xl px-3.5 flex items-center justify-between cursor-pointer border transition-all h-12 select-none"
        style={{ borderColor: isOpen ? 'var(--accent-primary)' : 'var(--border-subtle)', background: 'var(--bg-input)' }}
      >
        <div className="flex items-center space-x-2.5 min-w-0 flex-1">
          <span className="text-text-muted shrink-0">{icon}</span>

          {multi ? (
            values.length > 0 ? (
              <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden min-w-0">
                {values.length <= 2 ? (
                  values.map(val => (
                    <span
                      key={val}
                      className="text-[11px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 max-w-[150px] shrink-0"
                      style={{ background: 'var(--sidebar-item-active)', color: accentColor, border: '1px solid var(--border-glow)' }}
                      title={val}
                    >
                      <span className="truncate">{val}</span>
                      <span
                        onClick={e => {
                          e.stopPropagation();
                          onToggle?.(val);
                        }}
                        className="hover:text-danger cursor-pointer font-bold shrink-0 ml-0.5"
                      >
                        ×
                      </span>
                    </span>
                  ))
                ) : (
                  <>
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 max-w-[160px] shrink-0"
                      style={{ background: 'var(--sidebar-item-active)', color: accentColor, border: '1px solid var(--border-glow)' }}
                      title={values[0]}
                    >
                      <span className="truncate">{values[0]}</span>
                      <span
                        onClick={e => {
                          e.stopPropagation();
                          onToggle?.(values[0]);
                        }}
                        className="hover:text-danger cursor-pointer font-bold shrink-0 ml-0.5"
                      >
                        ×
                      </span>
                    </span>
                    <span
                      className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shrink-0 select-none"
                      title={values.slice(1).join(', ')}
                    >
                      +{values.length - 1} more
                    </span>
                  </>
                )}
              </div>
            ) : (
              <span className="text-xs text-text-muted truncate">{placeholder}</span>
            )
          ) : (
            <input
              type="text"
              value={filterText !== '' ? filterText : value}
              onChange={e => {
                setFilterText(e.target.value);
                onChange?.(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              placeholder={placeholder}
              className="bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-xs font-semibold text-text-primary w-full placeholder-text-muted shadow-none"
            />
          )}
        </div>

        <div className="flex items-center space-x-1.5 shrink-0 ml-2">
          {multi && values.length > 0 && (
            <span
              onClick={e => {
                e.stopPropagation();
                onClearAll?.();
              }}
              className="text-[10px] font-bold text-text-muted hover:text-danger px-1.5 py-0.5 rounded bg-surface border hover:border-red-500/30 cursor-pointer transition-colors"
              style={{ borderColor: 'var(--border-subtle)' }}
              title="Clear all selected"
            >
              Clear
            </span>
          )}
          <ChevronDown className={`h-3.5 w-3.5 text-text-muted transition-transform duration-200 ${isOpen ? 'rotate-180 text-cyan-400' : ''}`} />
        </div>
      </div>

      {isOpen && (
        <div
          onClick={e => e.stopPropagation()}
          className="absolute left-0 w-full sm:w-[580px] max-w-[94vw] top-full mt-2.5 z-[9999] rounded-2xl p-3.5 border shadow-2xl space-y-3 max-h-96 overflow-y-auto custom-scrollbar animate-fade-in"
          style={{ 
            background: 'var(--bg-card)', 
            borderColor: 'var(--border-subtle)', 
            boxShadow: '0 25px 60px -8px rgba(0, 0, 0, 0.9), 0 0 1px 1px rgba(255, 255, 255, 0.08)' 
          }}
        >
          <div className="px-1">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
                placeholder="Type to filter options..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium text-text-primary outline-none border focus:border-cyan-500/50"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                onClick={e => e.stopPropagation()}
                autoFocus
              />
            </div>
          </div>

          {filteredGroups.length === 0 ? (
            <p className="text-xs text-text-muted p-3 text-center">No matching suggestions.</p>
          ) : (
            filteredGroups.map(group => (
              <div key={group.group} className="space-y-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400/90 px-2 block">
                  {group.group}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {group.items.map(item => {
                    const isSelected = multi ? values.includes(item) : value === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          if (multi) {
                            onToggle?.(item);
                          } else {
                            onChange?.(item);
                            setFilterText('');
                            setIsOpen(false);
                          }
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all flex items-center justify-between text-left hover:scale-[1.01]"
                        style={{
                          background: isSelected ? 'var(--sidebar-item-active)' : 'var(--bg-surface-raised)',
                          color: isSelected ? accentColor : 'var(--text-primary)',
                          border: isSelected ? '1px solid var(--border-glow)' : '1px solid transparent',
                        }}
                        title={item}
                      >
                        <span className="leading-snug pr-1 break-words">{item}</span>
                        {isSelected && <span className="text-xs font-bold text-cyan-400 shrink-0 ml-1">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════
   SEARCH VIEW COMPONENT (TWO SUB-PAGES: QUERY FORM vs DEDICATED RESULTS)
   ═══════════════════════════════════════════════════════════════════ */

const expandRoleToQueries = (role: string): string[] => {
  const parts = role
    .split(/[/&]/)
    .map(p => p.replace(/\([^)]*\)/g, '').trim())
    .filter(p => p.length > 2);
  return parts.length > 0 ? parts : [role];
};

export const SearchView: React.FC = () => {
  const { enabledAdapters, setActiveTab } = useUIStore();

  // Filter & Query States (Empty by default so user enters own criteria)
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [locQuery, setLocQuery] = useState('');
  const [dateOption, setDateOption] = useState('all');
  const [postedAfter, setPostedAfter] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('all');
  const [workMode, setWorkMode] = useState('all');
  const [jobType, setJobType] = useState('all');
  const [minSalary, setMinSalary] = useState('all');
  const [companyTier, setCompanyTier] = useState('all');
  const [jobMode, setJobMode] = useState<'tech' | 'nontech'>('tech');
  const [nlQuery, setNlQuery] = useState('');
  const [skillsFilter, setSkillsFilter] = useState('');
  const [excludeCompanies, setExcludeCompanies] = useState('');
  const [visaOnly, setVisaOnly] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [facets, setFacets] = useState<BackendFilterFacets | null>(null);
  const [geoSuggestion, setGeoSuggestion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchFilterFacets().then((res) => {
      if (active && res.ok && res.data) setFacets(res.data);
    });
    fetchGeoLocation().then((res) => {
      if (active && res.ok && res.data?.suggested_location) {
        setGeoSuggestion(res.data.suggested_location);
      }
    });
    return () => { active = false; };
  }, []);
  
  // Navigation & Progress States
  const foundJobs = useDiscoveredJobsStore(s => s.foundJobs);
  const [searchProgress, setSearchProgress] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<JobListing[]>([]);

  const isRescan = hasSearched || foundJobs.length > 0;

  const handleDateOptionChange = (option: string) => {
    setDateOption(option);
    if (option === '24h') {
      setPostedAfter(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    } else if (option === '3d') {
      setPostedAfter(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    } else if (option === '7d') {
      setPostedAfter(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    } else if (option === '14d') {
      setPostedAfter(new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    } else if (option === '30d') {
      setPostedAfter(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    } else {
      setPostedAfter('');
    }
  };

  // Per-source raw counts and pipeline stats
  const [sourceCounts, setSourceCounts] = useState<Record<string, number>>({});
  const [loadingPhase, setLoadingPhase] = useState<string>('');

  const { activeRoleGroups, roleSlugByLabel } = useMemo(() => {
    const cats = facets?.role_categories;
    if (!cats) return { activeRoleGroups: [], roleSlugByLabel: new Map<string, string>() };
    const slugMap = new Map<string, string>();
    const nonTechKeys = new Set(['sales_business_dev', 'marketing_growth', 'hr_finance_ops', 'customer_service']);
    const groups: { group: string; items: string[] }[] = [];
    for (const [key, cat] of Object.entries(cats)) {
      const isNonTech = nonTechKeys.has(key) || /sales|marketing|finance|hr|customer/i.test(cat.label);
      for (const sub of cat.sub_roles || []) {
        slugMap.set(sub.label, sub.slug);
      }
      if ((jobMode === 'nontech' && isNonTech) || (jobMode === 'tech' && !isNonTech)) {
        groups.push({ group: cat.label, items: (cat.sub_roles || []).map((s) => s.label) });
      }
    }
    return { activeRoleGroups: groups, roleSlugByLabel: slugMap };
  }, [facets, jobMode]);

  const locationGroups = useMemo(() => {
    const groups: { group: string; items: string[] }[] = [];
    const topLocs = Object.keys(facets?.top_locations || {});
    if (geoSuggestion || topLocs.length > 0) {
      const items = Array.from(new Set(['Remote', ...(geoSuggestion ? [geoSuggestion] : []), ...topLocs])).slice(0, 20);
      groups.push({ group: 'Live Backend Locations', items });
    }
    const countries = Object.keys(facets?.countries || {});
    if (countries.length > 0) {
      groups.push({ group: 'Countries', items: countries.slice(0, 15) });
    }
    return groups;
  }, [facets, geoSuggestion]);

  const dateOptions: FilterOption[] = useMemo(() => [
    { value: 'all', label: 'All Dates' },
    ...(facets?.filter_options?.date_ranges || []).map((d) => ({ value: d.value, label: d.label })),
  ], [facets]);

  const experienceOptions: FilterOption[] = useMemo(() => [
    { value: 'all', label: 'All Experience' },
    ...(facets?.filter_options?.experience_levels || []),
  ], [facets]);

  const workModeOptions: FilterOption[] = useMemo(() => [
    { value: 'all', label: 'All Modes' },
    ...(facets?.filter_options?.work_modes || []),
  ], [facets]);

  const jobTypeOptions: FilterOption[] = useMemo(() => [
    { value: 'all', label: 'All Types' },
    ...(facets?.filter_options?.job_types || []),
  ], [facets]);

  const tierOptions: FilterOption[] = useMemo(() => [
    { value: 'all', label: 'Company Tier' },
    ...(facets?.filter_options?.company_tiers || []).map((t) => ({ value: String(t.value), label: t.label })),
  ], [facets]);

  const popularPresets = useMemo(() => {
    const firstRole = activeRoleGroups[0]?.items[0];
    const secondRole = activeRoleGroups[1]?.items[0] || firstRole;
    if (!firstRole) return [];
    const presets = [{ label: 'Remote', role: firstRole, loc: 'Remote' }];
    if (geoSuggestion) presets.push({ label: geoSuggestion, role: firstRole, loc: geoSuggestion });
    const topCity = Object.keys(facets?.top_locations || {}).find((l) => l.toLowerCase() !== 'remote');
    if (topCity && topCity !== geoSuggestion) presets.push({ label: topCity, role: secondRole, loc: topCity });
    return presets;
  }, [activeRoleGroups, facets, geoSuggestion]);

  const totalBackendCompanies = useMemo(
    () => Object.values(facets?.catalog_ats_engines || {}).reduce((acc, n) => acc + n, 0),
    [facets]
  );

  const accentColor = jobMode === 'tech' ? 'rgba(91,140,255,1)' : 'rgba(242,184,75,1)';

  // Toggle a role in/out of selectedRoles
  const handleRoleToggle = (role: string) =>
    setSelectedRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );

  // Fetch all tracked job URLs to check if they are already saved
  const trackedJobs = useLiveQuery(() => db.jobs.toArray()) || [];
  const trackedUrls = useMemo(() => {
    return new Set(trackedJobs.map(job => job.link).filter(Boolean));
  }, [trackedJobs]);

  // Filter out results that are already added in the tracker
  const untrackedResults = useMemo(() => {
    const filtered = results.filter(job => {
      if (trackedUrls.has(job.url)) return false;
      const key = `${job.title.toLowerCase().trim()}|${job.company.toLowerCase().trim()}|${job.location.toLowerCase().trim()}`;
      return !trackedJobs.some(t =>
        `${t.role?.toLowerCase().trim()}|${t.company?.toLowerCase().trim()}|${t.location?.toLowerCase().trim()}` === key
      );
    });
    return filtered;
  }, [results, trackedUrls, trackedJobs]);

  // State for accumulative raw results across streaming adapter fetches
  const [rawListings, setRawListings] = useState<JobListing[]>([]);
  const rawListingsRef = useRef<JobListing[]>([]);
  const searchCacheRef = useRef<Map<string, JobListing[]>>(new Map());
  const isAbortedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleStopSearch = () => {
    isAbortedRef.current = true;
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch (err) {
        // ignore
      }
    }
    setIsLoading(false);
    setSearchProgress(100);
    setLoadingPhase('Search stopped by user.');
  };

  // Master pipeline runner
  const runPipeline = useCallback((
    rawJobs: JobListing[],
    currentPostedAfter: string,
    currentExperience: string,
    currentWorkMode: string,
    currentJobType: string,
    currentMinSalary: string,
    _currentTier: string
  ) => {
    if (rawJobs.length === 0) {
      setResults([]);
        return;
    }

    const dedupedResults = dedupeJobs(rawJobs);
    
    // Filter out expired or closed listings
    const activeResults = dedupedResults.filter(job => {
      const textToSearch = `${job.title} ${job.description}`.toLowerCase();
      const blacklist = [
        'expired', 'closed', 'no longer accepting applications',
        'no longer active', 'not accepting applications',
        'position filled', 'hiring closed', 'expired listing'
      ];
      return !blacklist.some(term => textToSearch.includes(term));
    });

    let sortedResults = activeResults.sort(
      (a, b) => new Date(b.postedDate).getTime() - new Date(a.postedDate).getTime()
    );

    // Date filter
    if (currentPostedAfter) {
      const cutoff = new Date(currentPostedAfter).getTime();
      sortedResults = sortedResults.filter(job => new Date(job.postedDate).getTime() >= cutoff);
    }

    // Experience filter (Hyper-Accurate classification)
    if (currentExperience !== 'all') {
      sortedResults = sortedResults.filter(job => {
        const classified = classifyExperience(job);
        if (currentExperience === 'fresher') {
          return classified.level === 'fresher' || classified.minYears === 0;
        }
        if (currentExperience === 'junior' || currentExperience === '2') {
          return classified.level === 'junior' || (classified.minYears <= 2 && classified.level !== 'senior');
        }
        if (currentExperience === 'mid' || currentExperience === '4') {
          return classified.level === 'mid' || (classified.minYears >= 2 && classified.minYears <= 5);
        }
        if (currentExperience === 'senior' || currentExperience === '6') {
          return classified.level === 'senior' || classified.minYears >= 5;
        }
        return true;
      });
    }

    // Work Mode filter
    if (currentWorkMode !== 'all') {
      sortedResults = sortedResults.filter(job => {
        const text = `${job.title} ${job.location} ${job.description}`.toLowerCase();
        const isRemote = text.includes('remote') || text.includes('wfh') || text.includes('work from home');
        const isHybrid = text.includes('hybrid') || text.includes('hybrid work');
        
        if (currentWorkMode === 'remote') return isRemote;
        if (currentWorkMode === 'hybrid') return isHybrid;
        if (currentWorkMode === 'onsite') return !isRemote && !isHybrid;
        return true;
      });
    }

    // Job Type filter
    if (currentJobType !== 'all') {
      sortedResults = sortedResults.filter(job => {
        const text = `${job.title} ${job.description}`.toLowerCase();
        const isIntern = text.includes('intern') || text.includes('stipend') || text.includes('trainee');
        const isContract = text.includes('contract') || text.includes('freelance') || text.includes('consultant');
        
        if (currentJobType === 'internship') return isIntern;
        if (currentJobType === 'contract') return isContract;
        if (currentJobType === 'fulltime') return !isIntern && !isContract;
        return true;
      });
    }

    // Salary filter
    if (currentMinSalary !== 'all') {
      const minLpa = parseFloat(currentMinSalary);
      sortedResults = sortedResults.filter(job => {
        const valLpa = parseSalaryToLpa(job.salary);
        if (valLpa === null) return true; 
        return valLpa >= minLpa;
      });
    }

    setResults(sortedResults);
  }, []);

  // Filter re-execution
  useEffect(() => {
    if (rawListings.length > 0) {
      runPipeline(rawListings, postedAfter, experienceLevel, workMode, jobType, minSalary, companyTier);
    }
  }, [rawListings, postedAfter, experienceLevel, workMode, jobType, minSalary, companyTier, runPipeline]);

  const handleSearch = async (e?: React.FormEvent, rolesOverride?: string[], locOverride?: string) => {
    if (e) e.preventDefault();
    const activeRoles = rolesOverride ?? selectedRoles;
    const activeLoc = locOverride ?? locQuery;
    if (activeRoles.length === 0) {
      alert('Please select at least one role from the dropdown.');
      return;
    }

    const allAdapterIds = adapters.map(a => a.id);
    const effectiveEnabled = (enabledAdapters && enabledAdapters.length >= 1) ? enabledAdapters : allAdapterIds;
    const activeAdapters = adapters.filter(a => effectiveEnabled.includes(a.id));
    if (activeAdapters.length === 0) {
      alert('Please enable at least one Search Source in the Settings tab to search for jobs.');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    isAbortedRef.current = false;
    setIsLoading(true);
    setHasSearched(true);
    setSourceCounts({});
        setSearchProgress(10);
    // Keep unified view // Redirect to dedicated results page
    setLoadingPhase(`Scanning across ${activeAdapters.length} direct ATS career engines...`);

    // Check cache (Bypass if rescanning)
    if (isRescan) {
      searchCacheRef.current.clear();
    }
    const cacheKey = `${jobMode}:${[...activeRoles].sort().join(',')}:${activeLoc}:${postedAfter}`;
    const cachedJobs = !isRescan ? searchCacheRef.current.get(cacheKey) : null;

    if (cachedJobs && cachedJobs.length > 0) {
      rawListingsRef.current = cachedJobs;
      setRawListings(cachedJobs);
      setLoadingPhase('Instant cache hit — refreshing sources in background...');
    } else {
      rawListingsRef.current = [];
      setRawListings([]);
      setResults([]);
    }

    // Per-adapter parallel streaming execution using backend role_preset slugs when available
    const presetSlugs = activeRoles
      .map(r => roleSlugByLabel.get(r))
      .filter((s): s is string => Boolean(s));
    const expandedQueries = Array.from(new Set(activeRoles.flatMap(r => expandRoleToQueries(r))));
    const combinedQuery = expandedQueries.join(',');
    const combinedPreset = presetSlugs.length === activeRoles.length ? presetSlugs.join(',') : undefined;
    const tasks = activeAdapters.map(adapter => ({ adapter, query: combinedQuery }));
    const totalTasks = tasks.length;
    let completedTasks = 0;
    const counts: Record<string, number> = {};

    const taskPromises = tasks.map(async ({ adapter, query }) => {
      if (isAbortedRef.current || controller.signal.aborted) return [];
      const searchFilters = {
        workMode,
        jobType,
        experienceLevel,
        minSalaryLpa: minSalary,
        tier: companyTier,
        rolePreset: combinedPreset,
        skills: skillsFilter,
        excludeCompanies,
        visaSponsored: visaOnly ? 'true' : undefined,
      };
      const roleKey = `${adapter.id}:${combinedPreset || query.trim().toLowerCase()}:${activeLoc.trim().toLowerCase()}:${postedAfter}:${workMode}:${jobType}:${experienceLevel}:${minSalary}:${companyTier}:${skillsFilter}:${excludeCompanies}:${visaOnly}`;
      
      let fetched: JobListing[] = [];
      if (searchCacheRef.current.has(roleKey)) {
        fetched = searchCacheRef.current.get(roleKey) || [];
      } else {
        try {
          fetched = await adapter.fetchJobs(query.trim(), activeLoc.trim(), postedAfter, searchFilters);
          if (isAbortedRef.current || controller.signal.aborted) return [];
          if (Array.isArray(fetched) && fetched.length > 0) {
            searchCacheRef.current.set(roleKey, fetched);
          }
        } catch (err) {
          if (isAbortedRef.current || controller.signal.aborted) return [];
          console.error(`[Fetch Error] ${adapter.name} (${query}):`, err);
          fetched = [];
        }
      }

      if (isAbortedRef.current || controller.signal.aborted) return [];

      completedTasks++;
      const pct = Math.min(99, Math.round((completedTasks / totalTasks) * 100));
      setSearchProgress(pct);
      useDiscoveredJobsStore.getState().setSearchProgress(pct);

      if (fetched.length > 0 && !isAbortedRef.current && !controller.signal.aborted) {
        counts[adapter.name] = (counts[adapter.name] || 0) + fetched.length;
        setSourceCounts({ ...counts });

        const updatedRaw = [...rawListingsRef.current, ...fetched];
        rawListingsRef.current = updatedRaw;
        setRawListings(updatedRaw);
      }

      return fetched;
    });

    await Promise.allSettled(taskPromises);

    if (!isAbortedRef.current && !controller.signal.aborted) {
      setSearchProgress(100);
      setIsLoading(false);
      setLoadingPhase('Search completed successfully.');
      const finalDeduped = dedupeJobs(rawListingsRef.current);
      useDiscoveredJobsStore.getState().setFoundJobs(finalDeduped);
      useDiscoveredJobsStore.getState().setLastSearch(activeRoles.join(', '), activeLoc);
      useDiscoveredJobsStore.getState().setIsSearching(false);
    }
  };

  const handleNaturalLanguageSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = nlQuery.trim();
    if (!q) return;
    setIsLoading(true);
    setHasSearched(true);
    setSearchProgress(35);
    setLoadingPhase(`Parsing natural-language filters for "${q}"...`);
    let res = await searchJobsNaturalLanguage(q, false, 50);
    if (!res.ok || !res.data?.jobs?.length) {
      res = await searchJobsNaturalLanguage(q, true, 50);
    }
    setSearchProgress(100);
    setIsLoading(false);
    const items = (res.ok && res.data?.jobs ? res.data.jobs : []).map((j: any) => normalizeV05Job(j, j.source || 'ats'));
    rawListingsRef.current = items;
    setRawListings(items);
    setSourceCounts({ 'AI / NL Search': items.length });
    setLoadingPhase(items.length > 0 ? 'Natural-language search completed.' : 'No matching jobs found.');
    const finalDeduped = dedupeJobs(items);
    useDiscoveredJobsStore.getState().setFoundJobs(finalDeduped);
    useDiscoveredJobsStore.getState().setLastSearch(q, 'Natural Language');
    useDiscoveredJobsStore.getState().setIsSearching(false);
  };

  const handleCareerRadarFeed = async () => {
    setIsLoading(true);
    setHasSearched(true);
    setSearchProgress(40);
    setLoadingPhase('Fetching newly opened ATS jobs from the last 24 hours...');
    const res = await fetchNewJobsFeed(24, undefined, 50);
    setSearchProgress(100);
    setIsLoading(false);
    const items = (res.ok && res.data?.jobs ? res.data.jobs : []).map((j: any) => normalizeV05Job(j, j.source || 'ats'));
    rawListingsRef.current = items;
    setRawListings(items);
    setSourceCounts({ 'Career Radar (24h)': items.length });
    setLoadingPhase(items.length > 0 ? 'Career Radar loaded fresh openings.' : 'No new openings in last 24h.');
    const finalDeduped = dedupeJobs(items);
    useDiscoveredJobsStore.getState().setFoundJobs(finalDeduped);
    useDiscoveredJobsStore.getState().setLastSearch('24h New ATS Openings', 'Career Radar');
    useDiscoveredJobsStore.getState().setIsSearching(false);
  };

  // handleSaveToTracker is managed in FoundJobsView

  return (
    <div className="page-content w-full max-w-full px-3 sm:px-8 py-3 sm:py-6 pb-24 sm:pb-10 overflow-y-auto overflow-x-hidden flex flex-col gap-4">
      <div className="w-full max-w-6xl mx-auto space-y-6">
        
        {/* ══════════════════════════════════════════════════════════════
            HERO COMMAND CENTER: SEARCH BAR & PRESET FILTERS
            ══════════════════════════════════════════════════════════════ */}
        <div 
          className="card p-6 space-y-5 border transition-all duration-300 relative overflow-visible z-30"
          style={{
            background: 'var(--bg-card)',
            borderColor: 'var(--border-default)',
            boxShadow: 'var(--card-shadow)'
          }}
        >
          {/* Top Row: Title & Target Industry Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-xl border" style={{ background: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)', color: 'var(--accent-primary)' }}>
                <Search size={18} />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-text-primary font-display tracking-tight">
                  Direct-to-Company Job Search
                </h2>
                <p className="text-[11px] text-text-muted">
                  {totalBackendCompanies > 0
                    ? `Live across ${Object.keys(facets?.catalog_ats_engines || {}).length} ATS engines & ${totalBackendCompanies.toLocaleString()} backend-cataloged employers`
                    : 'Connect to JobScrap backend to load live ATS engines and company catalog'}
                </p>
              </div>
            </div>

            {/* Tech vs Non-Tech Segmented Toggle */}
            <div className="flex p-1 rounded-xl border relative select-none w-full sm:w-72 shadow-xs" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-rim)' }}>
              <div 
                className="absolute top-1 bottom-1 rounded-lg transition-all duration-200"
                style={{
                  left: jobMode === 'tech' ? '4px' : 'calc(50% - 2px)',
                  width: 'calc(50% - 2px)',
                  background: jobMode === 'tech' 
                    ? 'var(--sidebar-item-active)' 
                    : 'rgba(245, 158, 11, 0.12)',
                  border: jobMode === 'tech'
                    ? '1px solid var(--border-glow)'
                    : '1px solid rgba(245, 158, 11, 0.3)',
                }}
              />
              <button
                type="button"
                onClick={() => setJobMode('tech')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg relative z-10 transition-colors cursor-pointer ${jobMode === 'tech' ? 'text-text-primary font-semibold' : 'text-text-muted'}`}
              >
                Tech &amp; Engineering
              </button>
              <button
                type="button"
                onClick={() => setJobMode('nontech')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg relative z-10 transition-colors cursor-pointer ${jobMode === 'nontech' ? 'text-text-primary font-semibold' : 'text-text-muted'}`}
              >
                Business &amp; Ops
              </button>
            </div>
          </div>

          {/* Search Inputs: Roles + Location + Scan Button */}
          <form onSubmit={handleSearch} className="space-y-4 relative overflow-visible z-20">
            <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1.1fr_auto] gap-3 items-center">
              <AutocompleteInput
                id="role-input"
                multi
                values={selectedRoles}
                onToggle={handleRoleToggle}
                onClearAll={() => setSelectedRoles([])}
                placeholder="Select Target Roles (e.g. Software Engineer, Tech Support)..."
                icon={<Briefcase className="h-4 w-4" />}
                groups={activeRoleGroups}
                accentColor={accentColor}
              />

              <AutocompleteInput
                id="location-input"
                value={locQuery}
                onChange={setLocQuery}
                placeholder={geoSuggestion ? `Location (e.g. Remote, ${geoSuggestion})` : 'Location (fetched from backend)'}
                icon={<MapPin className="h-4 w-4" />}
                groups={locationGroups}
              />

              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary px-6 py-2.5 text-xs font-bold flex items-center justify-center space-x-2 shrink-0 h-12 cursor-pointer shadow-md active:scale-95"
              >
                {isLoading ? (
                  <RotateCw className="h-4 w-4 animate-spin" />
                ) : isRescan ? (
                  <RotateCw className="h-4 w-4" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>{isLoading ? 'Scanning...' : isRescan ? 'Rescan Jobs' : 'Search Jobs'}</span>
              </button>
            </div>

            {/* Quick Filter Selects Ribbon */}
            <div className="pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                <CustomFilterSelect
                  value={dateOption}
                  onChange={handleDateOptionChange}
                  options={dateOptions}
                  placeholder="All Dates"
                />

                <CustomFilterSelect
                  value={experienceLevel}
                  onChange={setExperienceLevel}
                  options={experienceOptions}
                  placeholder="All Experience"
                />

                <CustomFilterSelect
                  value={workMode}
                  onChange={setWorkMode}
                  options={workModeOptions}
                  placeholder="All Modes"
                />

                <CustomFilterSelect
                  value={jobType}
                  onChange={setJobType}
                  options={jobTypeOptions}
                  placeholder="All Types"
                />

                <CustomFilterSelect
                  value={minSalary}
                  onChange={setMinSalary}
                  options={SALARY_OPTIONS}
                  placeholder="Min Salary"
                />

                <CustomFilterSelect
                  value={companyTier}
                  onChange={setCompanyTier}
                  options={tierOptions}
                  placeholder="Company Tier"
                />
              </div>

              {showAdvancedFilters && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 animate-fade-in">
                  <input
                    type="text"
                    value={skillsFilter}
                    onChange={(e) => setSkillsFilter(e.target.value)}
                    placeholder="Required skills (e.g. python, fastapi, aws)"
                    className="h-9 px-3 rounded-xl border text-xs outline-none text-text-primary"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                  <input
                    type="text"
                    value={excludeCompanies}
                    onChange={(e) => setExcludeCompanies(e.target.value)}
                    placeholder="Exclude companies (e.g. TCS, Infosys)"
                    className="h-9 px-3 rounded-xl border text-xs outline-none text-text-primary"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                  <label
                    className="h-9 px-3 rounded-xl border text-xs flex items-center justify-between cursor-pointer text-text-secondary"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  >
                    <span>Visa Sponsorship Only</span>
                    <input
                      type="checkbox"
                      checked={visaOnly}
                      onChange={(e) => setVisaOnly(e.target.checked)}
                      className="h-4 w-4 accent-cyan-500"
                    />
                  </label>
                </div>
              )}
            </div>
          </form>

          {/* Natural Language Search + Career Radar Bar */}
          <form onSubmit={handleNaturalLanguageSearch} className="flex flex-col sm:flex-row gap-2 pt-1">
            <div className="relative flex-1">
              <Sparkles size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-400" />
              <input
                type="text"
                value={nlQuery}
                onChange={(e) => setNlQuery(e.target.value)}
                placeholder='Ask in plain English (e.g. "remote python roles in fintech 0-2 yoe paying >15 LPA")'
                className="w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none text-text-primary focus:border-cyan-500/50"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={isLoading || !nlQuery.trim()}
                className="h-9 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 text-cyan-400 hover:border-cyan-500/50 transition-colors cursor-pointer disabled:opacity-50"
                style={{ background: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
              >
                <Sparkles size={13} />
                <span>Smart NL Search</span>
              </button>
              <button
                type="button"
                onClick={handleCareerRadarFeed}
                disabled={isLoading}
                className="h-9 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 text-emerald-400 hover:border-emerald-500/50 transition-colors cursor-pointer disabled:opacity-50"
                style={{ background: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
                title="Load newly discovered direct-ATS jobs from the last 24h"
              >
                <Radar size={13} />
                <span>24h Radar</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAdvancedFilters((v) => !v)}
                className="h-9 px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                style={{ background: 'var(--bg-surface-raised)', borderColor: showAdvancedFilters ? 'var(--accent-primary)' : 'var(--border-subtle)' }}
              >
                <SlidersHorizontal size={13} />
                <span>More Filters</span>
              </button>
            </div>
          </form>

          {/* Quick Preset Filter Chips (derived from backend /filters & /geo) */}
          {popularPresets.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
            <span className="text-xs font-medium text-text-muted mr-1">Popular:</span>
            {popularPresets.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setSelectedRoles([preset.role]);
                  setLocQuery(preset.loc);
                  handleSearch(undefined, [preset.role], preset.loc);
                }}
                className="text-xs font-medium px-2.5 py-1 rounded-lg border text-text-secondary hover:text-text-primary hover:border-primary/40 transition-colors cursor-pointer select-none"
                style={{ background: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════════════════════
            LIVE PROGRESS BAR (DURING SCAN)
            ══════════════════════════════════════════════════════════════ */}
        {isLoading && (
          <div className="card p-5 space-y-3.5 border animate-fade-in" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <Clock className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-text-primary font-display">
                      Scanning Company Career Portals
                    </span>
                    <span className="text-xs font-mono font-medium text-primary tabular-nums">
                      {searchProgress}%
                    </span>
                  </div>
                  <span className="text-[11px] text-text-muted block mt-0.5">
                    {loadingPhase || `Querying active scrapers...`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStopSearch}
                  className="bg-danger/15 hover:bg-danger/25 text-danger font-bold text-xs px-3 py-1.5 rounded-xl flex items-center space-x-1.5 transition-all border border-danger/30 cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop Search</span>
                </button>
              </div>
            </div>

            {/* Progress Track */}
            <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-input)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${searchProgress}%`,
                  background: 'linear-gradient(90deg, #06B6D4 0%, #3B82F6 50%, #10B981 100%)',
                  boxShadow: '0 0 10px rgba(6, 182, 212, 0.4)'
                }}
              />
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DISCOVERY RADAR & PORTAL SCAN SUMMARY (CARDS MOVED TO FOUND TAB)
            ══════════════════════════════════════════════════════════════ */}
        {hasSearched && (
          <div className="card p-5 sm:p-6 space-y-4 rounded-2xl border animate-fade-in shadow-xl" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <h3 className="text-sm sm:text-base font-semibold text-text-primary font-display">
                    {isLoading ? 'Scanning Company Portals' : 'Scan Complete'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md text-xs font-mono font-medium bg-primary/10 text-primary border border-primary/25 tabular-nums">
                    {untrackedResults.length} Jobs Discovered
                  </span>
                </div>
                <p className="text-xs text-text-muted">
                  All listings are streamed into your dedicated <strong>Found Jobs</strong> tab with source filters, instant ATS resume tailoring, and 1-click tracker saving.
                </p>
              </div>

              {/* Direct Jump to Found Jobs Button */}
              <button
                type="button"
                onClick={() => setActiveTab('found_jobs')}
                className="btn-primary text-xs sm:text-sm px-4 py-2 flex items-center justify-center space-x-2 font-medium cursor-pointer shrink-0"
              >
                <span>View {untrackedResults.length} Found Jobs</span>
                <ExternalLink size={14} strokeWidth={1.5} />
              </button>
            </div>

            {/* Platform Source Breakdown Badges */}
            <div className="pt-3 border-t flex flex-wrap items-center gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-medium text-text-muted mr-1">ATS Engines:</span>
              {Object.entries(sourceCounts).map(([src, count]) => (
                <span 
                  key={src} 
                  className="px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center space-x-1.5"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <span className="text-text-secondary">{src}:</span>
                  <strong className="text-primary font-mono tabular-nums">{count}</strong>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            ROLE DISCOVERY CATEGORIES ACCORDION / EXPLORER
            ══════════════════════════════════════════════════════════════ */}
        <div className="card p-6 space-y-4 border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <h3 className="text-sm font-semibold text-text-primary font-display flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
                <span>Explore Roles by Technical Category</span>
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Click any role pill to add it to your search criteria.
              </p>
            </div>
            <span className="text-xs font-mono font-medium text-primary px-2.5 py-1 rounded-md border bg-primary/10 border-primary/25 tabular-nums">
              {selectedRoles.length} Roles Active
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeRoleGroups.map(group => {
              const sectionSelectedCount = group.items.filter(item => selectedRoles.includes(item)).length;
              const isAllSectionSelected = sectionSelectedCount === group.items.length;

              return (
                <div
                  key={group.group}
                  className="p-4 rounded-xl border space-y-2.5 transition-colors hover:border-border-default"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-xs font-semibold text-text-primary truncate font-display">
                      {group.group}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (isAllSectionSelected) {
                          setSelectedRoles(prev => prev.filter(r => !group.items.includes(r)));
                        } else {
                          setSelectedRoles(prev => Array.from(new Set([...prev, ...group.items])));
                        }
                      }}
                      className="text-[11px] font-medium text-primary hover:underline px-2 py-0.5 rounded-md cursor-pointer shrink-0"
                      style={{ background: 'var(--sidebar-item-active)' }}
                    >
                      {isAllSectionSelected ? 'Deselect' : 'Select All'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map(item => {
                      const isSelected = selectedRoles.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => handleRoleToggle(item)}
                          className="text-xs font-medium px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 border"
                          style={{
                            background: isSelected
                              ? 'var(--sidebar-item-active)'
                              : 'var(--bg-surface-raised)',
                            color: isSelected
                              ? 'var(--accent-primary)'
                              : 'var(--text-secondary)',
                            borderColor: isSelected
                              ? 'var(--border-glow)'
                              : 'var(--border-subtle)',
                          }}
                        >
                          <span>{item}</span>
                          <span className={`text-[11px] font-mono ${isSelected ? 'text-primary' : 'opacity-40'}`}>
                            {isSelected ? '✓' : '+'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>


    </div>
  );
};
