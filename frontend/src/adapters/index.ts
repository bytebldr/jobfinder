import {
  greenhouseAdapter,
  ashbyAdapter,
  leverAdapter,
  smartrecruitersAdapter,
  workdayAdapter,
  searchDirectCompany,
} from './atsEngineAdapter';
import type { JobAdapter } from './types';

export const adapters: JobAdapter[] = [
  greenhouseAdapter,
  ashbyAdapter,
  leverAdapter,
  smartrecruitersAdapter,
  workdayAdapter,
];

export { searchDirectCompany };
export * from './types';
export type { JobStatus } from '../db/schema';
