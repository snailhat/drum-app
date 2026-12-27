# Drum Practice App

A drum-practice app that generates random rhythm patterns as ABC music notation, rendered as sheet music (abcjs) or as flashcards (one random group at a time).

Patterns are selected from five 4-semiquaver groups (`xxxx`, `zxxx`, `xzxx`, `xxzx`, `xxxz`) where `x` = note and `z` = rest (ABC notation). Each note is randomised across the user-selected drum kits (Kick, Snare, High Tom, Mid Tom, Floor Tom).

View it live at https://drums.snailhat.com.

## Badges

![License](https://img.shields.io/badge/license-GPL-3.0-blue.svg)
![CI](https://img.shields.io/github/actions/workflow/status/snailhat/drum-app/ci.yml?logo=github)
![Release Please](https://img.shields.io/badge/release-please-2C0334?logo=github&color=5860e9)
![GitHub](https://img.shields.io/badge/github-%23181717.svg?logo=github&logoColor=white)

## Stack

- **React** (Vite) + **TypeScript**
- **MUI** (Material UI) — `sx` prop + `ThemeProvider` tokens
- **abcjs** — sheet-music rendering
- **vite-plugin-pwa** — PWA shell + offline caching
- **bun** — package manager

## Commands

```bash
bun install        # install deps (bun.lockb committed)
bun run dev        # dev server at http://localhost:3000
bun run build      # production build -> dist/
bun run preview    # preview production build
bun run test       # vitest suite
bun run lint       # biome check
bun run typecheck  # tsc --noEmit
bun run format     # biome check --write
```

See `Makefile` for the full target list.

## Architecture

- `src/App.tsx` — root shell: `ThemeProvider`, `CssBaseline`, `Toolbar`, and route-ish conditional render of `SheetMusic` vs `Flashcard`
- `src/components/Toolbar.tsx` — play/pause toggle, reload button, settings popover
- `src/components/Settings.tsx` — Sheet-music mode: BPM + bars; flashcard mode: seconds per card; drum-kit toggle buttons; sticking switch
- `src/components/SheetMusic.tsx` — renders ABC into the `#output` div via abcjs whenever settings change (deep watch via `useEffect`)
- `src/components/Flashcard.tsx` — one random 4-semiquaver group at a time; "Next" draws a fresh random group
- `src/composables/drums.ts` — drum definitions + default settings
- `src/composables/generateMusic.ts` — `generateMusic(settings)` returns a complete ABC string; `bars` complete 4/4 bars (four 4-semiquaver groups per bar)
- `src/composables/drawMusic.ts` — `drawMusic(el, abc)` accepts an `HTMLElement` or selector and renders ABC into it

## PWA

The app is a PWA: `manifest.json` (name, short_name, start_url, display: standalone, theme_color, 192px & 512px icons), service worker via vite-plugin-pwa caches the shell and assets for offline use, plus `apple-mobile-web-app-*` meta tags.

## CI / Release

- GitHub Actions runs lint, tests and `bun audit` in parallel on every PR (via the reusable [bun-pr-checks](https://github.com/treilly94/gh-actions) workflow, which also includes typecheck). CI runs on pull requests only; release/deploy is triggered by the separate `release` workflow on push to `main`.
- `release-please` handles versioning/changelog/releases on push to `main` (via the reusable [release-gh-pages](https://github.com/treilly94/gh-actions) workflow); publishing a release triggers deployment to GitHub Pages (`bun run build` → `dist`).

## Deployment

GitHub Pages: deploys via the `Publish` workflow on release using `peaceiris/actions-gh-pages@v3`, publishing `dist/` to the `gh-pages` branch. The app is served at the custom domain [https://drums.snailhat.com](https://drums.snailhat.com) (add a `CNAME` file containing the domain to serve it from a subdomain).

## Related links

- **Repository**: https://github.com/snailhat/drum-app
- **Live deployment**: https://drums.snailhat.com
- **Issue tracker**: https://github.com/snailhat/drum-app/issues
- **Reference docs**: `reference/cicd.md`, `reference/hosting.md`, `reference/web-ui.md`

## Standards

Conforms to the workspace web UI guidelines (`reference/web-ui.md`): React + Vite + MUI + TypeScript, mobile-first responsive layouts, PWA, TypeScript throughout, lint/test/typecheck in CI, GPL-3.0 licence, `Makefile` build file, Dependabot, and release-please releases. PRs for web UI changes should include desktop and mobile screenshots.

## Licence

GPL-3.0. See the `LICENSE` file for the full text.

## Git workflow

- Work on a descriptive branch off `main` (`feat/<name>`, `fix/<name>`, `chore/<name>`), then push the branch and open a PR targeting `main`. GitHub Actions runs the checks (lint, tests, `bun audit`, typecheck) on the branch.
- Once checks pass and the PR is approved, merge to `main` to trigger the release-please and GitHub Pages deploy pipeline.
- Commit messages end with `Co-Authored-By: Claude Code <noreply@anthropic.com>`
- Pull request descriptions end with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`
