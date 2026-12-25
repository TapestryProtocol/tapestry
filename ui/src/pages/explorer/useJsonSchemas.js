import { useReadAll } from './readAll';

/**
 * graph check-json-schemas for the whole graph, every page of it, as useReadAll gives it. The Health Audit's "Overview"
 * and "JSON Schemas and Property Trees" both read through here, and both count with auditOf, so neither can say what the
 * other doesn't (ADR graph-health-overview/0001 Decision 1).
 */
const CHECK = '/api/tapestry/graph/check-json-schemas';
const QUERY = { pov: 'everyone', limit: '50' };

export const useJsonSchemas = (onReadStatus) => useReadAll(CHECK, QUERY, 'concepts', onReadStatus);
