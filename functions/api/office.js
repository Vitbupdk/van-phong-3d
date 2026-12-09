import { handleOfficeProxy } from '../../scripts/cf-pages-proxy.mjs';

export function onRequest(context) {
  return handleOfficeProxy({ request: context.request, env: context.env });
}
