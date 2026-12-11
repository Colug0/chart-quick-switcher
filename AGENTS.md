# chart-quick-switcher

A Signal K server plugin that adds a Plotter Extensions widget to Freeboard-SK: a 1x1 tile with 1, 2 or 4 areas, each switching one chart with a tap.

## Layout

| Path | Content |
|---|---|
| `src/manifest.ts` | the `plotterExtensions` manifest: one widget, one configuration panel |
| `src/index.ts` | plugin entry: registers the manifest as a read-only resource, mounts `public/` |
| `src/assets.ts` | serves the files of `public/` under `/plotterext/chart-quick-switcher/` |
| `public/logic.js` | the switching rules, pure (no DOM, no bus); tested in `test/logic.test.ts` |
| `public/symbols.js` | the symbols an area can show, as inline SVG |
| `public/bus.js` | minimal client for the Plotter Extensions message bus |
| `public/widget.*` | the widget page |
| `public/config.*` | the configuration panel |
| `test/` | vitest tests |

The browser code is plain JavaScript modules without a bundler. The API contract is Freeboard-SK's `docs/api/plotter-extensions-api.md` (sections *Widgets*, *State storage*, *Chart layers*).

## Build and test

```bash
npm ci && npm run typecheck && npm run build && npm test
```

All checks must pass before a pull request.

## Invariants

- The instance state keys `areas`, `mode`, `select`, `tiles[].chartId|letter|icon|color` and `restore` are stored by users; renaming or reshaping them needs a migration in `normalizeConfig`. `letter` holds the label (up to 4 characters) under its first name.
- Symbols are neutral outline SVGs drawn in `public/symbols.js`, in the area's colour. No brand logos.
- Areas show the real state of their chart (from `chart.list` and `chart.**` events), never a state of their own.
- `mode: 'exclusive'` turns off every chart except those of the active areas. `restore` holds the charts that were on before the first area turned on and is put back when the last active area is tapped off.
- Show before hide when switching, so the chart never goes blank in between.
- Assets are served outside `/plugins` (admin only there) and only by plain file name from `public/`.
- `chart.*` acts on Freeboard's main chart only; the split view's second chart with its own charts is out of reach of the host API.

## Never commit

- Host names, IP addresses, tokens, keys, Wi-Fi credentials or any boat configuration.
- Build output, `node_modules/`, `*.tgz`, `.claude/`.

## Commits and pull requests

- Conventional Commits, `<type>(<scope>): <subject>`, imperative, lower case, no period, subject at most 50 characters.
- Types: `feat`, `fix`, `perf`, `refactor`, `revert`, `docs`, `test`, `build`, `ci`, `chore`.
- One logical change per pull request, squash merge. Versions and the changelog come from release-please; never bump them by hand.
- Comments explain why, not the history of the change.
