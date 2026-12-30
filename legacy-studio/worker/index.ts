import { studioBoundary } from "../domain/studio-access";
import { reconcileCommerce } from "../domain/live-payments";
import type { RolloutSettings } from "../domain/rollout-services";
import { scheduledChecks } from "../domain/reconciliation";
import type { TestSettings } from "../domain/stripe-test";
import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

const worker = {
  async scheduled(_event: ScheduledController, env: Cloudflare.Env) {
    if (!env.DB) return;
    try {
      await scheduledChecks(env.DB, env as Cloudflare.Env & TestSettings);
    } finally {
      await reconcileCommerce(env.DB, env as Cloudflare.Env & RolloutSettings);
    }
  },
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    // Dev preview uses the local, tab-only sample when no identity is present.
    if (!import.meta.env.DEV) {
      const config = env as Cloudflare.Env & { WEBUME_STUDIO_ACCOUNTS?: string };
      const blocked = studioBoundary(request, config.WEBUME_STUDIO_ACCOUNTS);
      if (blocked) return blocked;
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
