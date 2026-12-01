export interface JobListing {
  id?: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  url: string;
  source: string;
  sourceType?: string;
  postedDate: string; // YYYY-MM-DD
  description: string;
  alsoOn?: string[];
  isRemote?: boolean;
  jobType?: string;
  experienceLevel?: string;
  department?: string;
  minSalaryInr?: number;
  maxSalaryInr?: number;
  status?: string;
}

export interface CompanyProfile {
  id: string;
  name: string;
  domain: string;
  careers_url: string;
  industry: string;
  hq_location: string;
  tier: number;
  ats_type: string;
  ats_identifier?: string | null;
  tags: string[];
}

export interface JobAdapter {
  id: string;
  name: string;
  protocol?: string;
  fetchJobs: (query: string, location: string, postedAfter?: string) => Promise<JobListing[]>;
}
