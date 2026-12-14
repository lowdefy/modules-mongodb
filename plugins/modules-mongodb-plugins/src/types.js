import { extractBlockTypes } from "@lowdefy/block-utils";
import * as actions from "./actions.js";
import * as connections from "./connections.js";
import * as metas from "./metas.js";
import connectionMetas from "./connectionMetas.js";

const blockTypes = extractBlockTypes(metas);
export default {
  ...blockTypes,
  actions: Object.keys(actions),
  operators: { client: ["_support_context"], server: ["_analytics"] },
  connections: Object.keys(connections),
  connectionMetas,
  requests: Object.keys(connections).flatMap((c) =>
    Object.keys(connections[c].requests),
  ),
};
