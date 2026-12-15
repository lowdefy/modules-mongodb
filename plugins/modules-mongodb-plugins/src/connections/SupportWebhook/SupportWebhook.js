/**
 * SupportWebhook — checks that a support webhook delivery was signed by
 * Pelican with the app's webhook secret. Its one request, SupportWebhookVerify,
 * is what an endpoint's `webhook: { verify }` gate runs.
 */
import SupportWebhookVerify from "./SupportWebhookVerify.js";

export default {
  schema: {
    type: "object",
    properties: {
      secret: {
        type: ["string", "null"],
        description:
          "The webhook signing secret from the deployment's support app in Pelican (via _secret). Without one, every delivery fails verification.",
      },
    },
  },
  // "walled": it holds no database address and calls no outside service, only
  // checks a signature, so under a journey data set it runs unchanged. Declared
  // "external", every delivery would be sunk and fail verification.
  meta: { tenant: false, dataSet: "walled" },
  requests: {
    SupportWebhookVerify,
  },
};
