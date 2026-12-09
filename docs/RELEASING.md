# Releasing

One deploy folder, `dist/`, holds both versions:

| Version | URL path | Source |
|---|---|---|
| V3 (current) | `/` | master, built by `npm run build` |
| v2 (frozen) | `/v2/` | git tag `v2-final`, built by `npm run build:v2` |

## Build everything

```bash
npm run build:all
```

This runs the normal build (typecheck + Vite, into `dist/`), then `scripts/build-v2.mjs`. The script checks out `v2-final` in a temporary worktree in the OS temp folder, runs `npm ci` and `vite build --base /v2/` there, copies the result to `dist/v2/` and removes the worktree. It needs a network for `npm ci` and takes about a minute. Run `build:all`, not `build:v2` alone, when you want a full folder: the normal build empties `dist/` first.

## Preview

```bash
npx vite preview
```

Open `/` for V3 and `/v2/` for v2. Deploy the whole `dist/` folder to the host root.

## Service workers

Each version registers its own: V3 at scope `/`, v2 at scope `/v2/` (its manifest `scope` and `start_url` are `/v2/`). Workbox names its caches from the scope, so the caches do not clash. The V3 worker does not answer `/v2/` pages with its own `index.html` (`navigateFallbackDenylist` in `vite.config.ts`).

## Notes

- To build another tag as the old version, set `V2_TAG=<tag>`.
- Not covered by tests: install and offline use of both versions on a real device.
