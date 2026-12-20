import type { JobAdapter, JobListing, JobSearchFilters } from './types';
import { fetchBackendJson } from '../utils/backendService';

const ENGINE_DISPLAY_NAMES: Record<string, string> = {
  greenhouse: 'Greenhouse',
  ashby: 'Ashby HQ',
  lever: 'Lever',
  smartrecruiters: 'SmartRecruiters',
  workday: 'Workday CX',
  workable: 'Workable',
  bamboohr: 'BambooHR',
  rippling: 'Rippling',
  dover: 'Dover',
  darwinbox: 'Darwinbox',
  zohorecruit: 'Zoho Recruit',
  jsonld: 'Direct Career',
  custom: 'Direct Career',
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
    matchScore: typeof raw.match_score === 'number' ? raw.match_score : undefined,
    matchedSkills: Array.isArray(raw.matched_skills) ? raw.matched_skills : undefined,
    missingSkills: Array.isArray(raw.missing_skills) ? raw.missing_skills : undefined,
  };
};

/**
 * Fetches live or synced jobs for a specific ATS engine from JobScrap API.
 * Returns [] if backend is offline or has no matches (no hardcoded/mock fallback).
 */
const fetchFromAtsEngine = async (
  atsType: string,
  query: string,
  location: string,
  postedAfter?: string,
  filters?: JobSearchFilters
): Promise<JobListing[]> => {
  const buildParams = (live: boolean) => {
    const params = new URLSearchParams();
    if (filters?.rolePreset?.trim()) {
      params.set('role_preset', filters.rolePreset.trim());
    } else if (query.trim()) {
      params.set('query', query.trim());
    }
    if (location.trim()) {
      params.set('location', location.trim());
      params.set('include_remote', 'true');
    }
    params.set('ats_type', atsType);
    params.set('live', String(live));
    params.set('max_companies', atsType === 'workday' ? '5' : '15');
    params.set('limit', '25');
    if (postedAfter) params.set('posted_after', postedAfter);
    if (filters?.workMode && filters.workMode !== 'all') params.set('work_mode', filters.workMode);
    if (filters?.jobType && filters.jobType !== 'all') params.set('job_type', filters.jobType);
    if (filters?.experienceLevel && filters.experienceLevel !== 'all') params.set('experience_level', filters.experienceLevel);
    if (filters?.minSalaryLpa && filters.minSalaryLpa !== 'all') params.set('min_salary_lpa', filters.minSalaryLpa);
    if (filters?.tier && filters.tier !== 'all') params.set('tier', filters.tier);
    if (filters?.skills?.trim()) params.set('skills', filters.skills.trim());
    if (filters?.department?.trim()) params.set('department', filters.department.trim());
    if (filters?.excludeCompanies?.trim()) params.set('exclude_companies', filters.excludeCompanies.trim());
    if (filters?.visaSponsored === 'true') params.set('visa_sponsored', 'true');
    if (filters?.sortBy && filters.sortBy !== 'recent') params.set('sort_by', filters.sortBy);
    return params.toString();
  };

  for (const liveMode of [true, false]) {
    try {
      const endpoint = `/search?${buildParams(liveMode)}`;
      const res = await fetchBackendJson<{ jobs?: any[] } | any[]>(endpoint, liveMode ? 25000 : 4000);
      if (res.ok && res.data) {
        const rawList = Array.isArray(res.data) ? res.data : res.data.jobs;
        if (Array.isArray(rawList) && rawList.length > 0) {
          return rawList.map(item => normalizeV05Job(item, atsType));
        }
      }
    } catch {
      // Backend offline or timed out; try next mode
    }
  }

  return [];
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
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('greenhouse', query, location, postedAfter, filters),
};

export const ashbyAdapter: JobAdapter = {
  id: 'ashby',
  name: 'Ashby HQ',
  protocol: 'GraphQL API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('ashby', query, location, postedAfter, filters),
};

export const leverAdapter: JobAdapter = {
  id: 'lever',
  name: 'Lever',
  protocol: 'Postings v0 API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('lever', query, location, postedAfter, filters),
};

export const smartrecruitersAdapter: JobAdapter = {
  id: 'smartrecruiters',
  name: 'SmartRecruiters',
  protocol: 'Postings v1 REST',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('smartrecruiters', query, location, postedAfter, filters),
};

export const workdayAdapter: JobAdapter = {
  id: 'workday',
  name: 'Workday CX',
  protocol: 'Career Experience API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('workday', query, location, postedAfter, filters),
};

export const workableAdapter: JobAdapter = {
  id: 'workable',
  name: 'Workable',
  protocol: 'Workable v3 API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('workable', query, location, postedAfter, filters),
};

export const bamboohrAdapter: JobAdapter = {
  id: 'bamboohr',
  name: 'BambooHR',
  protocol: 'Careers JSON API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('bamboohr', query, location, postedAfter, filters),
};

export const ripplingAdapter: JobAdapter = {
  id: 'rippling',
  name: 'Rippling',
  protocol: 'Rippling ATS API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('rippling', query, location, postedAfter, filters),
};

export const doverAdapter: JobAdapter = {
  id: 'dover',
  name: 'Dover',
  protocol: 'Dover Jobs API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('dover', query, location, postedAfter, filters),
};

export const darwinboxAdapter: JobAdapter = {
  id: 'darwinbox',
  name: 'Darwinbox',
  protocol: 'Enterprise Career API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('darwinbox', query, location, postedAfter, filters),
};

export const zohorecruitAdapter: JobAdapter = {
  id: 'zohorecruit',
  name: 'Zoho Recruit',
  protocol: 'Zoho Recruit API',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('zohorecruit', query, location, postedAfter, filters),
};

export const jsonldAdapter: JobAdapter = {
  id: 'jsonld',
  name: 'Direct Career',
  protocol: 'Schema.org JSON-LD',
  fetchJobs: (query, location, postedAfter, filters) => fetchFromAtsEngine('jsonld', query, location, postedAfter, filters),
};

export { normalizeV05Job };
