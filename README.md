# Galaxy Generator v2

**Galaxy Studio** — a client-only procedural galaxy playground built with **TypeScript**, **Vite**, and **Three.js**. No backend, no API keys.

Morph across **elliptical**, **spiral**, **barred spiral**, and **irregular** classes. Selecting a type loads its default shape and shows that type’s presets (3 each, 1 for irregular). Layer a central bulge, dust lanes, and star clusters. Every look is driven by a **seed** and can be shared via URL.

## Scripts

```bash
npm install
npm run dev        # local server (base path "/")
npm run build      # typecheck + production build
npm run preview    # preview production build
npm run typecheck  # TypeScript only
```

## Studio controls

- **Seed** — deterministic generation; **Randomize** / **Copy link**
- **Galaxy type** — Elliptical, Spiral, Barred Spiral, Irregular (loads that type’s default shape)
- **Presets** — 3 per type (1 for Irregular); first is auto-selected as Default (Spiral default: **Sa**)
- **Shape** — star count, radius, branches, spin/wind, eccentricity, randomness, size
- **Structure** — bulge, dust lanes, star clusters
- **Atmosphere** — bloom + procedural nebula (seeded, type-aware gas/dust wisps)

Particle count defaults from a simple device tier (≈50k / 120k / 200k). You can raise it in the panel.

## GitHub Pages

This project is set up for a repo named **`Galaxy-Generator-v2`**.

1. Push to `main` (workflow: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))
2. Repo **Settings → Pages → Source: GitHub Actions**
3. Site URL: `https://<user>.github.io/Galaxy-Generator-v2/`

If the repo name differs, set `VITE_BASE_PATH` in the workflow (and locally when previewing) to match, e.g. `/My-Repo-Name/`.

Local override (see [`.env.example`](.env.example)):

```bash
VITE_BASE_PATH=/
```

## Moving to a fresh repo

When you create **Galaxy-Generator-v2**:

1. Copy the working tree (source + configs), not necessarily this git history
2. Confirm no `.env` or credential files are included
3. `npm install && npm run build`
4. Push and enable Pages as above

## Secrets hygiene

This app needs **no secrets**. Still:

- Never commit `.env`, keys, PEM files, or `*credentials*.json`
- `.gitignore` already excludes common secret patterns
- Only public Vite vars belong in `.env.example` (e.g. `VITE_BASE_PATH`)
- Before any first push to a new remote, search the tree for tokens/keys

## Stack

- Vite 7 + TypeScript
- Three.js (WebGL points + custom GLSL)
- EffectComposer / UnrealBloomPass
- Custom Studio UI (no debug GUI library)
