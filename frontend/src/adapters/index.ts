import {
  greenhouseAdapter,
  ashbyAdapter,
  leverAdapter,
  smartrecruitersAdapter,
  workdayAdapter,
  workableAdapter,
  bamboohrAdapter,
  ripplingAdapter,
  doverAdapter,
  darwinboxAdapter,
  zohorecruitAdapter,
  jsonldAdapter,
  searchDirectCompany,
} from './atsEngineAdapter';
import type { JobAdapter } from './types';

export const adapters: JobAdapter[] = [
  greenhouseAdapter,
  ashbyAdapter,
  leverAdapter,
  smartrecruitersAdapter,
  workdayAdapter,
  workableAdapter,
  bamboohrAdapter,
  ripplingAdapter,
  doverAdapter,
  darwinboxAdapter,
  zohorecruitAdapter,
  jsonldAdapter,
];

export { searchDirectCompany };
export * from './types';
export type { JobStatus } from '../db/schema';
