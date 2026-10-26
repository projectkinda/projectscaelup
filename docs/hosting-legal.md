# Hosting the legal pages (store forms only)

The legal text lives in `docs/legal/` (`terms.md`, `privacy.md`, `support.md`). `npm run build:legal` generates the hosted pages in `docs/store/site/` (`index.html`, `terms.html`, `privacy.html`, `support.html`) and the in-app content (`src/config/legalContent.generated.ts`) from them. Edit the markdown, never the generated files. Plain HTML, relative links, no external assets, scripts or trackers.

**The app does not need these pages.** It shows the Terms, Privacy Policy and Support text itself, offline, and asks every user to agree before using it. Hosting is needed only so the Play Console and App Store Connect have a privacy-policy URL (and a Terms/EULA link for Apple). Nothing here is published until you do these steps.

## Before publishing

1. Fill every `[PLACEHOLDER]` (entity, support email, effective date, governing law, liability cap) in `docs/legal/*.md`, then run `npm run build:legal`. `RELEASE=1 npx tsx scripts/legal-check.ts` fails while any remain or while the generated files are stale.
2. Have a lawyer review `terms.md` and `privacy.md`.
3. Decide the host. GitHub Pages on a **public** repo is free; a private repo needs a paid plan.

## Publish

GitHub Pages can serve only the repo root or `/docs`, not `/docs/store/site`. Pick one:

**A. Separate repo (recommended, keeps the app repo private):**

1. Create a new public repo, e.g. `scaleup-legal`.
2. Copy the four files from `docs/store/site/` to its root (include an empty `.nojekyll`).
3. Repo > Settings > Pages > Source: *Deploy from a branch* > `main` / `/ (root)` > Save.

**B. Same repo:** copy the four files into `docs/` (they would sit beside the other docs) and set Pages to `main` / `/docs`.

Or use a GitHub Actions Pages workflow that uploads `docs/store/site` as the artifact (Settings > Pages > Source: GitHub Actions).

## URLs

`https://<user-or-org>.github.io/<repo>/` (index), then `terms.html`, `privacy.html`, `support.html`. For a user site repo named `<user>.github.io` the base is `https://<user>.github.io/`. A custom domain works through Pages settings plus a `CNAME`.

## After it is live

1. Enter the privacy policy URL in Play Console and App Store Connect, and the Terms/EULA link for Apple (see `store/submission-checklist.md`). Keep the policy URL stable.
2. Optional: put the URLs into `LEGAL_PAGES` in `src/config/legal.ts`. Each document in the app then gets a "View online" link at the bottom; with null urls the link is hidden.
