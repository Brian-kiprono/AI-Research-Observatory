# AI Research Observatory

> **Explore research, models, and scientific developments.**

AI Research Observatory is a scientific intelligence and research discovery platform built with React, TypeScript, Vite, Express, Tailwind CSS, Zod, Zustand, and Firebase. It integrates primary scholarly and open-model data providers (arXiv, OpenAlex, Crossref, and Hugging Face Hub) alongside an authenticated Cloud Firestore workspace and optional server-side AI synthesis via `@google/genai`.

---

## 1. Project Overview

AI Research Observatory is engineered to distinguish verifiable scientific records from unverified claims:
- **Preprints vs. Peer-Reviewed Literature**: arXiv preprints are explicitly labeled as preprints (not peer-reviewed), while journal and conference metadata from OpenAlex and Crossref preserve venue, DOI, and citation counts when available.
- **No Fabricated Model Metrics**: Undisclosed parameter counts, context windows, or benchmark scores are displayed as `Not available`. Benchmark comparisons include evaluation methodology, evaluation date, setting, limitations, and primary source attribution.
- **Zero-Key Core Utility**: Paper discovery, model exploration, side-by-side comparison, datasets, benchmarks, institutions, topics, and local bookmarking operate without requiring paid AI credentials.

## 2. Key Features

- **Home — Research Overview**: Unified global search, primary observatory destinations, recent publications, live OpenAlex topic publication volume chart, AI models snapshot, scientific developments, and personalized topic recommendations for signed-in users.
- **Research Intelligence (`/research`, `/research/paper`)**: Federated search across arXiv and OpenAlex with filtering by category, publication type, publication date, sorting (newest, relevance, OpenAlex citations), pagination, BibTeX/link sharing, and detailed paper inspection.
- **Model Observatory (`/models`, `/models/detail`)**: Live Hugging Face Hub models merged with official laboratory documentation, filtering by organization, modality, weight availability, and license, plus an interactive **Side-by-Side Comparison Matrix** (up to 4 models).
- **Discovery Monitor (`/discoveries`)**: Disciplinary research feed distinguishing `Peer-Reviewed Study`, `Verified Preprint`, and `Institutional Technical Report`.
- **Research Institutions (`/institutions`)**: Directory of academic and industrial AI laboratories enriched with live OpenAlex works and citation counts.
- **Datasets & Benchmarks (`/datasets`)**: Live Hugging Face Datasets explorer paired with structured benchmark specifications (`SWE-bench Verified`, `GPQA Diamond`, `MMLU-Pro`).
- **Topics & Research Areas (`/topics`, `/topics/:slug`)**: Domain dossiers with overviews, key concepts, terminology glossaries, related papers, models, and institutions.
- **Personal Research Library (`/library`)**: Collections, tags, personal notes, search, and BibTeX export (synced to Cloud Firestore for verified users; local browser session fallback when signed out).
- **Research Workspace (`/workspace`)**: Structured research projects with research questions, attached papers/models, findings synthesis, terminal archive locking, Markdown export, and validated file attachments in Firebase Storage.
- **Grounded Research Assistant (`/assistant`)**: Optional server-side Gemini synthesis grounded strictly in retrieved publication abstracts with source citations.
- **Profile & Settings (`/settings`)**: Dark/Light theme toggle, research interests, JSON workspace data export, and account deletion.

## 3. Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, React Router 7, Tailwind CSS v4, Lucide Icons, Zustand
- **Validation**: Zod
- **Backend / Runtime**: Node.js 22+, Express 4, `@google/genai` (server-side only)
- **Database, Auth & Storage**: Firebase Authentication, Cloud Firestore, Firebase Storage
- **Testing & Quality**: Vitest, React Testing Library, ESLint (`@firebase/eslint-plugin-security-rules`), Prettier
- **Deployment**: Vercel (`vercel.json`, `api/index.ts`) and Netlify (`netlify.toml`, `netlify/functions/api.ts`)

## 4. Architecture

- **Client SPA (`src/`)**: Lazy-loaded route modules wrapped in `ErrorBoundary` and `AuthProvider`. External API calls are centralized in `src/services/api/client.ts` with `AbortSignal` support and short-lived caching.
- **Server Proxy & Provider Layer (`server/`)**:
  - `server/http.ts`: SSRF-safe allowlisted `safeFetchExternal` (`export.arxiv.org`, `api.openalex.org`, `api.crossref.org`, `huggingface.co`), HTTP security headers, and sliding-window per-IP rate limiting.
  - `server/cache.ts`: Bounded in-memory TTL cache with inflight request deduplication.
  - `server/providers/*`: Dedicated adapters for arXiv Atom XML, OpenAlex REST, Crossref REST, and Hugging Face Hub REST.
  - `server/services/aiService.ts`: Optional server-side Gemini integration returning HTTP `503` when `GEMINI_API_KEY` is unconfigured.

## 5. Folder Structure

```text
├── api/                         # Vercel Serverless Function entrypoint
├── netlify/functions/           # Netlify Functions API entrypoint
├── public/                      # Static assets (favicon.svg, robots.txt, sitemap.xml)
├── server/
│   ├── providers/               # arXiv, OpenAlex, Crossref, Hugging Face adapters
│   ├── services/                # Server-side Gemini AI service
│   ├── cache.ts                 # TTL + inflight deduplication cache
│   ├── http.ts                  # SSRF allowlist, rate limiter, security headers
│   ├── referenceCatalog.ts      # Verified reference catalog & benchmark specs
│   └── router.ts                # Express /api/* router with Zod validation
├── src/
│   ├── components/              # AppShell, ErrorBoundary, States, ScientificCharts, AuthPromptPanel
│   ├── features/authentication/ # AuthContext (Firebase Auth + Firestore sync)
│   ├── hooks/                   # useBookmarks
│   ├── pages/                   # Home, Research, Models, Discoveries, Institutions, Datasets, Topics, Search, Library, Workspace, Assistant, Settings
│   ├── schemas/                 # Shared Zod validation schemas
│   ├── services/                # API client & Firebase Firestore/Storage services
│   ├── stores/                  # Zustand store (model compare queue, search history, theme)
│   ├── types/                   # Strict TypeScript domain models
│   └── utils/                   # URL sanitization, attachment validation, safe IDs
├── tests/                       # Vitest unit & UI tests
├── firebase-blueprint.json      # Firestore schema Intermediate Representation
├── firestore.rules              # Hardened Firestore security rules
├── storage.rules                # Firebase Storage access & MIME/size rules
├── server.ts                    # Local & production Express + Vite entry point
├── vercel.json                  # Vercel routing & security headers
└── netlify.toml                 # Netlify routing & security headers
```

## 6. Prerequisites

- **Node.js**: `>= 20.19` or `22.x` LTS
- **npm**: `>= 10.x`
- **Firebase Project** (optional for anonymous browsing; required for Cloud Firestore sync, Auth, and Storage)

## 7. Installation & VS Code Quickstart

1. Open the project folder in **Visual Studio Code**.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` if setting optional API keys:
   ```bash
   cp .env.example .env
   ```
4. Start the full-stack development server (Express + Vite HMR-free dev middleware on port `3000`):
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` in your browser.

## 8. Environment Variables

All private keys remain strictly on the server (never prefix secrets with `VITE_`).

| Variable | Required | Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional | Server | Enables AI paper summarization & grounded assistant via `@google/genai` |
| `OPENALEX_POLITE_EMAIL` | Optional | Server | Places OpenAlex requests in the polite rate-limit pool |
| `HUGGINGFACE_TOKEN` | Optional | Server | Raises Hugging Face Hub API rate limits |
| `SEMANTIC_SCHOLAR_API_KEY` | Optional | Server | Reserved for optional Semantic Scholar Graph API extension |
| `APP_URL` | Optional | Server | Canonical application base URL |
| `VITE_FIREBASE_*` | Optional | Client | Overrides `firebase-applet-config.json` when deploying externally |

## 9. API Configuration & Attribution

- **arXiv API** (`https://export.arxiv.org/api/query`): No key required. Respects rate limits via server caching.
- **OpenAlex API** (`https://api.openalex.org`): No key required; optionally set `OPENALEX_POLITE_EMAIL`.
- **Crossref API** (`https://api.crossref.org`): Public DOI verification endpoint.
- **Hugging Face Hub API** (`https://huggingface.co/api`): Public models and datasets endpoints; optionally set `HUGGINGFACE_TOKEN`.
- **Google Gemini API** (`@google/genai`): Optional server-side integration via `GEMINI_API_KEY` (obtainable from Google AI Studio).

## 10. Firebase Setup & Security Rules

1. Ensure `firebase-applet-config.json` (or `VITE_FIREBASE_*` variables) points to your Firebase project.
2. Enable **Google** (and optionally **Email/Password**) in Firebase Console → Authentication → Sign-in method.
3. Deploy the hardened rules:
   ```bash
   firebase deploy --only firestore:rules,storage
   ```
4. **Schema & Rules**:
   - All user data is isolated under `/users/{userId}` (`bookmarks`, `collections`, `projects`, `attachments`).
   - Every read/write requires `request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`.
   - Every create/update validates strict key allowlists (`keys().hasOnly`), `.size()` bounds, regex IDs, and server timestamps (`request.time`).
   - Storage rules enforce a 5 MB upload cap and strict MIME allowlist (`PDF`, `Markdown`, `Plain Text`, `JSON`, `PNG`, `JPEG`, `WebP`).

## 11. Testing & Linting

```bash
npm run typecheck    # Strict TypeScript compiler check
npm run lint         # TypeScript + @firebase/eslint-plugin-security-rules audit
npm run test         # Vitest + React Testing Library suite
```

## 12. Production Build

```bash
npm run build
npm run start
```

## 13. Vercel Deployment

1. Push the repository to GitHub and import into Vercel.
2. Vercel automatically detects `vercel.json` (`npm run build`, output `dist`, `/api/*` -> `api/index.ts`).
3. Configure `GEMINI_API_KEY` (and optional provider keys) in Vercel Project Settings → Environment Variables.
4. Add your Vercel deployment domain to Firebase Console → Authentication → Settings → Authorized domains.

## 14. Netlify Deployment

1. Connect the GitHub repository in Netlify.
2. Netlify uses `netlify.toml` (`npm run build`, publish `dist`, functions `netlify/functions`).
3. Configure server-side environment variables in Netlify Site Configuration → Environment Variables.
4. Add your Netlify domain to Firebase Console → Authentication → Settings → Authorized domains.

## 15. Security Checklist

- [x] Private keys (`GEMINI_API_KEY`, `HUGGINGFACE_TOKEN`) never exposed to client bundles (`VITE_*` excluded).
- [x] Outbound provider fetches restricted to an explicit HTTPS hostname allowlist (SSRF protection).
- [x] All `/api/*` query and body inputs validated via Zod schemas.
- [x] Per-IP sliding-window rate limiting on `/api/*` and stricter limits on `/api/ai/*`.
- [x] External links validated against `https:`/`http:` protocols via `sanitizeExternalUrl`.
- [x] Firestore rules enforce email verification, owner isolation, strict key allowlists, and `request.time` integrity; audited with `@firebase/eslint-plugin-security-rules`.
- [x] Firebase Storage rules enforce owner-scoped paths, 5 MB file limit, and MIME type allowlist.
- [ ] Review and customize `Content-Security-Policy` headers before strict standalone production rollout.
- [ ] Enable Firebase App Check in production for additional abuse protection.

## 16. Known Limitations

- **Email/Password Auth Provider**: Requires enabling the Email/Password sign-in provider in the Firebase Console; Google Sign-In works immediately once your domain is authorized.
- **Scheduled Research Alerts**: Digest preferences are stored in Firestore, while automated background email dispatch requires deploying a scheduled Firebase Cloud Function and email transport.
- **Upstream Rate Limits**: arXiv, OpenAlex, and Hugging Face public APIs may throttle heavy burst traffic; if an upstream API is temporarily unreachable, the server transparently switches to its verified reference snapshot and displays a clear banner.

## 17. License

MIT License — see [LICENSE](./LICENSE).
