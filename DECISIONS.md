# DECISIONS

One line per decision, newest at the bottom. Don't delete a changed decision; add a new line that says what it replaces.
The first entries were copied from repo docs and commits on 2026-12-20.

- 2026-11-25: Code is MIT; guide and explainer text is CC BY-NC 4.0; the Ryutility name, domain and look are covered by TRADEMARKS.md.
- 2026-11-25: All calculator math lives in `assets/js/calc.js`, shared by the pages and the Node tests (see CLAUDE.md).
- 2026-12-19: Deploy Pages with GitHub Actions instead of the branch build; the Jekyll build is unchanged (PR #17).
- 2026-12-24: UI style is rounded bordered cards in plain CSS (no React/Tailwind), large type, Barlow with Pretendard for Korean, Barlow Condensed only for numbers and calculator titles, fonts self-hosted in `assets/fonts/`.
- 2026-12-28: Maintain full EN/KO content parity (tools, shared `guide` layout, and native legal/trust pages) and guard ad scripts off `404.html` and `no_ads` pages.
- 2026-12-28: Keep internal operational notes, monetization/ad-review strategy, and analytics figures out of this public repo; keep repo docs, tests, commits, and PRs strictly technical and content-focused.
