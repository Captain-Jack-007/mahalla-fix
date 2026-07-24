# Mahalla Fix

Mahalla Fix is a 24-hour hackathon MVP delivered as one full-stack Next.js App Router application:

```text
One GitHub repository -> one Next.js app -> one Vercel project -> one deployment URL
```

The same deployment serves:

- Telegram Mini App frontend at `/`
- backend API routes under `/api/*`
- Telegram webhook at `/api/telegram/webhook`
- Vision AI integration
- ticket creation, status transitions, and citizen notifications

## Local Setup

```bash
pnpm install
pnpm db:setup
```

For local development and real deployment, use MongoDB:

```env
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster.mongodb.net/YOUR_DATABASE?retryWrites=true&w=majority
# Optional override when the URI does not include a database name.
MONGODB_DB=
```

For local UI rehearsal without real Telegram/AI/storage services:

```bash
ENABLE_DEV_AUTH_MOCK=true AI_MOCK_MODE=true pnpm dev
```

Open `http://localhost:3000`.

## MongoDB Atlas Setup

Use MongoDB Atlas or another managed MongoDB deployment compatible with the official Node.js driver.

1. Create a MongoDB Atlas cluster.
2. Create a database user with read/write access to the Mahalla Fix database.
3. Add Vercel outbound access according to your security policy.
4. Set the connection string. Put the database name in the URI path for shared clusters, or set `MONGODB_DB` as an override:

```env
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/shared_database?retryWrites=true&w=majority
MONGODB_DB=
```

Create required indexes:

```bash
pnpm db:setup
```

Check connectivity:

```bash
pnpm db:check
```

MongoDB stores application metadata and records only. Uploaded images remain in Vercel Blob.

## Vercel Blob Setup

1. Create a separate Public Vercel Blob store named `mahalla-fix-public-images`.
2. Connect that Public Blob store to the Mahalla Fix Vercel project.
3. Use Vercel OIDC authentication for deployed uploads. Do not set `BLOB_READ_WRITE_TOKEN` for the hackathon deployment.
4. Keep uploads server-side through `POST /api/uploads`.
5. Test JPEG, PNG, WebP, oversized, and invalid file uploads.

`BLOB_READ_WRITE_TOKEN` is optional only for legacy or local token-based authentication. The client never receives a Blob token.

## Qwen Vision Setup

1. Create a Qwen / DashScope API key.
2. Set `AI_PROVIDER=qwen`.
3. Set `AI_MODEL=qwen-vl-plus` or the chosen Qwen vision-capable model.
4. Set `AI_API_KEY`.
5. Set `AI_BASE_URL` when using a non-default OpenAI-compatible Qwen endpoint.
6. Keep `AI_MOCK_MODE=false` for production and judging.

The AI route is `POST /api/ai/analyze`, runs on the Node.js runtime, and has a 60 second max duration.
The prompt asks Qwen to return strict JSON and to write the official description in the active citizen language: Uzbek Latin for `uz`, Russian for `ru`.

## Required Production Environment

```env
NEXT_PUBLIC_APP_URL=https://mahalla-fix.vercel.app
TELEGRAM_WEBHOOK_URL=https://mahalla-fix.vercel.app/api/telegram/webhook
TELEGRAM_WEBHOOK_SECRET=

TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
TELEGRAM_ADMIN_CHAT_ID=
TELEGRAM_ADMIN_USER_IDS=
TELEGRAM_AUTH_MAX_AGE_SECONDS=86400

MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster.mongodb.net/YOUR_DATABASE?retryWrites=true&w=majority
MONGODB_DB=

AI_PROVIDER=qwen
AI_API_KEY=
AI_MODEL=qwen-vl-plus
AI_BASE_URL=https://dashscope-intl.aliyuncs.com/compatible-mode/v1
AI_MOCK_MODE=false

SESSION_SECRET=
ENABLE_DEV_AUTH_MOCK=false

STORAGE_PROVIDER=vercel_blob
# Optional legacy/local fallback only. Leave empty on Vercel when using OIDC.
BLOB_READ_WRITE_TOKEN=
MAX_UPLOAD_BYTES=10485760
```

Production must not use local filesystem uploads or relational database fallbacks. Use MongoDB Atlas and Vercel Blob or equivalent persistent object storage.

## Commands

```bash
pnpm dev
pnpm test
pnpm typecheck
pnpm build
npm run build
pnpm db:setup
pnpm db:check
pnpm set:webhook
```

`npm run build` also works because the build script is root-level `next build`.

## Telegram Webhook Setup

After deployment:

```bash
curl --request POST \
  "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  --data-urlencode "url=${TELEGRAM_WEBHOOK_URL}" \
  --data-urlencode "secret_token=${TELEGRAM_WEBHOOK_SECRET}"
```

BotFather Mini App URL:

```text
https://mahalla-fix.vercel.app
```

The bot uses webhook processing only. Do not run `bot.launch()` or long polling in production.

## BotFather Setup

1. Create the bot and store `TELEGRAM_BOT_TOKEN` in Vercel.
2. Set the Mini App URL to `NEXT_PUBLIC_APP_URL`.
3. Store the bot username in `TELEGRAM_BOT_USERNAME`.
4. Do not expose the bot token to frontend code.

## Admin Group Setup

1. Create a private Telegram supergroup for operators.
2. Add the bot to the group.
3. Send a test message or use a trusted ID lookup method to obtain the numeric group chat ID.
4. Set `TELEGRAM_ADMIN_CHAT_ID`.
5. Obtain numeric personal Telegram user IDs for allowed admins.
6. Set `TELEGRAM_ADMIN_USER_IDS` as a comma-separated allowlist.
7. Do not authorize by username or group membership alone.

## Vercel Deployment

1. Create one Vercel project connected to the repository root.
2. Confirm the framework preset is Next.js.
3. Confirm the root directory is the repository root.
4. Set every production environment variable.
5. Run `pnpm db:setup` against the production MongoDB database.
6. Deploy.
7. Run `pnpm set:webhook` with production Telegram env vars.

Smoke test:

```bash
curl -I https://your-domain.vercel.app/
curl -I https://your-domain.vercel.app/report
curl -X POST https://your-domain.vercel.app/api/telegram/webhook
```

The webhook call without the Telegram secret should fail safely.

## Production Checklist

- [ ] One root Next.js app is deployed as one Vercel project.
- [ ] `MONGODB_URI` points to MongoDB Atlas and includes the database name, or `MONGODB_DB` is set.
- [ ] MongoDB indexes are created with `pnpm db:setup`.
- [ ] Public Vercel Blob store `mahalla-fix-public-images` is connected and real image upload works through OIDC.
- [ ] Qwen analyzes real pothole, water-leak, infrastructure-damage, unrelated, and unclear images.
- [ ] `TELEGRAM_WEBHOOK_SECRET` is set and invalid webhook requests are rejected.
- [ ] `/start` returns the Mini App button.
- [ ] Mini App opens inside Telegram mobile.
- [ ] Real Telegram `initData` validates server-side.
- [ ] Ticket creation writes to MongoDB.
- [ ] Admin group receives the ticket with image and valid next-action buttons.
- [ ] Authorized callbacks update status.
- [ ] Unauthorized callbacks are rejected.
- [ ] Repeated callbacks do not duplicate events or notifications.
- [ ] Citizen receives status notifications.
- [ ] My Reports shows the updated status.
- [ ] `pnpm test`, `pnpm typecheck`, `pnpm build`, and `npm run build` pass.
- [ ] No production secret is committed.

## Demo Script

1. In Telegram, send `/start` to the bot.
2. Tap `Mahalla Fix'ni ochish`.
3. Upload or capture an issue photo.
4. Allow GPS or select the map point manually.
5. Review AI category, severity, department, and editable description.
6. Submit the ticket.
7. Show the admin Telegram group message with inline status buttons.
8. Press `Qabul qilish`, `Jarayonda`, and `Hal qilindi`.
9. Show the citizen notification and updated `Mening murojaatlarim`.
# mahalla-fix
