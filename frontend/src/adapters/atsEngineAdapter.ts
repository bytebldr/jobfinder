import type { JobAdapter, JobListing } from './types';
import { fetchBackendJson } from '../utils/backendService';
import bundledJobsData from '../assets/bundledJobs.json';

const ENGINE_DISPLAY_NAMES: Record<string, string> = {
  greenhouse: 'Greenhouse',
  ashby: 'Ashby HQ',
  lever: 'Lever',
  smartrecruiters: 'SmartRecruiters',
  workday: 'Workday CX',
};

const normalizeV05Job = (raw: any, fallbackSource: string): JobListing => {
  const rawSource = String(raw.source || fallbackSource || 'ats').toLowerCase();
  const displaySource = ENGINE_DISPLAY_NAMES[rawSource] || raw.source || fallbackSource;

  let salaryText = '';
  if (typeof raw.salary === 'string') {
    salaryText = raw.salary;
  } else if (raw.min_salary_inr || raw.max_salary_inr) {
    const minLpa = raw.min_salary_inr ? (raw.min_salary_inr / 100000).toFixed(1) : null;
    const maxLpa = raw.max_salary_inr ? (raw.max_salary_inr / 100000).toFixed(1) : null;
    if (minLpa && maxLpa) salaryText = `₹${minLpa} - ${maxLpa} LPA`;
    else if (minLpa) salaryText = `₹${minLpa}+ LPA`;
  }

  const postedRaw = raw.postedDate || raw.posted_date || raw.scraped_at || '';
  const postedDate = postedRaw ? String(postedRaw).split('T')[0] : new Date().toISOString().split('T')[0];

  return {
    id: raw.id,
    title: raw.title || 'Software Engineer',
    company: raw.company || 'Company',
    location: raw.location || (raw.is_remote ? 'Remote' : 'India'),
    salary: salaryText,
    url: raw.url || '',
    source: displaySource,
    sourceType: raw.source_type || 'ats',
    postedDate,
    description: raw.description || (raw.department ? `Department: ${raw.department}` : ''),
    isRemote: Boolean(raw.is_remote ?? raw.isRemote),
    jobType: raw.job_type || raw.jobType,
    experienceLevel: raw.experience_level || raw.experienceLevel,
    department: raw.department,
    minSalaryInr: raw.min_salary_inr,
    maxSalaryInr: raw.max_salary_inr,
    status: raw.status || 'live',
  };
};

/**
 * Fetches live or synced jobs for a specific ATS engine from JobScrap v0.5.0 API,
 * falling back to bundled verified dataset when offline / standalone.
 */
const fetchFromAtsEngine = async (
  atsType: string,
  query: string,
  location: string,
  postedAfter?: string
): Promise<JobListing[]> => {
  const buildParams = (live: boolean) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('query', query.trim());
    if (location.trim() && location.trim().toLowerCase() !== 'india') {
      params.set('location', location.trim());
    }
    params.set('ats_type', atsType);
    params.set('live', String(live));
    params.set('max_companies', '20');
    params.set('limit', '25');
    if (postedAfter) params.set('posted_after', postedAfter);
    return params.toString();
  };

  // 1. Query live ATS endpoints (and synced DB if live returns 0)
  let backendReachable = false;
  for (const liveMode of [true, false]) {
    try {
      const endpoint = `/search?${buildParams(liveMode)}`;
      const res = await fetchBackendJson<{ jobs?: any[] } | any[]>(endpoint, liveMode ? 25000 : 4000);
      if (res.ok && res.data) {
        backendReachable = true;
        const rawList = Array.isArray(res.data) ? res.data : res.data.jobs;
        if (Array.isArray(rawList) && rawList.length > 0) {
          return rawList.map(item => normalizeV05Job(item, atsType));
        }
      }
    } catch {
      // Backend offline or timed out; try next mode
    }
  }

  // If the JobScrap backend IS connected, never fall back to bundled offline data
  if (backendReachable) {
    return [];
  }

  // 2. Standalone / Offline fallback using bundled dataset (distributed across ATS engines)
  const engineKeys = Object.keys(ENGINE_DISPLAY_NAMES);
  const engineIdx = engineKeys.indexOf(atsType);
  const allBundled = bundledJobsData as JobListing[];

  const qLower = query.toLowerCase().trim();
  const lLower = location.toLowerCase().trim();

  let matches = allBundled.filter((j, idx) => {
    // Partition bundled dataset deterministically across the 5 ATS engines when offline
    if (engineIdx >= 0 && idx % engineKeys.length !== engineIdx) return false;
    const text = `${j.title} ${j.description} ${j.company}`.toLowerCase();
    const loc = (j.location || '').toLowerCase();
    const mQ = !qLower || text.includes(qLower) || qLower.split(/\s+/).some(w => w.length > 3 && text.includes(w));
    const mL = !lLower || lLower === 'india' || loc.includes(lLower) || lLower.includes(loc) || loc.includes('remote');
    return mQ && mL;
  });

  if (matches.length === 0 && qLower) {
    matches = allBundled.filter((j, idx) => {
      if (engineIdx >= 0 && idx % engineKeys.length !== engineIdx) return false;
      const text = `${j.title} ${j.description}`.toLowerCase();
      return text.includes(qLower) || qLower.split(/\s+/).some(w => w.length > 3 && text.includes(w));
    });
  }

  if (matches.length === 0) {
    matches = allBundled.filter((_, idx) => engineIdx < 0 || idx % engineKeys.length === engineIdx).slice(0, 10);
  }

  return matches.slice(0, 15).map(j => ({
    ...j,
    source: ENGINE_DISPLAY_NAMES[atsType] || j.source,
    sourceType: 'ats',
  }));
};

/**
 * Direct-to-Company extraction (e.g. "Razorpay", "Sarvam AI", or "cred.club")
 */
export const searchDirectCompany = async (companyOrDomain: string): Promise<JobListing[]> => {
  const clean = companyOrDomain.trim();
  if (!clean) return [];
  const res = await fetchBackendJson<{ company: string; count: number; jobs: any[] }>(
    `/companies/${encodeURIComponent(clean)}/jobs`,
    12000
  );
  if (res.ok && res.data && Array.isArray(res.data.jobs)) {
    return res.data.jobs.map(item => normalizeV05Job(item, item.source || 'ats'));
  }
  return [];
};

export const greenhouseAdapter: JobAdapter = {
  id: 'greenhouse',
  name: 'Greenhouse',
  protocol: 'Board JSON API',
  fetchJobs: (query, location, postedAfter) => fetchFromAtsEngine('greenhouse', query, location, postedAfter),
};

export const ashbyAdapter: JobAdapter = {
  id: 'ashby',
  name: 'Ashby HQ',
  protocol: 'GraphQL API',
  fetchJobs: (query, location, postedAfter) => fetchFromAtsEngine('ashby', query, location, postedAfter),
};

export const leverAdapter: JobAdapter = {
  id: 'lever',
  name: 'Lever',
  protocol: 'Postings v0 API',
  fetchJobs: (query, location, postedAfter) => fetchFromAtsEngine('lever', query, location, postedAfter),
};

export const smartrecruitersAdapter: JobAdapter = {
  id: 'smartrecruiters',
  name: 'SmartRecruiters',
  protocol: 'Postings v1 REST',
  fetchJobs: (query, location, postedAfter) => fetchFromAtsEngine('smartrecruiters', query, location, postedAfter),
};

export const workdayAdapter: JobAdapter = {
  id: 'workday',
  name: 'Workday CX',
  protocol: 'Career Experience API',
  fetchJobs: (query, location, postedAfter) => fetchFromAtsEngine('workday', query, location, postedAfter),
};
