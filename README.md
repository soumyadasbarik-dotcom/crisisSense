# CrisisSense — AI Emergency Triage Command Center

> **Important Notice:** CrisisSense is a **decision-support prototype only — NOT a real emergency service**. AI triage outputs and response plans are advisory suggestions requiring human operator verification and never auto-dispatch emergency units. In a real emergency, contact **112** or local authorities.

CrisisSense transforms noisy, multilingual disaster citizen messages (English, Hindi, Romanized Hinglish, Romanized Bengali, code-mixed sentences, typos, emojis, missing locations, duplicates, and suspected pranks) into a **ranked, explainable, and human-verifiable action queue** for control-room operators under pressure.

---

## Architecture

CrisisSense uses a full-stack TypeScript architecture with strict server-side AI boundaries:

- **Frontend (`src/`)**: React 19 + TypeScript + Tailwind CSS v4 + Lucide icons.
  - Zero API keys or Gemini SDK imports in client code.
  - Multilingual operator interface (**English**, **हिन्दी**, **বাংলা**).
  - Single & bulk message intake + Web Speech API voice input (`en-IN` / `hi-IN` / `bn-IN`).
  - Ranked Priority Action Queue (`Critical` / `High` / `Medium` / `Low`) with explicit reason on every card and **Confirm / Edit / Reject** human-in-the-loop controls.
  - **Verified Incident Map** (SVG tactical geo-map) that plots **strictly only** verified locations with confirmed coordinates and displays a count of withheld reports.
  - **Simulate Night** live disaster replay (14 realistic cyclone/flood messages across WhatsApp, SMS, 112-Gateway, Telegram).
  - **Trust & Evaluation Panel** displaying accuracy, zero-hallucination rate, unsafe-merge rate, injection resistance, and prompt versions on a labelled evaluation dataset.
- **Backend (`server/`)**: Express 5 + Zod + Helmet CSP + `@google/genai`.
  - Server-side `GEMINI_API_KEY` handling via `.env` (never exposed to browser).
  - 5-stage Multi-Agent Pipeline with automatic per-stage graceful fallback to a deterministic multilingual NLP engine whenever the Gemini API key is absent, rate-limited, or fails schema validation.

---

## Multi-Agent Pipeline & Versioned Prompts

Every incoming citizen report passes sequentially through five modular agents defined in [`server/agents/prompts/index.ts`](server/agents/prompts/index.ts) and orchestrated in [`server/agents/pipeline.ts`](server/agents/pipeline.ts):

```
Raw Message ─▶ [Sanitizer & PII Masking] ─▶ Extractor (v1.2.0)
                                                 │
                                                 ▼
                                          Prioritizer (v1.1.0)
                                                 │
                                                 ▼
                                            Deduper (v1.1.0)
                                                 │
                                                 ▼
                                            Planner (v1.0.0)
                                                 │
                                                 ▼
                                            Auditor (v1.2.0) ─▶ Priority Queue / Human Review
```

| Stage | Version | Responsibility | Hard Invariants |
| :--- | :--- | :--- | :--- |
| **Extractor** | `extractor.v1.2.0` | Detects language, extracts grounded location, people count, injuries, resources, confidence, and prank indicators. | Unknown stays `null`; coordinates only from verified gazetteer (`shared/gazetteer.ts`). |
| **Prioritizer** | `prioritizer.v1.1.0` | Computes `Critical / High / Medium / Low`, priority score (`0-100`), risk factors, and grounded reason. | Never invents risk factors outside extracted evidence. |
| **Deduper** | `deduper.v1.1.0` | Merges corroborating reports from the same incident. | **NEVER merges if either report has `location === null` or missing location evidence.** |
| **Planner** | `planner.v1.0.0` | Ranks suggested response teams and resources in priority order. | **`auto_dispatch: false` enforced on every action** (advisory only). |
| **Auditor** | `auditor.v1.2.0` | Audits location evidence against source text, blocks unsafe merges, flags prompt injections & low confidence. | Enforces `Needs human verification` on missing location, confidence `< 72%`, prank, or injection. |

---

## Non-Negotiables & Safety Controls

1. **Zero Hallucination**: `location` and `people_count` remain `null` when absent; `Auditor` verifies literal location evidence against the raw message and strips ungrounded fields.
2. **No API Keys in Client or Repo**: `GEMINI_API_KEY` is read strictly on the server via `process.env.GEMINI_API_KEY`. Verified by automated security tests in `tests/security.test.ts`.
3. **Prompt Injection & XSS Protection**:
   - `server/security/sanitizer.ts` strips HTML/script tags (`<script>`, `onerror=`, `javascript:`), detects prompt-injection directives (`ignore previous instructions`, `override urgency`, `reveal api key`), and wraps citizen messages in randomized XML nonces (`<citizen_report nonce="..." untrusted="true">`).
   - Helmet Content-Security-Policy (CSP) headers and React auto-escaping prevent XSS.
4. **PII Masking**: Phone numbers (`+91` / 10-digit mobile), 12-digit national IDs, and email addresses are masked (`[PHONE_REDACTED:..XX]`, `[ID_REDACTED:..XXXX]`, `[EMAIL_REDACTED]`) before storage, display, and LLM prompting.
5. **Graceful AI Fallback**: If `GEMINI_API_KEY` is unset, times out, or fails Zod schema validation, `server/agents/fallbackNlp.ts` handles extraction, prioritization, deduplication, planning, and auditing deterministically.

---

## Local Setup & Commands

```bash
# 1. Clone & install dependencies
git clone https://github.com/soumyadasbarik-dotcom/crisisSense.git
cd crisisSense
npm install

# 2. Configure server-side environment (optional — fallback works without key)
cp .env.example .env
# Edit .env and add GEMINI_API_KEY=your_key_here

# 3. Run development servers (API on :3001, Vite UI on :5173)
npm run dev

# 4. Run automated tests & typecheck
npm test
npm run typecheck

# 5. Production build & start (single server on :3001)
npm run build
npm start
```

---

## API Endpoints

- `GET /api/health` — Service status, Gemini availability, and prompt versions
- `GET /api/incidents` — Ranked incident queue and replay cursor state
- `POST /api/ingest` — Triage single or bulk messages (`{ messages: string[], forceFallback?: boolean }`)
- `PATCH /api/incidents/:id/verify` — Operator `confirm` / `edit` / `reject` actions
- `POST /api/replay/next` & `POST /api/replay/reset` — Control "Simulate Night" replay
- `GET /api/eval` — Run Trust Evaluation suite (`?fallback=true` supported)

---

## Tools & Stack Used

- **AI SDK**: `@google/genai` (`gemini-2.5-flash` server-side with structured JSON + Zod validation)
- **Backend**: Node.js, Express 5, TypeScript, Zod, Helmet, CORS, dotenv
- **Frontend**: React 19, Vite 6, Tailwind CSS v4, Lucide React, Web Speech API
- **Testing**: Vitest, Supertest
- **Deployment**: Docker (`Dockerfile`) / Render (`render.yaml`) / single-port Node production bundle
