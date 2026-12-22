/**
 * RFC 9728 Protected Resource Metadata and RFC 8414 Authorization Server Metadata handlers
 * (MCP Authorization Specification 2026-07-28; ADR mcp-server/0003 Decision 2; ADRs 0007, 0008).
 */

import { getOAuthProtectedResourceMetadataUrl } from '@modelcontextprotocol/server';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Cache-Control': 'no-store',
};

export const WRITE_PHASE_1_SCOPE = 'mcp:write:phase-1';
export const WRITE_PHASE_2_SCOPE = 'mcp:write:phase-2';

export function buildProtectedResourceMetadata(publicOrigin, { writesPhase = 'off' } = {}) {
  const resource = `${publicOrigin}/mcp`;
  const scopes = ['mcp'];
  if (writesPhase === 'phase-1' || writesPhase === 'phase-2') scopes.push(WRITE_PHASE_1_SCOPE);
  if (writesPhase === 'phase-2') scopes.push(WRITE_PHASE_2_SCOPE);
  return {
    resource,
    authorization_servers: [publicOrigin],
    bearer_methods_supported: ['header'],
    // MCP 2026-07-28: omit offline_access from Protected Resource Metadata; advertise it in AS metadata.
    scopes_supported: scopes,
    resource_name: 'Tapestry MCP Server',
  };
}

export function buildAuthorizationServerMetadata(publicOrigin, { writesPhase = 'off' } = {}) {
  const scopes = ['mcp', 'offline_access'];
  if (writesPhase === 'phase-1' || writesPhase === 'phase-2') scopes.push(WRITE_PHASE_1_SCOPE);
  if (writesPhase === 'phase-2') scopes.push(WRITE_PHASE_2_SCOPE);
  return {
    issuer: publicOrigin,
    authorization_endpoint: `${publicOrigin}/oauth/authorize`,
    token_endpoint: `${publicOrigin}/oauth/token`,
    revocation_endpoint: `${publicOrigin}/oauth/revoke`,
    revocation_endpoint_auth_methods_supported: ['none'],
    registration_endpoint: `${publicOrigin}/oauth/register`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_methods_supported: ['none'],
    code_challenge_methods_supported: ['S256'],
    scopes_supported: scopes,
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  };
}

export function protectedResourceMetadataUrl(publicOrigin) {
  return getOAuthProtectedResourceMetadataUrl(new URL(`${publicOrigin}/mcp`));
}

function jsonMetadataResponse(request, payload) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: 'GET, HEAD, OPTIONS', 'Content-Type': 'application/json' },
    });
  }
  const body = request.method === 'HEAD' ? null : JSON.stringify(payload);
  return new Response(body, {
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/**
 * Handle RFC 9728 and RFC 8414 discovery routes, or return null when the path is not a metadata route.
 */
export function handleMetadataRequest(request, publicOrigin, opts = {}) {
  const { pathname } = new URL(request.url);
  if (pathname === '/.well-known/oauth-protected-resource/mcp' || pathname === '/.well-known/oauth-protected-resource') {
    return jsonMetadataResponse(request, buildProtectedResourceMetadata(publicOrigin, opts));
  }
  if (pathname === '/.well-known/oauth-authorization-server') {
    return jsonMetadataResponse(request, buildAuthorizationServerMetadata(publicOrigin, opts));
  }
  return null;
}
