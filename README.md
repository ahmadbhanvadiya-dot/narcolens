<div align="center">

# NarcoLens

**Tamper-evident digital records for presumptive field drug testing**

Capture a colorimetric field test, measure it against a versioned test profile,<br>
and seal the result in a cryptographically signed record that can be verified later.

[![Status](https://img.shields.io/badge/status-prototype-8a5a06?style=flat-square)](#limitations-and-disclaimer)
[![Next.js](https://img.shields.io/badge/Next.js-16-101c30?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-2457d6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-1d6b45?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Storage-334259?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com)
[![Vercel](https://img.shields.io/badge/deployed%20on-Vercel-101c30?style=flat-square&logo=vercel&logoColor=white)](https://narcolens.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-66758a?style=flat-square)](LICENSE)

[Live application](https://narcolens.vercel.app) &nbsp;|&nbsp; [Analysis API health](https://narcolens-api.vercel.app/health) &nbsp;|&nbsp; [Local setup guide](SETUP.md)

</div>

---

> [!IMPORTANT]
> NarcoLens is a **research prototype**. Its colour classification is a demonstration, not a validated forensic method, and every result it produces is **presumptive**. Confirmatory laboratory analysis remains necessary. See [Limitations and disclaimer](#limitations-and-disclaimer).

## Contents

- [Overview](#overview)
- [Key features](#key-features)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Security and cryptographic integrity](#security-and-cryptographic-integrity)
- [Deployment](#deployment)
- [Limitations and disclaimer](#limitations-and-disclaimer)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

## Overview

### The problem

Presumptive colorimetric drug tests are used in the field because they are fast and inexpensive: a reagent is applied to a sample and the resulting colour change indicates whether further testing is warranted. Interpreting and documenting that colour is usually a manual step. Readings depend on the observer and the lighting, results are often written down by hand, and there is no built-in way to show later that a recorded result, photograph or location has not been changed.

### The approach

NarcoLens turns each field test into a structured digital record:

1. The operator selects the test method and enters a case reference.
2. The reaction is photographed next to a reference colour card, and the device location is attached.
3. An analysis service measures the colour of the test region relative to the reference card and returns a **presumptive** outcome with image-quality and colour metrics.
4. The image is hashed (SHA-256), uploaded, and the complete record payload is signed on the server with an **Ed25519** private key.
5. Anyone with the record number can later re-hash the stored image and verify the signature to confirm that neither has been altered.

The integrity checks establish that a record is **unaltered since it was created**. They do not establish that the presumptive result is chemically correct.

## Key features

| Area | What it does |
| --- | --- |
| **Guided test workflow** | Four steps: test details, capture, analysis and digital record, with a progress indicator and validation at each step. |
| **Test methods** | Four versioned reagent profiles: Marquis, Cobalt Thiocyanate (Scott), Duquenois-Levine and Ehrlich (all `v1.0`, prototype status). |
| **Evidence capture** | Rear-camera capture with alignment guides for the reference card and test result, or upload of a JPEG, PNG or WebP image. Device GPS coordinates are attached to the record. |
| **Colour analysis** | Median colour of fixed reference and test regions, reported in RGB, HSV and CIELAB, with CIE76 colour difference (ΔE), brightness, contrast, sharpness, an image-quality grade and a confidence score. |
| **Tamper-evident records** | SHA-256 hash of the evidence image and an Ed25519 signature over the canonical record payload, stored with the record in Supabase. |
| **Independent verification** | Recomputes the image hash from storage and checks the signature and payload hash through the API, presented as a verification report with verified, failed and not-found states. |
| **Test records register** | Search by record, case, method, profile or operator; filter by result, date range and integrity state; sort by date; paginate. |
| **Operations dashboard** | Live totals and outcome shares, 14-day trends, daily activity with a 7-day average, outcomes by test method, service and database status, and a day-grouped evidence log. All figures are computed from the stored records. |
| **Digital record document** | A printable, document-style record with case details, result, evidence image, location and cryptographic data. |

## Screenshots

Captured from the live deployment.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/dashboard.png" alt="Operations overview dashboard with records overview, operational status, activity chart and evidence log">
      <p align="center"><sub><b>Operations overview</b>: totals, trends, service status and evidence log</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/verify-report.png" alt="Integrity verification report showing three passed checks">
      <p align="center"><sub><b>Verify record</b>: integrity verification report</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/test-records.png" alt="Test records register with search, filters and result-coded rows">
      <p align="center"><sub><b>Test records</b>: evidence register, filtered to Positive</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/new-test.png" alt="New field test form with method selection and record preview">
      <p align="center"><sub><b>New field test</b>: step 1 of the guided workflow</sub></p>
    </td>
  </tr>
</table>

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript 5 |
| Styling | Tailwind CSS 4, Lucide icons, Public Sans and IBM Plex Mono |
| Data | Supabase Postgres (`test_records` table) and Supabase Storage (`test-images` bucket), accessed with `@supabase/supabase-js` |
| Analysis and signing API | Python, FastAPI, OpenCV (headless), NumPy |
| Cryptography | Web Crypto SHA-256 in the browser; Ed25519 and SHA-256 via the Python `cryptography` package on the server |
| Hosting | Vercel: one project for the web app, one for the API |

Charts are drawn with plain SVG and CSS; no charting library is used.

## System architecture

```mermaid
flowchart LR
    subgraph Device["Operator device (browser)"]
        UI["Next.js web app<br/>narcolens.vercel.app"]
        WC["Web Crypto<br/>SHA-256 of image"]
        CAM["Camera and GPS"]
    end

    subgraph API["Analysis API (FastAPI)<br/>narcolens-api.vercel.app"]
        AN["POST /analyze<br/>OpenCV colour analysis"]
        SG["POST /sign-record<br/>Ed25519 signing"]
        VS["POST /verify-signature<br/>Ed25519 verification"]
        KEY[("Signing key pair<br/>server environment")]
    end

    subgraph SB["Supabase"]
        DB[("Postgres<br/>test_records")]
        ST[("Storage<br/>test-images")]
    end

    CAM --> UI
    UI --> WC
    UI -- "image + profile" --> AN
    UI -- "record payload" --> SG
    UI -- "stored payload + signature" --> VS
    KEY -.-> SG
    KEY -.-> VS
    UI -- "upload / download image" --> ST
    UI -- "insert / select records" --> DB
```

The browser talks to Supabase directly for records and images, and to the FastAPI service for analysis, signing and verification. The private signing key exists only in the API's environment.

### Record lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Op as Operator
    participant App as Web app
    participant API as Analysis API
    participant ST as Supabase Storage
    participant DB as Supabase Postgres

    Op->>App: Select method, enter case reference
    Op->>App: Capture image, attach GPS
    App->>API: POST /analyze (image, profile)
    API-->>App: Presumptive result and colour metrics
    App->>App: SHA-256 of image bytes
    App->>ST: Upload image as {record_id}.jpg
    App->>API: POST /sign-record (record payload)
    API-->>App: Ed25519 signature and payload hash
    App->>DB: Insert record with payload, signature and hashes

    Note over App,DB: Later, during verification
    App->>DB: Select record by record_id
    App->>ST: Download stored image
    App->>App: Recompute SHA-256 and compare
    App->>API: POST /verify-signature (stored payload, signature)
    API-->>App: signature_valid and recalculated payload hash
```

## Repository structure

```
narcolens/
├── app/                        Next.js App Router
│   ├── layout.tsx              Root layout, fonts, application shell
│   ├── page.tsx                Operations dashboard
│   ├── test/                   New-test workflow
│   │   ├── page.tsx            1 · Test details
│   │   ├── capture/page.tsx    2 · Camera / upload and GPS
│   │   ├── analysis/page.tsx   3 · Colour analysis
│   │   └── record/page.tsx     4 · Hash, sign and store the record
│   ├── test-records/page.tsx   Records register
│   ├── verify/page.tsx         Integrity verification report
│   └── components/             Shell, UI primitives, badges, charts, workflow steps
├── lib/
│   ├── supabase.ts             Supabase client
│   ├── records.ts              Record type, query and formatting helpers
│   ├── service-status.ts       Shared API health polling
│   └── config.ts               API URL and operator constants
├── backend/
│   ├── main.py                 FastAPI app and endpoints
│   ├── requirements.txt
│   └── services/
│       ├── color_analysis.py   Image quality and colour measurement
│       ├── profiles.py         Versioned test-method profiles
│       └── signing.py          Canonical payloads, Ed25519 signing and verification
├── docs/screenshots/           README images
└── SETUP.md                    Detailed local setup guide
```

## Getting started

### Prerequisites

- Node.js 20 or later
- Python 3.11 or later
- A Supabase project with a `test_records` table and a `test-images` storage bucket (columns are listed in [SETUP.md](SETUP.md#database))

### Frontend

```bash
git clone https://github.com/ahmadbhanvadiya-dot/narcolens.git
cd narcolens
npm install
```

Create `.env.local` in the project root (see [Environment variables](#environment-variables)), then start the development server:

```bash
npm run dev
```

The app runs at [http://localhost:3000](http://localhost:3000).

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
```

Create `backend/.env` with an Ed25519 key pair. A one-line command that generates a correctly encoded key pair is in [SETUP.md](SETUP.md#2-backend). Then run the API:

```bash
uvicorn main:app --reload --port 8000
```

When the API is reachable, the top bar of the web app shows **Analysis service: Online**.

### Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Environment variables

Never commit real values. `.env` files are excluded by `.gitignore`, and `backend/.vercelignore` keeps them out of API deployments.

### Frontend (`.env.local`)

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anonymous (public) key |
| `NEXT_PUBLIC_API_URL` | No | Analysis API base URL. Defaults to `http://127.0.0.1:8000` |

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

`NEXT_PUBLIC_*` values are embedded in the browser bundle at build time. Redeploy the frontend after changing them.

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `NARCOLENS_PRIVATE_KEY` | Yes | Base64-encoded raw Ed25519 private key, used by `/sign-record` |
| `NARCOLENS_PUBLIC_KEY` | Yes | Base64-encoded raw Ed25519 public key, used by `/verify-signature` |
| `NARCOLENS_SIGNING_KEY_ID` | No | Identifier stored with each signature. Defaults to `narcolens-demo-key-01` |

```env
NARCOLENS_PRIVATE_KEY=<base64 private key>
NARCOLENS_PUBLIC_KEY=<base64 public key>
NARCOLENS_SIGNING_KEY_ID=narcolens-demo-key-01
```

Records can only be verified with the public key that matches the private key that signed them.

## API reference

Base URL in production: `https://narcolens-api.vercel.app`. CORS allows `https://narcolens.vercel.app`, `http://localhost:3000` and `http://127.0.0.1:3000`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/` | Service name, status and version |
| `GET` | `/health` | Health check |
| `POST` | `/analyze` | Colour analysis of a test image |
| `POST` | `/sign-record` | Sign a record payload with Ed25519 |
| `POST` | `/verify-signature` | Verify a payload against its signature |

<details>
<summary><b><code>GET /health</code></b></summary>

```json
{ "status": "healthy" }
```

</details>

<details>
<summary><b><code>POST /analyze</code></b>: multipart form</summary>

| Field | Type | Description |
| --- | --- | --- |
| `file` | file | Test image (decodable by OpenCV) |
| `profile_id` | string | `MARQUIS`, `SCOTT`, `DUQUENOIS_LEVINE` or `EHRLICH` |
| `profile_version` | string | `1.0` |
| `reagent` | string | Display name of the method |

Response (abridged):

```json
{
  "status": "success",
  "image": { "width": 1280, "height": 720 },
  "profile": { "id": "MARQUIS", "version": "1.0", "reagent": "Marquis Reagent" },
  "analysis": {
    "result": "Inconclusive",
    "confidence": 22.5,
    "quality": "Good",
    "brightness": 0, "contrast": 0, "sharpness": 0,
    "rgb": { "r": 0, "g": 0, "b": 0 },
    "hsv": { "h": 0, "s": 0, "v": 0 },
    "lab": { "l": 0, "a": 0, "b": 0 },
    "reference_lab": { "l": 0, "a": 0, "b": 0 },
    "delta_e": 0,
    "calibration": { "enabled": true, "reference_region": { }, "test_region": { } },
    "profile": { "id": "MARQUIS", "version": "1.0" },
    "prototype_notice": "Colour classification is a prototype demonstration ..."
  }
}
```

Values are illustrative. A missing form field returns HTTP `422`; a blank field, unknown profile, or empty or undecodable image returns `400`; an analysis failure returns `500`. Error responses include a `detail` message.

</details>

<details>
<summary><b><code>POST /sign-record</code></b>: JSON record payload</summary>

Request: the record object to sign (any non-empty JSON object). The web app sends `record_id`, `case_id`, `test_kit`, `reagent`, `profile_id`, `profile_version`, `result`, `confidence`, `operator_id`, `latitude`, `longitude`, `tested_at`, `image_hash` and `image_path`.

```json
{
  "status": "success",
  "signature": "<base64 Ed25519 signature>",
  "signature_algorithm": "Ed25519",
  "signing_key_id": "narcolens-demo-key-01",
  "record_payload_hash": "<sha-256 hex of the canonical payload>"
}
```

</details>

<details>
<summary><b><code>POST /verify-signature</code></b>: JSON</summary>

```json
{ "payload": { }, "signature": "<base64 Ed25519 signature>" }
```

```json
{
  "status": "success",
  "signature_valid": true,
  "record_payload_hash": "<sha-256 hex of the canonical payload>",
  "signature_algorithm": "Ed25519"
}
```

</details>

## Security and cryptographic integrity

| Mechanism | Where | What it protects |
| --- | --- | --- |
| SHA-256 image hash | Computed in the browser before upload, stored as `image_hash` | Detects any change to the stored evidence image |
| Canonical payload | Server serialises the record as JSON with sorted keys and compact separators | Ensures the same record always produces the same bytes to sign and hash |
| Ed25519 signature | Server signs the canonical payload with the private key | Proves the payload was signed by the NarcoLens API and has not been modified |
| Payload hash | SHA-256 of the canonical payload, stored as `record_payload_hash` | Allows an independent comparison of the stored and recalculated payload |
| Stored signed payload | The exact signed object is stored as `record_payload` | Verification uses the original payload, avoiding serialisation drift |

**Verification** passes only when all three checks succeed: the recalculated image hash matches `image_hash`, the signature is valid for `record_payload`, and the recalculated payload hash matches `record_payload_hash`. Records created before signed payloads were stored are reported as unsigned and cannot be fully verified.

**Key handling.** The private key is read from the API's environment and is never sent to the browser. In production it is stored as a sensitive environment variable on the API's Vercel project.

**What integrity checks do not cover.** They show that a record is unchanged since signing. They do not prove the identity of the person who performed the test, the accuracy of the colour classification, or that the photograph shows the sample it is claimed to show.

## Deployment

| Component | Platform | Notes |
| --- | --- | --- |
| Web app | Vercel project `narcolens` | Deploys automatically on push to `main`. Requires the three frontend variables. |
| Analysis API | Vercel project `narcolens-api` (root `backend/`) | Uses Vercel's FastAPI support with `main.py` as the entry point and `opencv-python-headless`. Deploy from `backend/` with `vercel deploy --prod`. Requires the backend variables. |
| Data | Supabase | `test_records` table and `test-images` bucket |

The frontend origin must be listed in `allow_origins` in [`backend/main.py`](backend/main.py) for browser requests to the API to succeed. The API runs as a serverless function, so the first request after a period of inactivity can take several seconds.

## Limitations and disclaimer

NarcoLens is a prototype built to demonstrate digital documentation and record integrity for field testing. It is **not** a validated forensic instrument.

- **Prototype classification.** Outcomes come from generic thresholds on the colour difference between the reference card and the test region: ΔE ≤ 8 is *Negative*, ΔE ≥ 25 is *Positive*, anything between is *Inconclusive*. Poor image quality or a confidence below 55 also returns *Inconclusive*. These thresholds are not drug-identification thresholds.
- **Profiles are not yet method-specific.** The selected reagent profile is validated and recorded with each result, but it does not currently change the analysis thresholds. Validated reference data from manufacturers or laboratories would be required.
- **Fixed regions.** The reference card and test result are read from fixed regions of the image, so framing matters. The capture screen shows guides for both.
- **No authentication.** There is no sign-in. The operator identity is fixed (`OP-1042`, Hyderabad Unit) in [`lib/config.ts`](lib/config.ts).
- **Client-side data access.** The browser reads and writes records with the Supabase anonymous key. Access control depends on the Supabase table and storage policies configured for the project.
- **Single signing key.** One key pair signs all records. There is no key rotation or hardware-backed key storage.
- **Stored status.** Running a verification does not update a record's stored `verification_status`.
- **Demonstration data.** The live deployment contains demonstration records whose case references begin with `DEMO-`.
- **Device requirements.** Camera capture needs a secure context (HTTPS or localhost) and camera permission. GPS needs location permission.

All results are presumptive. Confirmatory laboratory analysis is required wherever a result is relied on.

## Roadmap

Planned or proposed work. None of these items are implemented yet.

- [ ] Operator authentication and per-operator identity in signed records
- [ ] Method-specific, validated colour profiles sourced from laboratory reference data
- [ ] Stricter Supabase row-level security and storage policies
- [ ] Signing key rotation and managed key storage
- [ ] Persisting verification outcomes and an audit trail of verification events
- [ ] Automatic detection of the reference card instead of fixed regions
- [ ] Export of the digital record as a signed PDF
- [ ] Offline capture with deferred upload for low-connectivity locations

## Contributing

Issues and pull requests are welcome. Before opening a pull request:

1. Keep analysis, hashing and signing behaviour unchanged unless the change is the purpose of the pull request.
2. Run `npm run build` and confirm it succeeds.
3. Never commit `.env` files, keys or credentials.

## License

Released under the [MIT License](LICENSE).

The license covers the software only. It does not make NarcoLens a validated forensic method; see [Limitations and disclaimer](#limitations-and-disclaimer).
