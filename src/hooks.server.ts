import { building, dev } from "$app/env";
import type { Handle } from "@sveltejs/kit/hooks";
import { env } from "cloudflare:workers";
import { handleAgentRequest } from "#lib/agent-response.ts";
import { withFrameProtection } from "#lib/frame-protection.ts";

export const handle: Handle = async ({ event, resolve }) => {
  // Dev and prerendering render pages themselves; only the built Worker serves them from assets.
  if (dev || building) return resolve(event);
  return withFrameProtection(
    await handleAgentRequest(event.request, env.ASSETS, () => resolve(event)),
  );
};
