import { Capacitor, CapacitorHttp } from '@capacitor/core';

const STORAGE_KEY = 'jobfinder_backend_url';

export const isNativeMobile = (): boolean => {
  try {
    return (
      Capacitor.isNativePlatform() ||
      Capacitor.getPlatform() === 'android' ||
      typeof (window as any).NativeUpdater !== 'undefined'
    );
  } catch {
    return false;
  }
};

export const getBackendUrl = (): string => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }

  const envUrl = (import.meta.env.VITE_PYTHON_BACKEND_URL as string)?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  return 'http://localhost:8000';
};

export const setBackendUrl = (url: string): void => {
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (!clean) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, clean);
    }
  } catch (err) {
    console.error('Failed to save backend URL to localStorage:', err);
  }
};

export interface BackendResponse<T = any> {
  ok: boolean;
  status?: number;
  data?: T;
  error?: string;
}

export const fetchBackendJson = async <T = any>(
  endpoint: string,
  timeoutMs = 8000,
  urlOverride?: string
): Promise<BackendResponse<T>> => {
  const base = urlOverride ? urlOverride.trim().replace(/\/+$/, '') : getBackendUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const fullUrl = `${base}${cleanEndpoint}`;

  if (isNativeMobile()) {
    try {
      const res = await CapacitorHttp.get({
        url: fullUrl,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'JobFinder-Mobile-Android',
        },
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });

      const ok = res.status >= 200 && res.status < 300;
      let parsedData = res.data;
      if (typeof parsedData === 'string') {
        try {
          parsedData = JSON.parse(parsedData);
        } catch {
          // Keep as string if not JSON
        }
      }

      return {
        ok,
        status: res.status,
        data: ok ? (parsedData as T) : undefined,
        error: ok ? undefined : `HTTP status ${res.status}`,
      };
    } catch (err: any) {
      return {
        ok: false,
        error: err.message || 'Native network error',
      };
    }
  }

  // Web Browser fallback
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(fullUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as T;
      return { ok: true, status: res.status, data };
    }
    return { ok: false, status: res.status, error: `HTTP ${res.status}` };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      ok: false,
      error: err.name === 'AbortError' ? 'Connection timed out' : err.message || 'Fetch failed',
    };
  }
};

export const postBackendJson = async <T = any>(
  endpoint: string,
  body?: Record<string, any>,
  timeoutMs = 10000,
  urlOverride?: string
): Promise<BackendResponse<T>> => {
  const base = urlOverride ? urlOverride.trim().replace(/\/+$/, '') : getBackendUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const fullUrl = `${base}${cleanEndpoint}`;

  if (isNativeMobile()) {
    try {
      const res = await CapacitorHttp.post({
        url: fullUrl,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': 'JobFinder-Mobile-Android',
        },
        data: body || {},
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      const ok = res.status >= 200 && res.status < 300;
      let parsedData = res.data;
      if (typeof parsedData === 'string') {
        try {
          parsedData = JSON.parse(parsedData);
        } catch {
          // ignore
        }
      }
      return {
        ok,
        status: res.status,
        data: ok ? (parsedData as T) : undefined,
        error: ok ? undefined : `HTTP status ${res.status}`,
      };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Native network error' };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(fullUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as T;
      return { ok: true, status: res.status, data };
    }
    return { ok: false, status: res.status, error: `HTTP ${res.status}` };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      ok: false,
      error: err.name === 'AbortError' ? 'Connection timed out' : err.message || 'POST failed',
    };
  }
};

export interface HealthInfo {
  ok: boolean;
  latencyMs?: number;
  version?: string;
  engine?: string;
  catalogSize?: number;
  storedJobs?: {
    total?: number;
    live?: number;
    closed?: number;
    companies_with_jobs?: number;
  };
  error?: string;
}

export const pingBackend = async (candidateUrl?: string): Promise<HealthInfo> => {
  const start = performance.now();
  const res = await fetchBackendJson<{
    status?: string;
    version?: string;
    engine?: string;
    catalog_size?: number;
    stored_jobs?: {
      total?: number;
      live?: number;
      closed?: number;
      companies_with_jobs?: number;
    };
  }>('/health', 4000, candidateUrl);

  const latencyMs = Math.round(performance.now() - start);

  if (res.ok && res.data) {
    return {
      ok: true,
      latencyMs,
      version: res.data.version || 'v0.5.0-alpha',
      engine: res.data.engine || 'JobScrap Direct Career API',
      catalogSize: res.data.catalog_size,
      storedJobs: res.data.stored_jobs,
    };
  }

  return {
    ok: false,
    latencyMs,
    error: res.error || 'Server unreachable',
  };
};

export const searchCompaniesCatalog = async (
  query?: string,
  industry?: string,
  atsType?: string,
  limit = 50
) => {
  const params = new URLSearchParams();
  if (query) params.set('query', query);
  if (industry) params.set('industry', industry);
  if (atsType) params.set('ats_type', atsType);
  params.set('limit', String(limit));
  return fetchBackendJson<{ count: number; companies: any[] }>(`/companies?${params.toString()}`, 6000);
};

export const triggerBackendSync = async (params?: {
  query?: string;
  location?: string;
  industry?: string;
  atsType?: string;
  tier?: number;
  company?: string;
}) => {
  const sp = new URLSearchParams();
  if (params?.query) sp.set('query', params.query);
  if (params?.location) sp.set('location', params.location);
  if (params?.industry) sp.set('industry', params.industry);
  if (params?.atsType) sp.set('ats_type', params.atsType);
  if (params?.tier !== undefined) sp.set('tier', String(params.tier));
  if (params?.company) sp.set('company', params.company);
  const qs = sp.toString();
  return postBackendJson<{ status: string; message: string }>(`/sync${qs ? `?${qs}` : ''}`, undefined, 8000);
};

export interface BackendFilterFacets {
  canonical_industries?: string[];
  catalog_industries?: Record<string, number>;
  catalog_ats_engines?: Record<string, number>;
  catalog_tiers?: Record<string, number>;
  portal_types?: Record<string, number>;
  role_categories?: Record<string, { label: string; sub_roles: { slug: string; label: string; query: string }[] }>;
  role_presets?: string[];
  filter_options?: {
    date_ranges?: { value: string; label: string; hours?: number; days?: number }[];
    experience_levels?: { value: string; label: string }[];
    work_modes?: { value: string; label: string }[];
    job_types?: { value: string; label: string }[];
    company_tiers?: { value: number | string; label: string }[];
  };
  top_locations?: Record<string, number>;
  countries?: Record<string, number>;
  top_skills?: Record<string, number>;
}

export const fetchFilterFacets = () =>
  fetchBackendJson<BackendFilterFacets>('/filters', 6000);

export const fetchGeoLocation = () =>
  fetchBackendJson<{
    city?: string | null;
    country?: string | null;
    suggested_location?: string | null;
    include_remote_recommended?: boolean;
    source?: string;
  }>('/geo', 4000);

export const searchJobsNaturalLanguage = (prompt: string, live = false, limit = 25) =>
  postBackendJson<{ prompt: string; mode: string; count: number; jobs: any[] }>(
    '/search/nl',
    { prompt, live, limit, max_companies: 20 },
    live ? 25000 : 6000
  );

export const matchCandidateJobs = (skills: string[], resumeText?: string, location?: string, limit = 25) =>
  postBackendJson<{ extracted_skills?: string[]; count: number; jobs: any[] }>(
    '/match',
    {
      skills,
      resume_text: resumeText || '',
      location: location || undefined,
      limit,
    },
    8000
  );

export const fetchNewJobsFeed = (hours = 24, atsType?: string, limit = 50) => {
  const params = new URLSearchParams({ posted_within_hours: String(hours), limit: String(limit) });
  if (atsType) params.set('ats_type', atsType);
  return fetchBackendJson<{ query?: string; mode?: string; count: number; jobs: any[] }>(`/search?${params.toString()}`, 6000);
};

export interface InstalledScraperEntry {
  id: string;
  name: string;
  repo_url: string;
  path: string;
  builtin?: boolean;
  installed?: boolean;
  files_count?: number;
  installed_at?: string;
}

export const fetchScrapersList = () =>
  fetchBackendJson<{
    scrapers_dir: string;
    active_scraper: string;
    scrapers: InstalledScraperEntry[];
  }>('/scrapers', 6000);

export const installScraperEngine = (id: string, name: string, repoUrl: string, activate = true) =>
  postBackendJson<{ status: string; scraper: InstalledScraperEntry; active_scraper: string }>(
    '/scrapers/install',
    { id, name, repo_url: repoUrl, activate },
    35000
  );

export const selectActiveScraper = (id: string) =>
  postBackendJson<{ status: string; active_scraper: string; scraper: InstalledScraperEntry }>(
    '/scrapers/select',
    { id },
    6000
  );

export const deleteInstalledScraper = async (id: string): Promise<BackendResponse<{ status: string; deleted: string; active_scraper: string }>> => {
  const base = getBackendUrl();
  try {
    const res = await fetch(`${base}/scrapers/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      return { ok: true, status: res.status, data: await res.json() };
    }
    const err = await res.json().catch(() => ({}));
    return { ok: false, status: res.status, error: err.detail || `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Delete failed' };
  }
};
