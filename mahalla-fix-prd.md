# Product Requirements Document

## Mahalla Fix — AI-Powered Telegram Civic Issue Dispatcher

**Version:** 1.0
**Build scope:** 24-hour hackathon MVP
**Platform:** Telegram Mini App + Telegram Bot
**Product type:** Smart City / Utilities / Citizen Reporting
**Primary market:** Uzbekistan
**Primary languages:** Uzbek Latin, Russian optional
**Working title:** Mahalla Fix

---

# 1. Product Summary

Mahalla Fix is a Telegram Mini App that allows citizens to report infrastructure and utility problems using a photo and GPS location.

The system analyzes the image with Vision AI, identifies the problem, evaluates its urgency, generates an official complaint description, selects the responsible service, and creates a structured ticket.

The citizen can track the ticket status inside Telegram. Municipal operators receive the ticket through a private Telegram admin channel and can update its status using inline buttons.

The original technical brief requires a 24-hour Telegram Mini App MVP supporting photo upload, GPS, AI classification, structured ticket generation, and administrative status management.

---

# 2. Product Vision

Create the fastest and simplest way for a citizen to report a local infrastructure problem without needing to know:

- which government department is responsible;
- how to write an official complaint;
- where to submit it;
- how to track its resolution.

### Product promise

> Take a photo. Confirm the location. Mahalla Fix handles the rest.

---

# 3. Problem Statement

Citizens regularly encounter problems such as:

- road potholes;
- broken streetlights;
- water leaks;
- gas leaks;
- overflowing garbage;
- damaged public infrastructure.

However, many people do not report these problems because they do not know where or how to submit an official complaint. The technical brief identifies this uncertainty around the responsible authority and reporting procedure as the core user problem.

Municipal services also face several operational problems:

- complaints arrive through different channels;
- reports are often incomplete;
- locations are unclear;
- duplicate complaints are difficult to identify;
- urgent incidents are mixed with low-priority issues;
- citizens cannot easily see whether work has started.

---

# 4. Goals

## 4.1 Hackathon goals

The MVP must demonstrate that a citizen can:

1. open the Mini App from Telegram;
2. upload or take a photo;
3. share their GPS location;
4. receive an AI-generated analysis;
5. review and confirm the report;
6. create a ticket;
7. track its status.

The MVP must demonstrate that an operator can:

1. receive the ticket in a Telegram admin channel;
2. see the photo, map location, category, severity, and description;
3. change the ticket status with one click;
4. notify the citizen automatically.

## 4.2 Product goals

- Reduce report creation time to under two minutes.
- Convert unstructured photos into structured civic tickets.
- Automatically route reports to the correct municipal service.
- Prioritize dangerous issues.
- Reduce duplicate reporting.
- Improve citizen trust through transparent status tracking.

---

# 5. Non-Goals for the 24-Hour MVP

The MVP will not include:

- direct integration with government databases;
- integration with emergency dispatch systems;
- advanced municipal employee authentication;
- payment functionality;
- native iOS or Android apps;
- automatic legal complaint submission;
- large-scale machine-learning model training;
- city-wide analytics infrastructure;
- complex role-based access control;
- public social-media feeds;
- real-time video reporting.

The app will simulate department routing through a private Telegram admin channel.

---

# 6. Target Users

## 6.1 Citizen

A person who sees an infrastructure or utility problem and wants to report it quickly.

### Citizen needs

- simple reporting process;
- minimal typing;
- accurate location;
- understandable ticket status;
- confidence that the report was received.

## 6.2 Municipal operator

An employee or hackathon demo administrator who receives reports and updates their status.

### Operator needs

- structured information;
- clear severity;
- exact location;
- report photo;
- simple status controls;
- duplicate awareness.

## 6.3 Municipal manager — future user

A manager who wants to understand:

- which areas have the most problems;
- which departments resolve tickets fastest;
- how many critical incidents remain open;
- recurring infrastructure issues.

This role is outside the hackathon MVP.

---

# 7. Core User Journey

The required user journey follows the technical brief’s five-stage flow: open Mini App, capture photo and GPS, run AI analysis, confirm information, and create the official ticket.

## Citizen flow

1. User opens the Telegram bot.
2. User taps **“Open Mahalla Fix.”**
3. Mini App displays the home page.
4. User taps **“Report a problem.”**
5. User uploads or captures a photo.
6. App requests GPS access.
7. User confirms or adjusts the location on a map.
8. AI analyzes the photo.
9. App displays:

   - category;
   - severity;
   - responsible service;
   - generated description.

10. User edits the description if necessary.
11. User taps **“Submit report.”**
12. System creates a unique ticket.
13. Ticket is sent to the admin channel.
14. User sees the ticket detail page.
15. User receives Telegram updates when the status changes.

---

# 8. Product Scope

## 8.1 Must-have features

| Feature                            | Priority |
| ---------------------------------- | -------: |
| Telegram bot entry point           |       P0 |
| Telegram Mini App authentication   |       P0 |
| Photo upload                       |       P0 |
| GPS location capture               |       P0 |
| Interactive map and pin adjustment |       P0 |
| Vision AI classification           |       P0 |
| AI-generated official description  |       P0 |
| Ticket creation                    |       P0 |
| Ticket history                     |       P0 |
| Telegram admin channel integration |       P0 |
| Inline status-management buttons   |       P0 |
| Citizen status notifications       |       P0 |
| Severity score                     |       P1 |
| Department routing                 |       P1 |

## 8.2 Stretch features

| Feature                                | Priority |
| -------------------------------------- | -------: |
| Duplicate ticket detection             |       P2 |
| “I also see this problem” confirmation |       P2 |
| Before-and-after evidence              |       P2 |
| Admin map view                         |       P2 |
| Uzbek and Russian language switching   |       P2 |
| Neighborhood statistics                |       P3 |
| Public issue map                       |       P3 |

---

# 9. Functional Requirements

## FR-1: Telegram Bot Entry

The system must provide a Telegram bot with:

- `/start` command;
- welcome message;
- **Open Mahalla Fix** button;
- **My Reports** button;
- basic help command.

### Example welcome message

> Assalomu alaykum! Mahalla Fix orqali yo‘l, yoritish, suv, gaz va boshqa kommunal muammolarni rasm va lokatsiya bilan yuborishingiz mumkin.

### Acceptance criteria

- `/start` returns a welcome message.
- The Mini App button opens inside Telegram.
- Telegram user information is passed securely to the backend.
- The system creates or retrieves the user record.

---

## FR-2: Home Screen

The home screen must contain:

- **Report a problem** primary button;
- **My reports** section;
- current open-ticket count;
- short explanation of the process.

### Recommended interface

```text
Mahalla Fix

Muammoni rasmga oling.
Joylashuvni tasdiqlang.
Biz rasmiy murojaat yaratamiz.

[ Muammo haqida xabar berish ]

Mening murojaatlarim: 3
```

---

## FR-3: Photo Capture and Upload

The citizen must be able to:

- select an image from the gallery;
- capture a photo using Telegram-supported file input;
- preview the image;
- remove and replace the image.

### Constraints

- Supported formats: JPEG, PNG, WebP.
- Maximum file size: 10 MB.
- One primary image per ticket in MVP.
- Image must be uploaded before AI analysis begins.

### Acceptance criteria

- User can upload an image on Telegram mobile.
- A visible preview appears.
- Invalid file types produce an error.
- Oversized images produce a clear error.
- The uploaded image is stored and associated with the draft ticket.

---

## FR-4: GPS and Map

The Mini App must request location permission through the Web Geolocation API.

After receiving coordinates, the system must:

- display the location on a Leaflet/OpenStreetMap map;
- place a draggable marker;
- allow the user to correct the location;
- store latitude and longitude;
- optionally generate an approximate address.

The technical brief explicitly requires automatic GPS identification and a manually adjustable OpenStreetMap/Leaflet map.

### GPS fallback

When location permission fails, the user must be able to:

- select a location manually on the map;
- retry location access;
- continue only after a map point is selected.

### Acceptance criteria

- GPS coordinates appear after permission is granted.
- Marker position can be adjusted.
- Updated coordinates are saved.
- The app does not submit a ticket without a location.
- GPS failure does not block manual location selection.

---

## FR-5: AI Image Analysis

The backend must send the uploaded image to a Vision AI provider.

The AI must return structured JSON.

### Required AI output

```json
{
  "category": "road_pothole",
  "category_label_uz": "Yo‘l chuquri",
  "confidence": 0.92,
  "severity": "high",
  "description_uz": "Avtomobil yo‘lida katta chuqur aniqlangan...",
  "department": "road_maintenance",
  "safety_warning": null
}
```

### Supported categories

| Code                 | Uzbek label                   | Responsible service     |
| -------------------- | ----------------------------- | ----------------------- |
| `road_pothole`       | Yo‘l chuquri                  | Yo‘l ta’mirlash xizmati |
| `broken_streetlight` | Ishlamayotgan ko‘cha chirog‘i | Yoritish xizmati        |
| `water_leak`         | Suv sizib chiqishi            | Suv ta’minoti           |
| `gas_leak`           | Gaz sizib chiqishi            | Gaz xizmati             |
| `waste_overflow`     | Chiqindi muammosi             | Sanitar tozalash        |
| `damaged_sidewalk`   | Yo‘lak shikastlangan          | Obodonlashtirish        |
| `open_manhole`       | Ochiq quduq                   | Kommunal xizmat         |
| `fallen_tree`        | Qulagan daraxt                | Obodonlashtirish        |
| `other`              | Boshqa muammo                 | Umumiy dispetcher       |

### Acceptance criteria

- AI response follows the schema.
- Invalid AI responses are rejected or repaired.
- User sees a loading state during analysis.
- AI failure does not delete the draft.
- User may manually select a category if AI fails.
- AI-generated description remains editable.

---

## FR-6: Severity Assessment

The system must assign one of four severity levels.

| Severity | Meaning                                          | Example                            |
| -------- | ------------------------------------------------ | ---------------------------------- |
| Critical | Immediate danger to life or major infrastructure | Gas leak, exposed electrical cable |
| High     | Serious safety or service disruption             | Large pothole, major water leak    |
| Medium   | Important but not immediately dangerous          | Broken streetlight                 |
| Low      | Cosmetic or minor local issue                    | Small waste accumulation           |

### Safety behavior

For potentially dangerous reports, the UI must show:

> Favqulodda xavf mavjud bo‘lsa, tegishli tezkor xizmatga darhol qo‘ng‘iroq qiling. Mahalla Fix favqulodda xizmat o‘rnini bosmaydi.

The MVP must not claim to contact emergency services automatically.

---

## FR-7: Department Routing

The system must map each category to a responsible service.

Routing may be implemented through:

- a static configuration file;
- a database table;
- a category-to-department mapping object.

### Example configuration

```json
{
  "road_pothole": {
    "department": "Yo‘l ta’mirlash xizmati",
    "admin_chat_id": "-1001234567890"
  },
  "water_leak": {
    "department": "Suv ta’minoti",
    "admin_chat_id": "-1001234567890"
  }
}
```

For the hackathon, all categories may route to one shared admin channel while still displaying the selected department.

---

## FR-8: Review and Confirmation

Before submission, the user must see:

- uploaded photo;
- category;
- severity;
- responsible service;
- generated description;
- map and approximate address;
- edit controls.

### User-editable fields

- category;
- description;
- map pin.

### System-controlled fields

- Telegram user ID;
- ticket ID;
- creation timestamp;
- initial status;
- AI confidence.

### Acceptance criteria

- No ticket is created until the user confirms.
- Description can be edited.
- User can go back without losing the draft.
- User sees a clear submission button.

---

## FR-9: Ticket Creation

When the user submits the report, the backend must create a unique ticket.

### Ticket ID format

```text
MF-2026-000123
```

### Required ticket fields

- ticket ID;
- Telegram user ID;
- image URL or storage reference;
- latitude;
- longitude;
- approximate address;
- category;
- severity;
- responsible department;
- description;
- AI confidence;
- status;
- created timestamp;
- updated timestamp.

### Initial status

`submitted`

### Ticket confirmation

```text
Murojaatingiz qabul qilindi.

Ticket: MF-2026-000123
Holati: Yuborildi
Mas’ul xizmat: Yo‘l ta’mirlash xizmati
```

The technical brief requires a unique ticket ID, photo, geolocation, and date to be combined into a structured official report.

---

## FR-10: Ticket Statuses

The MVP must support the following statuses:

| Internal code | Citizen label |
| ------------- | ------------- |
| `submitted`   | Yuborildi     |
| `accepted`    | Qabul qilindi |
| `in_progress` | Jarayonda     |
| `resolved`    | Hal qilindi   |
| `rejected`    | Rad etildi    |

### Status transition rules

```text
submitted → accepted
submitted → rejected
accepted → in_progress
accepted → resolved
in_progress → resolved
```

Status transitions must be recorded in a history table.

---

## FR-11: My Reports

The citizen must be able to see all tickets associated with their Telegram user ID.

Each list item must show:

- ticket ID;
- category;
- status;
- creation date;
- severity;
- thumbnail.

The ticket detail screen must show:

- full image;
- description;
- map;
- department;
- current status;
- status history.

The original requirements include real-time tracking across submitted, in-progress, and resolved states.

---

## FR-12: Telegram Admin Channel

After ticket creation, the bot must send a structured message to a private Telegram channel or group.

### Admin ticket message

```text
🔴 YUQORI XAVF

Ticket: MF-2026-000123
Kategoriya: Yo‘l chuquri
Manzil: Chilonzor tumani
Mas’ul xizmat: Yo‘l ta’mirlash xizmati
AI ishonchliligi: 92%

Tavsif:
Avtomobil yo‘lida katta chuqur aniqlangan...

Koordinata:
41.2856, 69.2044
```

The message must include:

- ticket image;
- map link;
- ticket details;
- inline status buttons.

### Inline buttons

```text
[ Qabul qilish ]
[ Jarayonda ]
[ Hal qilindi ]
[ Rad etish ]
```

The brief permits either an admin dashboard or a Telegram channel and requires one-click status management.

---

## FR-13: Citizen Notifications

When an operator changes the status, the bot must notify the ticket owner.

### Example

```text
✅ Murojaatingiz yangilandi

Ticket: MF-2026-000123
Yangi holat: Jarayonda

Mas’ul xizmat murojaat bo‘yicha ish boshladi.
```

### Acceptance criteria

- Citizen receives a Telegram message after each status change.
- Ticket page displays the same status.
- Duplicate callback actions do not create duplicate status events.

---

## FR-14: Duplicate Detection

Duplicate detection is a stretch feature but should be supported by the architecture.

A new report is considered a possible duplicate when:

- category is the same;
- the original ticket is unresolved;
- distance is within 100 meters;
- ticket was created within the last 30 days.

### Duplicate result

The app may show:

> Shu hududda o‘xshash murojaat mavjud. Yangi murojaat yaratish o‘rniga uni tasdiqlashingiz mumkin.

Buttons:

- **Existing reportni tasdiqlash**
- **Baribir yangi ticket yaratish**

### Simplified distance calculation

Use the Haversine formula or database geographic functions.

---

## FR-15: Before-and-After Evidence

For resolved tickets, an administrator may upload a resolution photo.

The citizen ticket detail screen should show:

- original photo;
- resolution photo;
- completion date.

This is a stretch feature and may be mocked during the hackathon demonstration.

---

# 10. UX Requirements

## 10.1 Design principles

- Telegram-native feeling.
- One primary action per screen.
- Minimal text entry.
- Large touch targets.
- Clear progress indicators.
- Uzbek-first terminology.
- Strong visual distinction between severity levels.
- No bureaucratic language in navigation.

## 10.2 Recommended screen sequence

```text
Home
  ↓
Upload Photo
  ↓
Confirm Location
  ↓
AI Analysis
  ↓
Review Report
  ↓
Ticket Created
  ↓
Ticket Details
```

## 10.3 Loading states

The app must display progress while AI is running:

```text
Rasm tahlil qilinmoqda...
Muammo turi aniqlanmoqda...
Rasmiy murojaat tayyorlanmoqda...
```

The interface must not appear frozen.

## 10.4 Error states

Required error messages:

- Image upload failed.
- Location permission denied.
- AI analysis failed.
- Network unavailable.
- Ticket submission failed.
- Telegram session invalid.

Each error should offer a retry action where appropriate.

---

# 11. Data Model

## 11.1 User

```ts
type User = {
  id: string;
  telegramUserId: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
  createdAt: string;
  updatedAt: string;
};
```

## 11.2 Ticket

```ts
type Ticket = {
  id: string;
  publicTicketId: string;
  userId: string;

  imageUrl: string;
  resolutionImageUrl?: string;

  latitude: number;
  longitude: number;
  address?: string;

  category: TicketCategory;
  severity: TicketSeverity;
  department: string;

  description: string;
  aiDescription?: string;
  aiConfidence?: number;

  status: TicketStatus;

  duplicateOfTicketId?: string;
  confirmationCount: number;

  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
};
```

## 11.3 Status event

```ts
type TicketStatusEvent = {
  id: string;
  ticketId: string;
  previousStatus?: TicketStatus;
  newStatus: TicketStatus;
  changedBy: 'citizen' | 'admin' | 'system';
  telegramAdminUserId?: string;
  createdAt: string;
};
```

## 11.4 Department

```ts
type Department = {
  id: string;
  code: string;
  nameUz: string;
  nameRu?: string;
  adminChatId?: string;
  isActive: boolean;
};
```

---

# 12. API Requirements

## Authentication

### `POST /api/auth/telegram`

Validates Telegram Mini App `initData`.

Response:

```json
{
  "token": "session-token",
  "user": {
    "id": "usr_123",
    "telegramUserId": "123456789"
  }
}
```

## Upload image

### `POST /api/uploads`

Input: multipart image.

Response:

```json
{
  "imageUrl": "https://storage.example/report.jpg"
}
```

## Analyze image

### `POST /api/ai/analyze`

```json
{
  "imageUrl": "https://storage.example/report.jpg",
  "latitude": 41.2856,
  "longitude": 69.2044,
  "language": "uz"
}
```

## Create ticket

### `POST /api/tickets`

```json
{
  "imageUrl": "...",
  "latitude": 41.2856,
  "longitude": 69.2044,
  "category": "road_pothole",
  "severity": "high",
  "department": "road_maintenance",
  "description": "..."
}
```

## Get my tickets

### `GET /api/tickets/my`

## Get ticket

### `GET /api/tickets/:ticketId`

## Update ticket status

### `PATCH /api/admin/tickets/:ticketId/status`

```json
{
  "status": "in_progress"
}
```

## Find possible duplicates

### `POST /api/tickets/duplicates`

```json
{
  "category": "road_pothole",
  "latitude": 41.2856,
  "longitude": 69.2044
}
```

---

# 13. AI Requirements

## 13.1 AI role

The AI acts as a municipal incident classification assistant.

It must:

- identify visible infrastructure problems;
- avoid inventing details not visible in the image;
- classify into the supported categories;
- estimate severity;
- produce a concise official description;
- suggest the responsible department;
- return valid JSON only.

## 13.2 AI system prompt

```text
You are a municipal infrastructure incident classification assistant.

Analyze the supplied image and optional location context.

Your tasks:
1. Select exactly one category from the allowed category list.
2. Estimate severity: critical, high, medium, or low.
3. Generate a short, factual official description in Uzbek Latin.
4. Select the responsible municipal department.
5. Return a confidence score between 0 and 1.
6. Do not invent an address, cause, number of affected people, or technical facts not visible in the image.
7. If the image is unclear or unrelated, use category "other" and low confidence.
8. Return valid JSON only.
```

## 13.3 AI fallback behavior

When:

- confidence is below `0.55`;
- the response is invalid;
- no clear problem is visible;

the app must ask the citizen to select the category manually.

---

# 14. Recommended Technical Architecture

The deployed MVP uses React/Tailwind for the frontend, Next.js Route Handlers for backend APIs, Vision AI, Leaflet/OpenStreetMap, and MongoDB Atlas for persistence.

## Recommended hackathon stack

### Frontend

- React
- Next.js App Router
- TypeScript
- Tailwind CSS
- Telegram Mini Apps SDK
- Leaflet
- OpenStreetMap

### Backend

- Node.js
- Next.js Route Handlers
- Telegram Bot API webhook route
- Zod for schema validation

### Database

Current project choice:

- MongoDB Atlas with the official MongoDB Node.js driver.

### Image storage

- Vercel Blob.

### AI

- Gemini Vision; or
- OpenAI Vision.

### Deployment

- Frontend: Vercel
- Backend: Railway, Render, Fly.io, or DigitalOcean
- Database: Supabase

---

# 15. Security and Privacy

The MVP must:

- validate Telegram `initData`;
- reject forged Telegram identities;
- restrict admin callbacks to approved administrators;
- store only necessary user information;
- not expose exact citizen identity in the admin channel;
- avoid placing AI API keys in frontend code;
- validate uploaded file types;
- enforce file-size limits;
- sanitize all user-edited descriptions;
- avoid logging full Telegram authentication payloads.

### Location consent

Before requesting location:

> Murojaat joyini aniqlash uchun geolokatsiyangizdan foydalanamiz. Lokatsiya faqat ushbu ticket bilan bog‘lanadi.

---

# 16. Non-Functional Requirements

| Requirement           | MVP target                                  |
| --------------------- | ------------------------------------------- |
| Mini App initial load | Under 3 seconds on stable mobile internet   |
| Image upload          | Under 10 seconds for a compressed image     |
| AI analysis           | Target under 20 seconds                     |
| Ticket creation       | Under 3 seconds after confirmation          |
| Mobile support        | Telegram on Android and iOS                 |
| Availability          | Stable during judging and demo              |
| Accessibility         | Large buttons and readable labels           |
| Language              | Uzbek Latin required                        |
| Error recovery        | Draft preserved during retry where possible |

---

# 17. Analytics Events

The MVP should record:

- `mini_app_opened`
- `report_started`
- `photo_uploaded`
- `location_received`
- `location_manually_selected`
- `ai_analysis_started`
- `ai_analysis_completed`
- `ai_analysis_failed`
- `ticket_submitted`
- `ticket_status_changed`
- `duplicate_detected`
- `existing_ticket_confirmed`

Minimum hackathon metrics:

- number of created tickets;
- average report completion time;
- category distribution;
- number of resolved tickets.

---

# 18. Definition of Done

The MVP is considered complete when:

1. A user can open the Mini App from Telegram.
2. A user can upload a real photo.
3. The app can retrieve or manually select GPS coordinates.
4. The map displays the selected location.
5. Vision AI returns a category and description.
6. The user can review and edit the result.
7. The system creates a unique ticket.
8. The ticket appears in the Telegram admin channel.
9. An administrator can update the ticket status.
10. The user receives the status update.
11. The user can view the ticket in **My Reports**.
12. The complete scenario works on a real mobile Telegram client.

These requirements align with the technical brief’s expected deliverables: a working Mini App, AI analysis, structured ticket generation, and an administrative view for location and status management.

---

# 19. 24-Hour Execution Plan

## Hours 0–2: Foundation

- Create Telegram bot.
- Configure Mini App URL.
- Initialize frontend and backend.
- Define database schema.
- Configure deployment environments.

## Hours 2–6: Citizen reporting flow

- Build home page.
- Implement photo upload.
- Implement geolocation.
- Add Leaflet map and draggable marker.

## Hours 6–10: AI pipeline

- Connect Vision API.
- Validate structured JSON.
- Add category, severity, and department mapping.
- Build AI result screen.

## Hours 10–14: Ticket system

- Create ticket API.
- Generate public ticket IDs.
- Build My Reports.
- Build ticket detail screen.

## Hours 14–17: Telegram administration

- Send ticket to admin channel.
- Add inline buttons.
- Implement callback handlers.
- Notify the citizen after status changes.

## Hours 17–20: Quality and stretch features

- Add duplicate detection.
- Add safety warnings.
- Improve loading and error states.
- Polish responsive UI.

## Hours 20–22: Testing

Test:

- Android Telegram;
- iOS Telegram if available;
- location permission denial;
- unclear image;
- AI timeout;
- duplicate button clicks;
- status notifications.

## Hours 22–24: Demo preparation

- Seed three realistic tickets.
- Prepare one critical issue.
- Prepare one duplicate issue.
- Record a backup demo video.
- Rehearse a three-minute pitch.

---

# 20. Hackathon Demo Script

## Scenario 1: Citizen report

1. Open the bot.
2. Launch Mahalla Fix.
3. Upload a pothole photo.
4. Confirm the GPS location.
5. Show AI classification:

   - Yo‘l chuquri;
   - High severity;
   - Yo‘l ta’mirlash xizmati.

6. Submit the ticket.
7. Show the generated ticket ID.

## Scenario 2: Operator action

1. Open the Telegram admin channel.
2. Show the structured ticket.
3. Tap **Qabul qilish**.
4. Tap **Jarayonda**.
5. Return to the citizen chat.
6. Show the automatic status notification.

## Scenario 3: Product differentiation

Demonstrate one of:

- duplicate detection;
- critical danger prioritization;
- before-and-after resolution evidence.

---

# 21. Core Product Differentiator

Mahalla Fix is not merely a complaint form.

Its differentiation is the conversion of an unstructured citizen report into an operational municipal workflow:

```text
Photo + GPS
      ↓
AI classification
      ↓
Severity assessment
      ↓
Department routing
      ↓
Structured ticket
      ↓
Operator action
      ↓
Citizen notification
```

The strongest hackathon positioning is:

> **Mahalla Fix is an AI dispatcher between citizens and municipal services. It does not only collect complaints—it understands, prioritizes, structures, and routes them.**
