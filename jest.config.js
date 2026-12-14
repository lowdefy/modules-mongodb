/** @type {import('jest').Config} */
const config = {
  testEnvironment: "node",
  testMatch: ["**/*.test.js"],
  transform: {
    // Match `.js` and `.mjs` — the repo ships `.mjs` sources (bin scripts) that
    // export testable helpers, and they need the same swc transform as `.js`.
    "^.+\\.m?js$": [
      "@swc/jest",
      {
        swcrc: false,
        jsc: { parser: { syntax: "ecmascript" }, target: "es2022" },
        module: { type: "es6" },
      },
    ],
  },
  testPathIgnorePatterns: [
    "/node_modules/",
    "/dist/",
    // Git worktrees live under .worktrees/, so every suite in the main tree has
    // a copy there for each checked-out branch. Without this, `pnpm test` runs
    // the same suites once per worktree against that branch's sources.
    "/\\.worktrees/",
    "/apps/[^/]+/\\.lowdefy/",
    "/apps/[^/]+/e2e/",
  ],
  // Transform ESM deps under node_modules that ship raw `export` syntax
  // (the @lowdefy/* packages are ESM, and @lowdefy/helpers depends on ESM-only
  // change-case; @swc/jest re-compiles them to CJS for the test runtime). pnpm
  // encodes the org prefix as `+` in the realpath (e.g. `@lowdefy+helpers@8.1.1`),
  // so we match by package name anywhere on the path. The AI SDK (`ai`,
  // `@ai-sdk/*` and its `@workflow/*` deps) is ESM-only and imports zod's
  // ESM-only locale files; those short names are matched only as a whole
  // package directory right after a `node_modules/`.
  transformIgnorePatterns: [
    "/node_modules/(?!(.*/node_modules/)?(ai|zod|@ai-sdk/[^/]+|@workflow/[^/]+)/|.*(@lowdefy|@swc/helpers|@formatjs|intl-messageformat|change-case)).+\\.m?js$",
  ],
  testTimeout: 60000,
};

export default config;
