# NarcoLens

**Digital companion for presumptive field drug testing.**

NarcoLens turns a colorimetric field test into a tamper-evident digital record. An operator selects the reagent, photographs the reaction next to a reference colour card, has the image analysed against a versioned test profile, and stores the result together with GPS location, a SHA-256 image hash and an Ed25519 digital signature. Any stored record can later be re-verified.

**Live:** [narcolens.vercel.app](https://narcolens.vercel.app)

> **Presumptive results only.** NarcoLens supports field documentation and prototype interpretation. Integrity checks confirm that a record has not been altered — they do not certify the scientific accuracy of the underlying result. Confirmatory laboratory testing remains necessary. The bundled test profiles are prototypes and do not contain validated forensic colour thresholds.

---

## Features

- **Dashboard** — live statistics by outcome, test activity chart (7 / 14 / 30 / 90 days), outcome distribution, recent records, activity timeline and a record-integrity overview.
- **Guided test workflow** — four steps: test details → capture → analysis → signed record.
  - Reagent profiles: Marquis, Cobalt Thiocyanate (Scott), Duquenois-Levine, Ehrlich.
  - Camera capture with alignment guides, or image upload (JPEG / PNG / WebP).
  - Device GPS attached to every record.
  - Colour analysis returns RGB, HSV, CIELAB, ΔE (CIE76), image-quality metrics, calibration state and a confidence score.
- **Test Records** — search, filter by result, date range and integrity state, sort by date, paginate; card layout on mobile.
- **Record verification** — re-downloads the evidence image and recomputes its SHA-256, verifies the Ed25519 signature over the exact stored payload, and compares payload hashes. Results are shown as *verified*, *failed* or *invalid*.
- **Responsive app shell** — collapsible sidebar, mobile navigation drawer, analysis-service status and a "resume test" shortcut for an in-progress test.

## How record integrity works

```
capture image ──► upload to Supabase Storage (test-images)
       │
       ├─► SHA-256 of image bytes ─────────────┐
       │                                        ▼
       └─► record payload (case, reagent, profile, result,
           confidence, operator, GPS, time, image hash)
                    │
                    ▼
          FastAPI /sign-record  ── Ed25519 private key (server only)
                    │
                    ▼
     test_records row: payload + signature + payload hash
```

Verification reverses this: the stored image is hashed again and compared with `image_hash`, and the backend's `/verify-signature` checks the signature against the stored `record_payload` with the public key. The private key never reaches the browser.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Lucide icons, IBM Plex Sans / Mono |
| Data | Supabase (Postgres table `test_records`, Storage bucket `test-images`) |
| Analysis & signing API | Python, FastAPI, OpenCV, NumPy, `cryptography` (Ed25519) |
| Hosting | Vercel (frontend) |

## Project structure

```
app/
  layout.tsx              Root layout, fonts, app shell
  page.tsx                Dashboard
  test/                   New-test workflow
    page.tsx              1 · Test details (reagent, case ID)
    capture/page.tsx      2 · Camera / upload + GPS
    analysis/page.tsx     3 · Colour analysis
    record/page.tsx       4 · Hash, sign and store record
  test-records/page.tsx   Record list, search and filters
  verify/page.tsx         Integrity verification
  components/
    AppShell.tsx          Sidebar, mobile drawer, top bar
    ui.tsx                Buttons, panels, alerts, skeletons, hash blocks
    badges.tsx            Result and integrity badges
    charts.tsx            Activity chart and outcome donut
    WorkflowSteps.tsx     Test workflow progress indicator
lib/
  supabase.ts             Supabase client
  records.ts              TestRecord type, query and formatting helpers
  config.ts               API URL and operator constants
backend/
  main.py                 FastAPI app: /health, /analyze, /sign-record, /verify-signature
  services/
    color_analysis.py     Image quality and colour-space analysis
    profiles.py           Versioned test-method profiles
    signing.py            Ed25519 signing, verification and payload hashing
```

## Running locally

See [SETUP.md](SETUP.md) for installing dependencies, environment variables, signing keys and the database columns the app expects.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health check |
| `POST` | `/analyze` | Multipart: `file`, `profile_id`, `profile_version`, `reagent` → colour analysis |
| `POST` | `/sign-record` | JSON record payload → signature, key ID and payload hash |
| `POST` | `/verify-signature` | `{ payload, signature }` → `signature_valid` and recalculated payload hash |

## Deployment

- **Frontend:** pushes to `main` deploy to Vercel. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_API_URL` in the Vercel project settings. `NEXT_PUBLIC_*` values are embedded at build time, so redeploy after changing them.
- **Backend:** deployed as a separate Vercel project (`narcolens-api`, root directory `backend/`) at `https://narcolens-api.vercel.app`, using Vercel's FastAPI support with `main.py` as the entry point. It uses `opencv-python-headless`, and `.vercelignore` keeps `.env` out of uploads. Set `NARCOLENS_PRIVATE_KEY`, `NARCOLENS_PUBLIC_KEY` and `NARCOLENS_SIGNING_KEY_ID` as production environment variables on that project, then deploy from `backend/` with `vercel deploy --prod`. The frontend origin must be listed in `allow_origins` in `backend/main.py`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
