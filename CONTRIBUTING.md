# Developing Swarm

Use Node.js 22.14 or newer and npm. After cloning, run `npm ci` and `npm run dev`. Stop any production instance using the same port or data directory first. Use the demo city for interaction changes so tests and screenshots stay independent of personal projects.

## Check a change

```sh
npm run check
```

This checks formatting, builds the production app and runs Node tests. The browser test uses Chromium via Playwright Core. It skips if the configured executable is absent. Set `CHROMIUM` to an absolute executable path if it isn't installed at `/usr/bin/chromium`. The export test needs a browser with H.264 WebCodecs support.

```sh
CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run check
```

The tests use temporary directories, ephemeral loopback ports and fake provider commands. Add coverage for stale assignments, detached workers and project boundaries when changing message delivery. For UI changes, check mobile and desktop widths and reduced motion.

Run `npm run screenshots` to regenerate the README images in `docs/images`. The script starts an isolated app with empty provider directories and captures the demo city. Review the images before committing.

## Source map

| Area | Start here |
| --- | --- |
| HTTP server, state and messages | [server/index.js](server/index.js), [server/store.js](server/store.js) |
| T3 and local provider adapters | [server/t3.js](server/t3.js), [server/providers.js](server/providers.js) |
| Reporting chains and desk continuity | [server/organization.js](server/organization.js) |
| Handbook and review records | [server/knowledge.js](server/knowledge.js) |
| Project tools and embedded UI | [server/agent-tools.js](server/agent-tools.js), [server/widget.html](server/widget.html) |
| City, offices and worker routines | [src/World.jsx](src/World.jsx), [src/art](src/art), [src/DeskLife.jsx](src/DeskLife.jsx) |
| Agent conversations and decisions | [src/Profile.jsx](src/Profile.jsx), [src/Reports.jsx](src/Reports.jsx) |

## Before a release

- Run `npm ci` and `npm run check` in a clean checkout with Chromium available. Check for skipped tests.
- Run `npm audit --omit=dev` and review production advisories.
- Verify that the README images reflect the current UI and contain only demo data.
- Follow the [packaging guide](INSTALL.md#mac-archive) for desktop builds. Keep generated archives, personal tool configuration, transcripts and local databases out of Git.
- Before making the repository public, confirm the license and third-party notices for the source and any distributed packages.
