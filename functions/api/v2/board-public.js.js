import { handleBoardPublicJs } from '../../../scripts/cf-pages-proxy.mjs';

export function onRequest(context) {
  return handleBoardPublicJs({ request: context.request, env: context.env });
}
