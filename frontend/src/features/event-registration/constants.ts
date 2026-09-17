import { ProgramDetail } from './types';

/**
 * Event business data must come from the backend. An empty catalog makes the
 * registration page fail closed instead of rendering stale price, capacity,
 * payment, or venue data when the API is unavailable.
 */
export const FALLBACK_EVENT_CATALOG: Record<string, ProgramDetail> = {};
