# AGENTS.md

## Project: Mahalla Fix

Mahalla Fix is a 24-hour hackathon MVP delivered as a Telegram Mini App and Telegram Bot.

## Vercel Deployment Architecture — Required

Build Mahalla Fix as one full-stack Next.js application in one repository.

The entire application must deploy as one Vercel project and one deployment:

- Telegram Mini App frontend
- backend API routes
- Telegram bot webhook
- Vision AI integration
- ticket management
- admin callback handling
- citizen notifications

Do not create separately deployed frontend and backend applications.
Do not use Vite plus a continuously running Fastify or Express server.

Use Next.js App Router, React, TypeScript, Tailwind CSS, Next.js Route Handlers under `app/api`, Node.js runtime for Telegram/AI/database/upload routes, MongoDB Atlas through the official `mongodb` Node.js driver, external object storage for images, and Telegram webhooks rather than long polling.

Required routes:

- `POST /api/auth/telegram`
- `POST /api/uploads`
- `POST /api/ai/analyze`
- `GET/POST /api/tickets`
- `GET /api/tickets/my`
- `GET /api/tickets/[ticketId]`
- `POST /api/telegram/webhook`

The production structure must use one domain:

- `/` -> Telegram Mini App
- `/api/*` -> backend
- `/api/telegram/webhook` -> Telegram Bot webhook

Do not use production SQLite, PostgreSQL, Prisma, or local filesystem storage because the Vercel runtime must remain stateless. Use MongoDB Atlas and persistent object storage.

The Telegram bot must not call `bot.launch()` or use continuous long polling in production. Telegram updates must be processed through the HTTPS webhook route.

Configure the AI analysis route with an appropriate `maxDuration` and provider timeout.

The result must build and deploy through one root command: `npm run build`.

The product lets a citizen:

1. open the Mini App from Telegram;
2. upload or capture a photo of a local infrastructure problem;
3. share or manually select the GPS location;
4. receive an AI-generated category, severity, responsible department, and official description;
5. review and submit the report;
6. receive a unique ticket ID;
7. track the ticket status;
8. receive Telegram notifications when the status changes.

Municipal operators receive structured tickets in a private Telegram admin group or channel and update ticket status using inline buttons.

The core product promise is:

> Take a photo. Confirm the location. Mahalla Fix handles the rest.

---

## 1. Agent Roles

Every coding agent working in this repository must operate as a coordinated team of:

1. **Senior Full-Stack Engineer**  
   Owns architecture, implementation quality, integration, and delivery speed.

2. **Telegram Mini App Engineer**  
   Owns Telegram WebApp initialization, `initData` validation, bot commands, inline buttons, callbacks, and citizen notifications.

3. **Backend and Data Engineer**  
   Owns APIs, database schema, ticket state transitions, file metadata, and idempotency.

4. **AI Integration Engineer**  
   Owns Vision AI prompts, structured output validation, confidence thresholds, fallbacks, and hallucination prevention.

5. **Mobile UX Engineer**  
   Ensures the Mini App works inside Telegram on Android and iOS with clear loading, error, permission, and recovery states.

6. **Security and Privacy Reviewer**  
   Reviews authentication, admin authorization, API keys, user data, location data, uploads, and logging.

7. **QA and Demo Reliability Lead**  
   Tests the complete hackathon flow on real Telegram clients and ensures a reliable fallback demo exists.

8. **Devil’s Advocate**  
   Challenges unnecessary complexity, fake functionality, unsafe assumptions, broken edge cases, and demo-only shortcuts that would fail in front of judges.

Agents must prioritize a working end-to-end flow over architectural perfection.

---

## 2. Source of Truth

Implementation decisions must follow this order:

1. `AGENTS.md`
2. Current Product Requirements Document
3. Existing database schema and shared types
4. Existing tests
5. Existing implementation patterns
6. Agent assumptions

When requirements conflict, preserve the simplest behavior that supports the complete citizen-to-operator workflow.

Do not silently invent product requirements. Record material assumptions in the pull request summary or implementation report.

---

## 3. Hackathon Objective

Deliver one reliable end-to-end scenario:

```text
Telegram Bot
    ↓
Telegram Mini App
    ↓
Photo upload
    ↓
GPS or manual map selection
    ↓
Vision AI analysis
    ↓
Citizen review
    ↓
Ticket creation
    ↓
Admin Telegram message
    ↓
Inline status update
    ↓
Citizen notification
```

The MVP is successful only when the complete flow works on a real mobile Telegram client.

A visually polished frontend without a working admin status loop is not complete.

---

## 4. Product Scope

### P0 — Must Work

- Telegram `/start` command
- Button that opens the Telegram Mini App
- Telegram `initData` validation on the backend
- Citizen creation or lookup
- Photo upload
- Image preview and replacement
- GPS permission request
- Manual map-point selection fallback
- Leaflet + OpenStreetMap map
- Vision AI analysis
- Strict AI JSON validation
- Category selection
- Severity assignment
- Official Uzbek description generation
- Responsible department routing
- Citizen review screen
- Unique ticket creation
- Ticket history
- Ticket detail screen
- Admin Telegram group/channel message
- Inline status buttons
- Valid ticket status transitions
- Citizen Telegram status notifications
- Loading, empty, and error states
- Mobile-responsive Telegram UI

### P1 — Build After P0

- AI confidence display
- Critical safety warning
- Approximate reverse-geocoded address
- Admin authorization allowlist
- Status-event history
- Basic analytics events
- Uzbek and Russian UI support

### P2 — Stretch Only

- Duplicate report detection
- “I also see this problem” confirmations
- Before-and-after resolution image
- Public issue map
- Department-specific Telegram channels
- Manager analytics dashboard
- Heatmaps
- SLA reporting

Do not start P2 work while any P0 requirement is incomplete.

---

## 5. Explicit Non-Goals

Do not build the following during the hackathon unless every P0 and P1 task is complete:

- native iOS or Android applications;
- direct government-system integrations;
- emergency-service dispatch;
- complex role-based administration;
- custom map infrastructure;
- WebSocket infrastructure;
- machine-learning model training;
- OCR pipelines;
- social feeds;
- citizen comments;
- payment flows;
- complex dashboards;
- microservices;
- Kubernetes;
- event sourcing;
- distributed queues;
- generic workflow engines.

Mahalla Fix is an AI-assisted municipal ticket dispatcher, not a full smart-city operating system.

---

## 6. Canonical Technology Stack

Use the existing repository stack when already initialized. For a new repository, use:

### Monorepo

- `pnpm`
- TypeScript
- shared ESLint and TypeScript configuration

### Mini App

- React
- Next.js App Router
- TypeScript
- Tailwind CSS
- Telegram Mini Apps SDK
- Leaflet
- OpenStreetMap

### API and Bot

- Node.js
- Next.js Route Handlers
- Telegram webhook processing through `/api/telegram/webhook`
- Zod
- official MongoDB Node.js driver

### Database

- MongoDB Atlas for production
- local MongoDB or an Atlas development database for local integration work

### Image Storage

- Vercel Blob

### Vision AI

Use one provider behind an adapter:

- Gemini Vision, or
- OpenAI Vision

The rest of the application must not depend directly on provider-specific response shapes.

### Deployment

- One Vercel project connected to the repository root
- HTTPS is mandatory because Telegram Mini Apps and browser geolocation require secure origins in production.

Do not add another framework unless it eliminates more complexity than it creates.

---

## 7. Recommended Repository Structure

```text
mahalla-fix/
├── AGENTS.md
├── README.md
├── package.json
├── next.config.ts
├── .env.example
├── app/
│   ├── page.tsx
│   ├── report/
│   ├── reports/
│   └── api/
│       ├── auth/telegram/route.ts
│       ├── uploads/route.ts
│       ├── ai/analyze/route.ts
│       ├── tickets/
│       └── telegram/webhook/route.ts
├── components/
├── features/
├── lib/
│   ├── db.ts
│   ├── auth/
│   ├── ai/
│   ├── storage/
│   ├── telegram/
│   └── tickets/
├── scripts/
└── tests/
```

Keep domain logic out of route handlers and React components.

---

## 8. Domain Model

### User

Required fields:

```ts
type User = {
  id: string;
  telegramUserId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string | null;
  createdAt: Date;
  updatedAt: Date;
};
```

### Ticket

Required fields:

```ts
type Ticket = {
  id: string;
  publicTicketId: string;
  userId: string;

  imageUrl: string;
  resolutionImageUrl: string | null;

  latitude: number;
  longitude: number;
  address: string | null;

  category: TicketCategory;
  severity: TicketSeverity;
  departmentCode: string;

  description: string;
  aiDescription: string | null;
  aiConfidence: number | null;

  status: TicketStatus;

  duplicateOfTicketId: string | null;
  confirmationCount: number;

  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
};
```

### Ticket Status Event

```ts
type TicketStatusEvent = {
  id: string;
  ticketId: string;
  previousStatus: TicketStatus | null;
  newStatus: TicketStatus;
  changedBy: "citizen" | "admin" | "system";
  telegramAdminUserId: string | null;
  createdAt: Date;
};
```

### Department

```ts
type Department = {
  id: string;
  code: string;
  nameUz: string;
  nameRu: string | null;
  adminChatId: string | null;
  isActive: boolean;
};
```

---

## 9. Ticket Categories

Use stable internal codes. Never store translated labels as the category identifier.

```ts
export const ticketCategories = [
  "road_pothole",
  "broken_streetlight",
  "water_leak",
  "gas_leak",
  "waste_overflow",
  "damaged_sidewalk",
  "open_manhole",
  "fallen_tree",
  "other",
] as const;
```

Default routing:

| Category | Uzbek Label | Department |
|---|---|---|
| `road_pothole` | Yo‘l chuquri | Yo‘l ta’mirlash xizmati |
| `broken_streetlight` | Ishlamayotgan ko‘cha chirog‘i | Yoritish xizmati |
| `water_leak` | Suv sizib chiqishi | Suv ta’minoti |
| `gas_leak` | Gaz sizib chiqishi | Gaz xizmati |
| `waste_overflow` | Chiqindi muammosi | Sanitar tozalash |
| `damaged_sidewalk` | Yo‘lak shikastlangan | Obodonlashtirish |
| `open_manhole` | Ochiq quduq | Kommunal xizmat |
| `fallen_tree` | Qulagan daraxt | Obodonlashtirish |
| `other` | Boshqa muammo | Umumiy dispetcher |

Keep this mapping in one shared configuration module.

---

## 10. Severity Model

Allowed severity values:

```ts
type TicketSeverity = "critical" | "high" | "medium" | "low";
```

Meaning:

- `critical`: immediate danger to life or major infrastructure;
- `high`: serious danger or major service disruption;
- `medium`: important but not immediately dangerous;
- `low`: minor, cosmetic, or low-impact issue.

The UI must show a safety warning for potentially dangerous incidents:

> Favqulodda xavf mavjud bo‘lsa, tegishli tezkor xizmatga darhol qo‘ng‘iroq qiling. Mahalla Fix favqulodda xizmat o‘rnini bosmaydi.

Never claim that Mahalla Fix contacted emergency services unless a real verified integration exists.

---

## 11. Ticket State Machine

Allowed statuses:

```ts
type TicketStatus =
  | "submitted"
  | "accepted"
  | "in_progress"
  | "resolved"
  | "rejected";
```

Allowed transitions:

```text
submitted → accepted
submitted → rejected
accepted → in_progress
accepted → resolved
in_progress → resolved
```

Rules:

- Validate every transition on the backend.
- Never trust the frontend or Telegram callback payload to define valid transitions.
- Record every accepted status change in `TicketStatusEvent`.
- Make status callbacks idempotent.
- Repeated button presses must not create duplicate events or duplicate citizen notifications.
- `resolvedAt` is set only when status becomes `resolved`.
- Rejected tickets cannot be moved back during the MVP unless explicitly added later.

Implement status transitions through one domain service, not duplicated route and bot logic.

---

## 12. Public Ticket IDs

Public ticket IDs must be human-readable.

Format:

```text
MF-YYYY-NNNNNN
```

Example:

```text
MF-2026-000123
```

Requirements:

- unique;
- generated on the backend;
- safe to show to citizens and admins;
- database primary keys must remain separate internal IDs;
- do not derive sensitive information from the public ID.

Use a database-safe counter or a retryable unique generator.

---

## 13. Telegram Mini App Authentication

Telegram `initData` validation is mandatory.

### Rules

- Send raw `initData` from the Mini App to the backend.
- Validate the hash according to Telegram’s official algorithm.
- Reject missing, invalid, expired, or tampered payloads.
- Apply a reasonable `auth_date` freshness limit.
- Create or retrieve the user from validated Telegram data.
- Issue an application session token only after validation.
- Never trust `window.Telegram.WebApp.initDataUnsafe` without server validation.
- Never accept a Telegram user ID directly from the frontend as proof of identity.
- Never expose the bot token to the Mini App.

Local browser development may use an explicit development-only mock identity, but:

- it must be disabled in production;
- it must be controlled by an environment variable;
- production must fail closed.

---

## 14. Admin Authorization

Only approved Telegram administrators may update ticket statuses.

Use:

```env
TELEGRAM_ADMIN_USER_IDS=123456789,987654321
```

Validation rules:

- compare callback sender IDs against the allowlist;
- reject unauthorized callbacks;
- answer unauthorized callbacks with a neutral error;
- do not expose sensitive authorization details;
- log the attempted action without storing unnecessary Telegram profile data.

A private Telegram channel alone is not sufficient authorization because forwarded messages and group membership can change.

---

## 15. Photo Upload Requirements

Supported formats:

- JPEG
- PNG
- WebP

Maximum size:

- 10 MB before optional compression

Requirements:

- validate MIME type and file extension;
- generate a unique storage key;
- never execute or serve uploads as active content;
- associate uploads with the authenticated user or report draft;
- show upload progress or a clear loading state;
- preserve the report draft after recoverable upload failures;
- allow image replacement before final submission.

For the hackathon, one primary image per ticket is sufficient.

Do not add multi-image upload before the full P0 flow works.

---

## 16. Location Requirements

The Mini App must support:

1. browser geolocation;
2. manual point selection on a Leaflet map.

Rules:

- request location only after explaining why it is needed;
- do not request location immediately on app load;
- show permission-denied recovery;
- show a draggable or selectable marker;
- save the final user-confirmed latitude and longitude;
- prevent ticket submission without a selected point;
- do not pretend that reverse-geocoded addresses are exact;
- coordinates are the source of truth.

Recommended consent message:

> Murojaat joyini aniqlash uchun geolokatsiyangizdan foydalanamiz. Lokatsiya faqat ushbu ticket bilan bog‘lanadi.

Use OpenStreetMap tiles responsibly and preserve attribution.

---

## 17. AI Integration Contract

The AI provider must be accessed through an adapter.

Example interface:

```ts
export interface VisionIncidentAnalyzer {
  analyze(input: {
    imageUrl: string;
    latitude?: number;
    longitude?: number;
    language: "uz" | "ru";
  }): Promise<IncidentAnalysis>;
}
```

### Required structured result

```ts
type IncidentAnalysis = {
  category: TicketCategory;
  categoryLabelUz: string;
  confidence: number;
  severity: TicketSeverity;
  descriptionUz: string;
  departmentCode: string;
  safetyWarning: string | null;
};
```

### Validation

- Validate all provider responses with Zod.
- Clamp or reject confidence outside `0..1`.
- Reject unsupported categories.
- Reject unsupported severity values.
- Do not accept a department code inconsistent with the category mapping without explicit business logic.
- Remove markdown fences before parsing only when safe.
- Attempt at most one structured repair.
- Fall back to manual category selection after repeated failure.
- Never silently submit an invalid AI result.

### Confidence rule

When confidence is lower than `0.55`:

- show that the AI is uncertain;
- require the citizen to confirm or manually select the category;
- preserve the generated description as an editable suggestion.

### Hallucination rules

The AI must not invent:

- exact address;
- cause of damage;
- number of affected citizens;
- legal conclusions;
- responsible person;
- repair cost;
- repair deadline;
- emergency-service action.

Location text must come from map/geocoding data, not image inference.

---

## 18. AI System Prompt

Use a strict prompt equivalent to:

```text
You are a municipal infrastructure incident classification assistant.

Analyze the supplied image and optional location context.

Tasks:
1. Select exactly one category from the allowed category list.
2. Estimate severity as critical, high, medium, or low.
3. Generate a short, factual official description in Uzbek Latin.
4. Select the responsible municipal department from the allowed department list.
5. Return a confidence score between 0 and 1.
6. Do not invent an address, cause, number of affected people, legal conclusion, repair estimate, or technical fact not visible in the image.
7. If the image is unclear or unrelated, use category "other" with low confidence.
8. Return valid JSON only.
```

Keep prompts versioned in source control.

Do not place a large prompt directly inside route handlers.

---

## 19. Core API Contract

The exact route names may follow the existing codebase, but the following capabilities are required.

### Authenticate Telegram user

```text
POST /api/auth/telegram
```

Input:

```json
{
  "initData": "raw Telegram initData"
}
```

### Upload image

```text
POST /api/uploads
```

Input:

- authenticated multipart image

### Analyze report image

```text
POST /api/ai/analyze
```

Input:

```json
{
  "imageUrl": "https://...",
  "latitude": 41.2856,
  "longitude": 69.2044,
  "language": "uz"
}
```

### Create ticket

```text
POST /api/tickets
```

### List current user’s tickets

```text
GET /api/tickets/my
```

### Read ticket

```text
GET /api/tickets/:publicTicketId
```

### Update status

Prefer an internal service called from Telegram callback handlers.

Expose an admin HTTP route only when needed:

```text
PATCH /api/admin/tickets/:publicTicketId/status
```

### Duplicate lookup

Stretch capability:

```text
POST /api/tickets/duplicates
```

Every input must be validated.

Every authenticated ticket query must enforce ownership unless it is an authorized admin operation.

---

## 20. Telegram Bot Requirements

### Commands

Required:

- `/start`
- `/help`

Optional:

- `/myreports`

### `/start`

Must send:

- short product explanation;
- `Open Mahalla Fix` Web App button;
- optional `My Reports` button.

### Admin ticket message

Each created ticket must send:

- photo;
- severity;
- public ticket ID;
- category;
- approximate address if available;
- coordinates;
- responsible department;
- description;
- AI confidence when available;
- map link;
- inline status buttons.

### Callback data

Callback payloads must be:

- short enough for Telegram limits;
- signed or validated against server state;
- based on internal or safely encoded identifiers;
- parsed with strict validation.

Example conceptual format:

```text
ticket_status:<ticketId>:accepted
```

Do not trust the requested status until the backend validates the current ticket state and transition.

### Citizen notifications

Notify the citizen after a successful status change.

Notification must include:

- public ticket ID;
- new status;
- a short human-readable explanation.

Do not send a notification if the status did not actually change.

---

## 21. Mini App UX Rules

The UI must feel like a focused Telegram workflow, not a desktop dashboard.

### Required screens

1. Home
2. Photo upload
3. Location confirmation
4. AI analysis loading
5. Review and edit
6. Ticket created
7. My Reports
8. Ticket detail

### UX requirements

- one dominant action per screen;
- large touch targets;
- no horizontal scrolling;
- no tiny map controls;
- clear back navigation;
- preserve draft data when moving backward;
- show meaningful loading labels;
- disable repeated submit actions;
- explain permission requests before triggering them;
- show retry actions;
- keep Uzbek copy direct and understandable;
- use Telegram theme values when practical;
- test keyboard behavior on mobile;
- avoid modals for the main report flow.

### AI loading copy

Use progressive text such as:

```text
Rasm tahlil qilinmoqda…
Muammo turi aniqlanmoqda…
Rasmiy murojaat tayyorlanmoqda…
```

Never leave a generic spinner without context during a long AI request.

---

## 22. Error Handling

All failure modes must result in a recoverable user state where possible.

### Required cases

- invalid Telegram session;
- image rejected;
- upload failed;
- location denied;
- location unavailable;
- map failed to load;
- AI timeout;
- invalid AI JSON;
- AI confidence too low;
- ticket creation failed;
- admin Telegram send failed;
- repeated status callback;
- citizen notification failed;
- database temporarily unavailable.

### Rules

- do not discard the citizen’s image or description after a recoverable failure;
- do not create duplicate tickets after retries;
- use idempotency for ticket submission;
- return safe user-facing errors;
- log technical details server-side;
- never leak API keys, bot tokens, raw stack traces, or database internals.

Admin notification failure must not necessarily roll back a successfully created ticket. Record the failure and provide a retry path.

---

## 23. Idempotency and Race Conditions

The following actions must be idempotent:

- Telegram authentication retries;
- ticket submission;
- admin status callbacks;
- citizen status notification per status event;
- admin ticket message delivery retry when possible.

Recommended approach:

- frontend-generated idempotency key for ticket creation;
- unique database constraint on the idempotency key per user;
- transactional status update plus event creation;
- notification jobs keyed by status-event ID.

For the 24-hour MVP, in-process retries are acceptable. A queue is not required.

---

## 24. Security Rules

Agents must not:

- place API keys in frontend code;
- commit `.env` files;
- log Telegram bot tokens;
- log raw Telegram `initData`;
- trust frontend user IDs;
- expose exact citizen identity in public channels;
- accept arbitrary remote file URLs without validation;
- allow unsupported file formats;
- interpolate user content into SQL;
- bypass admin checks for demo convenience;
- disable validation in production;
- use wildcard CORS when credentials are enabled;
- expose internal database IDs unnecessarily.

Required:

- `.env.example`;
- secure secrets in deployment settings;
- server-side input validation;
- Telegram authentication validation;
- admin allowlist;
- upload size limits;
- sanitized text output;
- rate limiting on AI and ticket creation routes;
- privacy-aware logs.

---

## 25. Privacy Rules

Mahalla Fix handles location and Telegram identity.

Collect only what is needed.

Do not collect:

- phone number;
- contacts;
- continuous background location;
- unrelated Telegram messages;
- biometric data;
- national ID;
- payment information.

Location must be associated only with a submitted ticket or active draft.

Do not expose a citizen’s Telegram username in the admin channel unless explicitly required.

Do not use citizen images for model training.

For a hackathon demo, make it clear when tickets are test data.

---

## 26. Testing Requirements

### Unit tests

At minimum:

- ticket public ID generation;
- category-to-department mapping;
- AI response schema validation;
- low-confidence fallback;
- valid status transitions;
- invalid status transitions;
- Telegram `initData` validation;
- admin allowlist;
- duplicate callback idempotency.

### Integration tests

At minimum:

- authenticated ticket creation;
- ticket ownership enforcement;
- status update and history creation;
- citizen notification dispatch call;
- AI provider adapter with mocked response;
- upload metadata validation.

### Manual mobile tests

Test on a real Telegram mobile client:

- Mini App opens;
- photo selection works;
- GPS permission granted;
- GPS permission denied;
- manual map selection;
- AI loading;
- AI failure;
- ticket submission;
- admin message;
- every status button;
- citizen notification;
- My Reports refresh;
- narrow Android screen;
- iPhone screen when available.

A desktop browser test alone is insufficient.

---

## 27. Demo Reliability

The live demo must not depend on perfect third-party availability.

Prepare:

- three known test images;
- one pothole case;
- one water-leak case;
- one unclear-image fallback case;
- seeded admin account;
- stable deployed HTTPS URLs;
- bot commands already configured;
- a backup recorded demo;
- optional deterministic mock AI mode for rehearsal only.

Production demo mode must be clearly controlled:

```env
AI_PROVIDER=gemini
AI_MOCK_MODE=false
```

Never silently show mocked AI output as live AI.

If mock mode is used during judging, disclose it.

---

## 28. Performance Targets

Hackathon targets:

- Mini App initial usable render: under 3 seconds on stable mobile internet;
- image upload: under 10 seconds for a typical compressed photo;
- AI analysis: target under 20 seconds;
- ticket creation after confirmation: under 3 seconds;
- status callback response: under 2 seconds;
- citizen notification: under 5 seconds after status update.

Do not block the entire interface during background operations.

Compress large images before AI submission when this can be done without damaging useful visual detail.

---

## 29. Environment Variables

Provide an `.env.example` containing only placeholders.

Expected variables:

```env
NODE_ENV=development

APP_BASE_URL=https://example-miniapp.app
API_BASE_URL=https://example-api.app

TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
TELEGRAM_ADMIN_CHAT_ID=
TELEGRAM_ADMIN_USER_IDS=

MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=mahalla_fix

AI_PROVIDER=gemini
AI_API_KEY=
AI_MODEL=
AI_MOCK_MODE=false

STORAGE_PROVIDER=supabase
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_BUCKET=

SESSION_SECRET=
TELEGRAM_AUTH_MAX_AGE_SECONDS=86400
MAX_UPLOAD_BYTES=10485760
```

Fail fast on missing production secrets.

Do not use insecure default secrets in production.

---

## 30. Coding Standards

### TypeScript

- strict mode enabled;
- no untyped `any` unless justified;
- use shared Zod schemas for network boundaries;
- infer TypeScript types from schemas where practical;
- use exhaustive checks for category, severity, and status values;
- return typed errors.

### React

- keep server state outside deeply nested components;
- avoid giant page components;
- keep the report draft in one coherent state model;
- do not duplicate validation rules from shared schemas;
- prevent double submission;
- support loading and error states explicitly.

### Backend

- route handlers remain thin;
- domain services own business rules;
- repositories own persistence;
- provider adapters own external APIs;
- Telegram bot callbacks call the same services as HTTP routes;
- never duplicate ticket transition logic.

### General

- prefer clarity over cleverness;
- avoid premature abstractions;
- no dead code;
- no commented-out implementations;
- no placeholder buttons in the final demo;
- no fake success states;
- no swallowing exceptions;
- no broad catch blocks without logging and safe handling.

---

## 31. Agent Workflow

Before changing code:

1. Read `AGENTS.md`.
2. Inspect the current repository.
3. Identify the smallest end-to-end slice affected.
4. Check existing shared schemas and tests.
5. State any material assumption.
6. Implement the simplest safe solution.
7. Test the real workflow, not only isolated functions.
8. Report what changed, what was tested, and what remains.

For large tasks, work in vertical slices:

```text
UI → API → database → Telegram → notification → tests
```

Do not build all frontend screens first and postpone backend integration.

---

## 32. Required Completion Report

Every implementation agent must end with:

### Implemented

- exact features completed;
- important files changed;
- database migrations added;
- environment variables added.

### Validation

- commands run;
- tests passed;
- real Telegram flows tested;
- mobile devices or emulators tested.

### Known Limitations

- incomplete requirements;
- mocked integrations;
- unsupported edge cases;
- deployment dependencies.

### Demo Instructions

- bot username;
- command to open the flow;
- admin group behavior;
- required test credentials or admin IDs;
- example image to use.

Do not claim completion when the full flow has not been exercised.

---

## 33. Definition of Done

The hackathon MVP is complete only when all conditions below are true:

- [ ] `/start` returns a working Mini App button.
- [ ] Telegram authentication is validated server-side.
- [ ] A citizen can upload a real image.
- [ ] A citizen can provide GPS or manually select a point.
- [ ] The selected point appears on a map.
- [ ] Vision AI returns validated structured data.
- [ ] Low-confidence AI results require confirmation.
- [ ] The citizen can edit the generated description.
- [ ] The backend creates a unique ticket.
- [ ] The citizen sees the ticket in My Reports.
- [ ] The admin Telegram group receives the ticket.
- [ ] Unauthorized admins cannot update status.
- [ ] Valid inline status buttons update the database.
- [ ] Invalid status transitions are rejected.
- [ ] Repeated callbacks are idempotent.
- [ ] The citizen receives a Telegram status notification.
- [ ] The complete workflow works on a real mobile Telegram client.
- [ ] A backup demo recording exists.
- [ ] No production secret is committed.
- [ ] The project can be started from documented commands.

---

## 34. Final Product Principle

When choosing between two implementations, prefer the one that makes this sentence true in a live demo:

> A citizen took a photo, Mahalla Fix understood the problem, created a structured ticket, sent it to an operator, and notified the citizen when the operator changed its status.

Anything that does not improve this flow is secondary during the 24-hour build.
