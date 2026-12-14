---
"@lowdefy/modules-mongodb-plugins": major
---

**The plugin's peer dependencies match Lowdefy 8.**

- `mongodb` peers on `^7`, the driver Lowdefy 8 runs. It was `^6`, and no 6.x release fixes the driver's SRV and OIDC advisories.
- `react` and `react-dom` peer on `^19`, which Lowdefy 8's blocks already require.
- `@lowdefy/community-plugin-mongodb` is no longer a peer. The plugin stopped using it when the workflow engine moved to its own pooled client. Apps that installed it only for this plugin can remove it. That also removes the mongodb 6.3.0, next-auth 4 and uuid 9 it brought in.
- The AI connections run on AI SDK 7 (`ai` ^7.1.1, `@ai-sdk/gateway` ^4.0.163), the version Lowdefy 8.1.1 ships. The reporting catalog CLI uses js-yaml 5.
