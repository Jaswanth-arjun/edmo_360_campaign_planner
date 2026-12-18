# EDMO 360 — Campaign Planner

A full-stack admissions-marketing workspace for **Connected University** (a fictional institution). Marketing teams turn an event brief into a contextual, budgeted campaign plan, generate channel creative, review it against hard validation rules, and run a fully audited **simulated** launch. Admissions Advisors get a read-only overview with server-enforced boundaries.

> Everything about advertising performance in this app is an illustrative planning assumption. No advertising platform, CRM or email provider is ever contacted.

---

## Product overview

EDMO 360 follows one linear, gated workflow:

1. **Brief** — event type, program, title, date, time, audience, registration goal and paid budget.
2. **Recommendations** — 4–6 contextual campaigns (channel, audience, rationale, allocation, cost-per-registration assumption, estimated registrations) generated from the brief, always inside the paid budget.
3. **Plan approval** — select/deselect campaigns and rebalance allocations; approval locks the plan.
4. **Creative** — ad copy per selected channel plus one landing page and one registration form, each editable, versioned, validated and approved.
5. **Launch (simulated)** — gated on the approved plan, approved assets and passing validation, confirmed through an explicit acknowledgment dialog.
6. **Audit** — every step is appended to a read-only activity log.

### Feature highlights

| Area | What it does |
| --- | --- |
| Overview | Live counts from the database (campaigns, drafts, awaiting launch, launches), pipeline breakdown, recent campaigns and recent activity. Empty workspace shows an onboarding state. |
| Campaign Planner | Validated brief form; creates the draft and immediately generates recommendations. |
| Plan & budget | Toggle campaigns, edit allocations in dollars/cents, live totals, remaining budget, projected registrations and goal progress. Over-budget selections are blocked in the UI *and* by the API. |
| Creative Studio | Cross-campaign asset library with status filters, real counts and search. |
| Campaign workspace | Brief, plan, creative and launch tabs with per-asset editor/preview, save, regenerate, approve and full version history. |
| Activity Log | Filterable, paginated, append-only audit trail with structured metadata. |
| Settings | Profile, session info, planning assumptions (CPR model, organic model, generation provider) for Marketing; restricted notice for Advisors. |
| RBAC | Marketing-only endpoints enforced by middleware; the Advisor UI never calls marketing endpoints. |

---

## Tech stack

- **Frontend** — React 18, Vite, TypeScript, Tailwind CSS 3, Lucide icons, React Router 6, TanStack Query 5, React Hook Form + Zod, Vitest + React Testing Library.
- **Backend** — Node 20+, Express 4, TypeScript, Zod, Prisma 6, SQLite, bcryptjs, Helmet, cookie-parser, CORS, Supertest.
- **Shared domain layer** — `shared/src` holds constants, DTO types, planning formulas, Zod schemas and the validation engine used by both sides.
- **Tooling** — npm workspaces, ESLint 9 (flat config), Prettier, tsup (server bundle), Vitest.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA<br/>Vite + Tailwind"]
  end
  subgraph Server["Express API (Node)"]
    MW["auth + RBAC middleware<br/>centralised error handler"]
    CAMP["campaigns / recommendations"]
    ASSETS["assets + validation"]
    LAUNCH["launch simulation"]
    AUDIT["audit log"]
    GEN["ContentGeneratorService"]
  end
  SHARED["shared/src<br/>constants · schemas · planning · validation"]
  TPL["TemplateGenerator<br/>(offline, deterministic)"]
  LLM["LLMGenerator<br/>(optional, env-configured)"]
  DB[("SQLite<br/>Prisma")]

  SPA -- "fetch /api (httpOnly cookie)" --> MW
  MW --> CAMP --> DB
  MW --> ASSETS --> DB
  MW --> LAUNCH --> DB
  MW --> AUDIT --> DB
  ASSETS --> GEN
  GEN --> TPL
  GEN -. "GENERATION_PROVIDER=llm" .-> LLM
  SPA -. imports .-> SHARED
  Server -. imports .-> SHARED
```

### Data model

```mermaid
erDiagram
  User ||--o{ Session : "has"
  User ||--o{ Campaign : "creates"
  Campaign ||--|| EventBrief : "has"
  Campaign ||--o{ Recommendation : "has"
  Campaign ||--o| CampaignPlan : "approved plan"
  Campaign ||--o{ Asset : "has"
  Campaign ||--o| Launch : "launch record"
  Campaign ||--o{ Approval : "approvals"
  Campaign ||--o{ AuditLog : "audit trail"
  Campaign ||--o{ Registration : "registrations"
  Recommendation ||--o{ Asset : "ad copy"
  Asset ||--o{ AssetVersion : "version history"
  Asset ||--o{ Approval : "asset approvals"
  Asset ||--o{ Registration : "submitted via"
  User ||--o{ AuditLog : "acts"
```

Key modelling decisions:

- Money is stored as **integer cents** everywhere; formatting happens at the edges.
- SQLite has no native enums, so `status`, `role`, `channel`, `type` are `String` columns validated against shared union types at the API edge.
- `Launch.campaignId` and `CampaignPlan.campaignId` are `@unique`, so a campaign can only ever be launched or plan-approved once.
- `Asset` is unique per `(campaignId, recommendationId, type)` and `AssetVersion` per `(assetId, version)`.
- Audit rows are insert-only; there is no update or delete endpoint.

---

## Folder structure

```
.
├── client/                     # React SPA
│   ├── src/
│   │   ├── components/         # UI primitives, app shell, brief form, asset editor/preview
│   │   ├── hooks/              # useAuth, useWorkspace (queries + cache helpers)
│   │   ├── lib/                # api client, formatting, channel/audit metadata
│   │   ├── pages/              # overview, planner, campaigns, studio, activity, settings
│   │   │   └── workspace/      # brief / plan / creative / launch tabs
│   │   └── test/               # Vitest setup
│   └── vite.config.ts / tailwind.config.js / vitest.config.ts
├── server/
│   ├── prisma/                 # schema, migrations, seed, dev.db (gitignored)
│   ├── src/
│   │   ├── config/             # env + planning assumptions
│   │   ├── lib/                # prisma client, http errors, async handler
│   │   ├── middleware/         # auth/RBAC, error handling
│   │   └── modules/            # auth, campaigns, recommendations, assets,
│   │                           #   launch, audit, dashboard, planning, registrations
│   └── tests/                  # Vitest + Supertest suites
├── shared/src/                 # constants, types, schemas, planning, validation
├── render.yaml                 # API deployment blueprint (persistent disk)
├── vercel.json                 # SPA deployment config
└── README.md
```

---

## Getting started

### Prerequisites

- Node.js **20+**
- npm 10+

### Setup (5 commands)

```bash
npm install
cp server/.env.example server/.env      # PowerShell: Copy-Item server/.env.example server/.env
npm run setup                           # prisma generate + migrate deploy + seed
npm run dev                             # API :4000 + web :5173
```

Open <http://localhost:5173>.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Marketing | `maya.chen@example.edu` | `Marketing!2026` |
| Admissions Advisor | `daniel.reyes@example.edu` | `Advisor!2026` |

The login screen also has one-click demo sign-in buttons.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | API (tsx watch) + Vite dev server together |
| `npm run build` | Build server bundle (`tsup`) and client (`vite build`) |
| `npm start` | Run the built API |
| `npm test` | Server + client suites |
| `npm run test:server` / `test:client` | Individual suites |
| `npm run typecheck` | `tsc --noEmit` for both workspaces |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run setup` | Prisma generate + migrate + seed |
| `npm run db:reset -w server` | Drop, migrate and reseed the dev database |

---

## Environment variables

Server (`server/.env`, see `server/.env.example`):

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `file:./dev.db` | Relative to `server/prisma/`. Use an absolute path on a persistent disk. |
| `NODE_ENV` | `development` | `production` enables secure cookies by default. |
| `PORT` | `4000` | |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allowed origins. |
| `SESSION_TTL_DAYS` | `7` | Session lifetime. |
| `COOKIE_SECURE` | `NODE_ENV === production` | Must be `true` over HTTPS. |
| `COOKIE_SAME_SITE` | `lax` | `none` for cross-site SPA + API deployments (needs `COOKIE_SECURE=true`). |
| `SERVE_CLIENT` | `false` | Serve `client/dist` from Express (single-origin mode). |
| `CLIENT_DIST_PATH` | `../client/dist` | Override the SPA build location. |
| `GENERATION_PROVIDER` | `template` | `template` or `llm`. |
| `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL` | empty / OpenAI | Only used when provider is `llm`. |
| `LLM_TIMEOUT_MS` | `60000` | Per-request timeout for the LLM provider. Raise it for slow reasoning models. |
| `LLM_FALLBACK_TO_TEMPLATE` | `true` | Fall back to the offline generator on LLM errors. |
| `CPR_*_CENTS`, `ORGANIC_*` | see `.env.example` | Optional planning-assumption overrides. |

Client (`client/.env`, see `client/.env.example`): `VITE_API_URL` — base URL including `/api`. Leave unset locally (Vite proxies `/api` to `:4000`).

---

## API surface

All business endpoints require an authenticated session **and** the `MARKETING` role. Success responses are `{ "data": ... }`; failures are `{ "error": { code, message, details? } }`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Sign in (rate limited, bcrypt, DB-backed session) |
| `POST` | `/api/auth/logout` | Revoke the session server-side |
| `GET` | `/api/auth/me` | Current user + session expiry |
| `GET` | `/api/dashboard/stats` | Live dashboard counts, recent campaigns, recent activity |
| `GET`/`POST` | `/api/campaigns` | List / create (create also validates the brief) |
| `GET`/`PUT` | `/api/campaigns/:id` | Detail / edit brief (draft only) |
| `POST` | `/api/campaigns/:id/recommendations` | Generate recommendations |
| `PUT` | `/api/campaigns/:id/recommendations` | Save selections and allocations |
| `POST` | `/api/campaigns/:id/approve-plan` | Lock the plan |
| `GET` | `/api/campaigns/:id/assets` | Campaign assets |
| `POST` | `/api/campaigns/:id/assets/generate` | Generate all assets (after plan approval) |
| `POST` | `/api/campaigns/:id/launch` | Simulated launch (gated, idempotency-safe) |
| `POST` | `/api/campaigns/:id/registrations` | Registration form preview/live submission |
| `GET` | `/api/assets` | Studio library (optional `?status=`) |
| `GET` | `/api/assets/:id`, `/api/assets/:id/versions` | Asset + version history |
| `PUT` | `/api/assets/:id` | Save edit (new version, clears approval) |
| `POST` | `/api/assets/:id/regenerate` | Regenerate (new draft version) |
| `POST` | `/api/assets/:id/validate` | Re-run validation |
| `POST` | `/api/assets/:id/approve` | Approve (re-validates first) |
| `GET` | `/api/audit-logs` | Paginated log (`page`, `pageSize`, `action`, `campaignId`) |
| `GET` | `/api/planning/assumptions` | CPR model, organic model, generation provider info |
| `GET` | `/api/health` | Public health check |

---

## Validation workflow

The same `validateAssetContent(type, channel, content)` engine runs on every save, regeneration, approval **and** at launch:

- **Google Search Ads** — headlines ≤ **30** characters, descriptions ≤ **90**, grapheme-aware counting (`Intl.Segmenter`), blocked with per-field errors and counters in the editor.
- **Prohibited promises** — regex matching for guaranteed admission/employment/outcomes and similar claims, applied to ad copy, landing pages and forms. Negated clauses ("no guarantee…") are not flagged.
- **Registration form** — `fullName` and `email` required, email field must use `email` type, and a **required email consent checkbox** must exist. Missing consent blocks approval (`EMAIL_CONSENT_MISSING`) and rejects submissions.
- Approval endpoints re-validate independently and persist the result (`422 ASSET_VALIDATION_FAILED` + `ASSET_APPROVAL_BLOCKED` audit row).
- Saving an edit or regenerating always produces a new version and **clears approval** — regeneration never auto-approves.

Launch is blocked unless: plan approved → all required assets exist → all approved → all validations pass → campaign is ready. The API recomputes this inside the launch transaction and rejects duplicates with `409 ALREADY_LAUNCHED`.

---

## Content generation architecture

```ts
interface TextGenerator {
  generateAdCopy(input): Promise<GeneratedText<AdCopyContent>>;
  generateLandingPage(input): Promise<GeneratedText<LandingPageContent>>;
  generateRegistrationForm(input): Promise<GeneratedText<RegistrationFormContent>>;
}
```

- **`TemplateGenerator`** (mandatory, default) — fully offline and deterministic. Builds copy from the brief, channel and planning assumptions. No API key, no network.
- **`LLMGenerator`** (optional) — any OpenAI-compatible chat-completions endpoint, enabled with `GENERATION_PROVIDER=llm` + `LLM_API_KEY` + `LLM_MODEL`. Its output is parsed into the same content shapes and validated by the same engine. Transient provider errors (network, 429, 5xx) are retried up to 3 times; if it still fails, it falls back to the template generator when `LLM_FALLBACK_TO_TEMPLATE=true`. Example: Google Gemini with `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai` and `LLM_MODEL=gemini-2.5-flash`.
- No API keys are committed. `GET /api/planning/assumptions` reports which provider is configured and whether the LLM is ready, and Settings surfaces that status.

---

## Security & RBAC

- Opaque session tokens (32 random bytes, base64url) stored as SHA-256 hashes; delivered in an `httpOnly`, `sameSite`, `secure`-aware cookie. Logout revokes the row immediately, so a copied cookie stops working.
- bcrypt (12 rounds) password hashing; generic `401 INVALID_CREDENTIALS` for unknown emails and wrong passwords; in-memory login rate limiting (`429 TOO_MANY_ATTEMPTS`).
- Every business route is behind `requireAuth` + `requireMarketing`. Advisors get `403 ROLE_FORBIDDEN` from the API, and the client never mounts marketing pages or fires their queries for them.
- Zod validation at every boundary, centralised error handler, Helmet headers, CORS allow-list, 250 kB JSON limit (oversized bodies return `413 PAYLOAD_TOO_LARGE`, malformed JSON `400 INVALID_JSON` — never a 500).
- Audit entries record user, role, action, campaign, structured details and timestamp; no mutation endpoints exist.

---

## Tests

| Suite | Files | Tests | Focus |
| --- | --- | --- | --- |
| Server (`server/tests`) | 7 | **70** | validation engine, planning maths, generator providers, auth/RBAC, full workflow, assets, launch |
| Client (`client/src`) | 4 | **15** | formatting, asset content normalisers, brief form validation, Google ad editor limits |
| **Total** | **11** | **85** | |

Server suites run against an isolated `server/prisma/test.db` recreated in `globalSetup`; the dev database is never touched.

Coverage includes the mandatory scenarios: budget overrun rejection, allocation/estimate maths, unauthorized and cross-role access, duplicate launch, persistence across requests, regeneration not auto-approving, Google character limits, prohibited promises and missing email consent.

```bash
npm test          # both suites
npm run typecheck
npm run lint
npm run build
```

---

## Deployment

A live prototype is deployed on AWS EC2 at **https://edmo360-demo.duckdns.org** (single-origin Express + built SPA, SQLite on EBS). The steps below document how it was deployed and how to repeat the process on Render, Vercel, EC2 or App Runner.

### 1. API → Render (persistent SQLite)

1. Push this repository to GitHub.
2. Render → **New → Blueprint**, select the repo. `render.yaml` defines `edmo-360-api` with a 1 GB disk mounted at `/var/data` and `DATABASE_URL=file:/var/data/edmo.db`.
3. Fill the `sync: false` variables: `CORS_ORIGIN` (your Vercel URL, e.g. `https://edmo-360.vercel.app`). Optionally add `LLM_API_KEY` / `LLM_MODEL`.
4. Deploy. The start command runs `prisma migrate deploy` before booting, so the schema is created on the disk.
5. Seed the demo users once from the Render shell: `npm run db:seed -w server`.
6. Verify `https://<service>.onrender.com/api/health` returns `{"data":{"status":"ok",...}}`.

### 2. Web client → Vercel

1. Vercel → **Add New → Project**, import the repo. `vercel.json` sets the Vite framework preset, builds only the client workspace and rewrites all routes to `index.html`.
2. Add environment variable `VITE_API_URL=https://<service>.onrender.com/api` (Production + Preview).
3. Deploy, then update the API's `CORS_ORIGIN` to the final Vercel domain and redeploy the API so cookies are accepted cross-site (`COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none` are already set in `render.yaml`).

### Alternative: single-origin hosting

Build the client and run the API with `SERVE_CLIENT=true` (it serves `client/dist` with SPA fallback). Useful for Railway or any host with a persistent volume; set `DATABASE_URL` to a path on that volume.

### 3. AWS EC2 (persistent EBS SQLite + Nginx + Let's Encrypt HTTPS)

Deployment files live in [`deploy/ec2/`](deploy/ec2/):

- [`deploy/ec2/setup-ec2.sh`](deploy/ec2/setup-ec2.sh) — one-time Ubuntu 24.04 LTS setup (Node 22, Nginx, Certbot, 2 GB swap, `/var/lib/edmo` EBS storage, initial migration + idempotent demo seed, daily backup cron).
- [`deploy/ec2/deploy.sh`](deploy/ec2/deploy.sh) — safe repeat deploy (takes a pre-deploy SQLite backup, pulls `main`, rebuilds, runs `prisma migrate deploy`, restarts `systemd` without re-seeding or resetting data).
- [`deploy/ec2/edmo360.service`](deploy/ec2/edmo360.service) — `systemd` unit keeping Express + built SPA running on `127.0.0.1:4000` (`SERVE_CLIENT=true`).
- [`deploy/ec2/nginx.conf`](deploy/ec2/nginx.conf) — reverse proxy on ports `80`/`443`.
- [`deploy/ec2/backup-db.sh`](deploy/ec2/backup-db.sh) — online `sqlite3 .backup` to `/var/backups/edmo/` (14-day retention).

#### Step A: Check AWS Free Tier / Free Plan Eligibility First

Do **not** assume `t3.micro` or EBS is free on your account:

1. Open **AWS Console → Billing and Cost Management → Free Tier** (and **Credits**).
2. Verify which EC2 instance type (`t3.micro` or `t2.micro`) and EBS `gp3` storage quota your account is eligible for in your chosen region.
3. Avoid paid add-ons: no RDS, no ALB/Load Balancer, and no NAT Gateway.

#### Step B: Launch the EC2 Instance (AWS Console)

1. Go to **EC2 → Instances → Launch instances**.
2. **Name**: `edmo-360-planner`.
3. **AMI**: **Ubuntu Server 24.04 LTS (HVM)**.
4. **Instance type**: Select your Free Tier–verified instance (e.g. `t3.micro` or `t2.micro`).
5. **Key pair**: Create or select an `.pem` key pair and keep it in a safe local folder (never commit `.pem` files).
6. **Network settings → Security Group**:
   - **SSH (`22`)**: **My IP** only (never `0.0.0.0/0`).
   - **HTTP (`80`)**: `0.0.0.0/0` (needed for Let's Encrypt & HTTP→HTTPS redirect).
   - **HTTPS (`443`)**: `0.0.0.0/0`.
   - Do **not** open port `4000` publicly.
7. **Storage**: `20 GB gp3` EBS root volume (persists across reboots/deploys).
8. Launch the instance and note its **Public IPv4 address**.

#### Step C: Point a Domain or Free Subdomain (for Let's Encrypt HTTPS)

For a clean HTTPS URL without browser certificate warnings, point a domain (or a free subdomain such as DuckDNS) `A` record to your EC2 **Public IPv4 address** (e.g. `edmo360.duckdns.org`).

#### Step D: Connect via PowerShell & Run Setup

From Windows PowerShell (replace the key path and EC2 IP):

```powershell
ssh -i "$env:USERPROFILE\Downloads\edmo-ec2.pem" ubuntu@<EC2_PUBLIC_IP>
```

On the EC2 instance:

```bash
sudo mkdir -p /opt/edmo360
sudo chown ubuntu:ubuntu /opt/edmo360
git clone https://github.com/Jaswanth-arjun/edmo_360_campaign_planner.git /opt/edmo360
cd /opt/edmo360
sudo bash deploy/ec2/setup-ec2.sh <YOUR_DOMAIN>
sudo certbot --nginx -d <YOUR_DOMAIN>
```

Verify the live deployment:

```bash
curl -fsS https://<YOUR_DOMAIN>/api/health
```

Future updates (without touching `/var/lib/edmo/edmo.db`):

```bash
cd /opt/edmo360 && sudo bash deploy/ec2/deploy.sh
```

### 4. AWS App Runner / Docker (single-origin prototype)

`apprunner.yaml` and `Dockerfile` run the API + built React SPA from a single origin on port `8080`, automatically applying Prisma migrations and seeding the demo users on startup.

1. Open **AWS Console → App Runner → Create service**.
2. Choose **Source code repository → GitHub**, connect `Jaswanth-arjun/edmo_360_campaign_planner` (`main` branch).
3. Under **Build settings**, choose **Use a configuration file** (uses `apprunner.yaml`).
4. Set Health check protocol to **HTTP** on path `/api/health` (port `8080`).
5. Create & deploy. Once App Runner gives you the default domain (e.g. `https://<id>.<region>.awsapprunner.com`), add environment variable `CORS_ORIGIN=https://<id>.<region>.awsapprunner.com` in **Configuration → Environment variables** and redeploy so browser `POST` requests are accepted.

> **Note:** App Runner's local `/tmp/edmo-data/edmo.db` is ephemeral across container replacements (ideal for a prototype/demo). For persistent storage on AWS, run the `Dockerfile` on **EC2 / ECS** with an EBS/EFS volume mounted at `/var/data` (`DATABASE_URL=file:/var/data/edmo.db`).

---

## Engineering decisions

- **npm workspaces monorepo** so the API, SPA and shared domain layer version together; `shared/src` is imported by relative paths and bundled into the server output by tsup, so production does not ship TypeScript sources.
- **One validation engine in `shared`** means the browser and the API cannot disagree about Google limits, prohibited promises or form requirements.
- **Whole workflow lives in the API.** The UI never decides whether an asset is valid or a campaign is launchable; it renders server state. Launch readiness is computed by a single `computeReadiness` helper used by the detail DTO, the launch precheck and the launch transaction.
- **Money as integer cents**, budget allocation with largest-remainder rounding so suggested allocations sum exactly to the budget — including budgets that include cents (e.g. `$2,500.50`), where the leftover cents are distributed by largest fractional share.
- **Sessions in the database**, not JWTs, so logout and expiry are enforceable and auditable.
- **SQLite + Prisma** keeps local setup to one file while migrations and a persistent disk make it production-viable for a single-instance workspace.
- **No fake charts or placeholder stats** — every number on screen comes from a real query.

---

## AI tool usage (honest disclosure)

This project was built with AI coding assistance (an AI coding agent working in the repository). The agent scaffolded the monorepo, wrote the shared domain layer, API modules, React pages and tests, and iterated on lint/type/build failures. All architectural decisions, validation rules and UI copy were reviewed against the assignment brief; every suite and the production build were executed locally, and the end-to-end workflow (brief → plan → creative → validation gates → simulated launch → audit → RBAC) was verified manually in a browser against the built app. No generated code was deployed or claimed as deployed.

---

## Limitations

- **Launch is simulated.** No ads are published, no budget is spent, no email is sent. The launch record, channel snapshot and audit trail are the only effects.
- **Estimates are illustrative** planning assumptions (documented in Settings and served by the API), not market benchmarks.
- **SQLite on a single instance.** Horizontal scaling or multi-writer workloads would need Postgres.
- No password reset, email verification or user management UI; demo users come from the seed script.
- Registration submissions are stored locally as preview records; there is no CRM integration.
- The optional chat-based planning stretch goal was not implemented.
- The client bundle is a single ~669 kB chunk (gzip ~179 kB); code-splitting would be the next optimisation.

## Possible next steps

- Postgres + connection pooling for multi-instance deployments.
- Real ad-platform adapters behind the existing `Launch` abstraction (with dry-run mode).
- Role management and per-team workspaces.
- Chat-based planning that reuses the same brief → plan → creative workflow.
- Asset diffing between versions and reviewer comments.
