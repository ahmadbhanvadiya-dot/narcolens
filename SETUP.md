# Running NarcoLens locally

How to run the NarcoLens frontend and analysis API on your own machine. The deployed app at [narcolens.vercel.app](https://narcolens.vercel.app) does not need any of this.

## Prerequisites

- Node.js 20+
- Python 3.11+
- A Supabase project with a `test_records` table and a `test-images` storage bucket

## 1. Frontend

```bash
npm install
```

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
# Optional; defaults to http://127.0.0.1:8000
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 2. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
```

Generate an Ed25519 key pair (base64-encoded raw keys):

```bash
python -c "import base64; from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey as K; from cryptography.hazmat.primitives import serialization as s; k=K.generate(); print('NARCOLENS_PRIVATE_KEY='+base64.b64encode(k.private_bytes(s.Encoding.Raw,s.PrivateFormat.Raw,s.NoEncryption())).decode()); print('NARCOLENS_PUBLIC_KEY='+base64.b64encode(k.public_key().public_bytes(s.Encoding.Raw,s.PublicFormat.Raw)).decode())"
```

Put them in `backend/.env`:

```env
NARCOLENS_PRIVATE_KEY=<base64 private key>
NARCOLENS_PUBLIC_KEY=<base64 public key>
NARCOLENS_SIGNING_KEY_ID=narcolens-demo-key-01
```

Run the API:

```bash
uvicorn main:app --reload --port 8000
```

The frontend's top bar shows **Service online** once it can reach `/health`.

> Keep `.env` files out of version control. Records signed with one key pair can only be verified with the matching public key.

## Database

`test_records` columns used by the app:

| Column | Description |
| --- | --- |
| `id` | Primary key |
| `record_id` | Public record identifier, e.g. `NLC-1764421873000` |
| `case_id`, `test_kit`, `reagent`, `profile_id`, `profile_version` | Test metadata |
| `result`, `confidence` | `Negative` / `Positive` / `Inconclusive` and score (0–100) |
| `operator_id`, `latitude`, `longitude`, `tested_at` | Operator, GPS and time of test |
| `image_hash`, `image_path` | SHA-256 of the evidence image and its path in `test-images` |
| `record_payload` | Exact JSON payload that was signed |
| `signature`, `signature_algorithm`, `signing_key_id`, `record_payload_hash` | Ed25519 signature data |
| `verification_status` | Stored status (`Created`, `Verified`) |
| `created_at` | Insert timestamp |

The anon key must be allowed to select and insert rows in `test_records`, and to upload and download objects in `test-images`.
