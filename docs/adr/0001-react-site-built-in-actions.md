# 1. Build the site with Vite and React in GitHub Actions

Status: accepted

Date: 2026-12-12

## Context

The site was Jekyll on GitHub Pages: markdown result pages and one hand-written home page. Two things pushed against it.
The home and result pages needed real charts with a task switcher, and the design wanted the liquid-glass controls
(bilalgursen/liquid-glass), which are React 19 and Tailwind CSS 4 components drawn in WebGL2. Options considered: keep
Jekyll and imitate the look with CSS only; a React bundle for the home page only, inside the Jekyll layout; a full move
to Vite and React.

## Decision

`site/` is a Vite + React 19 + Tailwind 4 app. The result pages stay markdown in `bench-results/`, written by
`agent-bench/tools/suite-report.py` and `radius-report.py`, and the app renders them as they are. The same scripts write
`site/src/data/*.json` (`--json`), which the charts read. GitHub Actions builds the site and deploys it to Pages
(`.github/workflows/pages.yml`), so the Pages source is "GitHub Actions". After the Vite build,
`site/scripts/prerender-routes.mjs` writes a copy of the app shell to every result route so each URL answers with a 200,
and copies the images, screenshots and playable demos.

## Consequences

Easier: charts and controls share one codebase with the data, the old URLs keep working, and the markdown pages remain
the record of every number.
Harder: the site needs Node to build, the glass components bring the `@ui-sdk/core` and `@ui-sdk/react` beta packages
(pinned by the lockfile), and result pages render in the browser, so their text is not in the served HTML.
Later work must keep `site/src/lib/data.ts` and the JSON in step with the reports after each run, and must not edit
the files in `site/src/components/liquid-glass/`.
