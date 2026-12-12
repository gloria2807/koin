# Koin

**A voice sales agent that can move a deal forward, within the seller's rules.** Koin answers buyer calls, searches real dealership inventory, handles bounded negotiations, captures leads and can send vehicle details to WhatsApp while the phone call continues.

## What's included

- `apps/web`: Next.js seller command center with overview, inventory, negotiation policies, leads, calls, activity and agent configuration.
- `apps/api`: Fastify API, Twilio Voice webhooks, Conversation Relay WebSocket endpoint, Gemini agent adapter, deterministic negotiation engine and WhatsApp media messaging.
- `packages/contracts`: shared Zod schemas and domain types.
- `packages/negotiation`: deterministic offer evaluation. The model never decides whether an offer is financially authorized.
- `packages/agent-core`: tool-oriented sales agent with a safe deterministic fallback.
- `packages/channel-orchestrator`: shared conversation context and channel handoff.
- `packages/database`: Supabase client and typed repository boundary.
- `supabase/migrations`: PostgreSQL schema, constraints, indexes and RLS policies.
- `docs`: architecture, security, voice, WhatsApp, deployment and demo runbook.

## Requirements

- Node.js 20.11+ (22 LTS recommended)
- pnpm 9+
- Optional: Twilio account with a voice-capable number and Conversation Relay enabled; Gemini API key; Twilio WhatsApp sender or Sandbox; Supabase project.

## Run locally

```bash
corepack enable
pnpm install
cp .env.example .env  # PowerShell: Copy-Item .env.example .env
pnpm dev
```

Open the web app at `http://localhost:3000` and API health at `http://localhost:4000/health`. The app starts in **demo mode** with seeded dealership data. No external credentials are needed for the dashboard, inventory, leads, negotiation simulator or local demo call flow.

The web app uses `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:4000`). If you want to set it explicitly, add it to `.env`.

## Enable Gemini

Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL`. The agent uses Gemini for natural language understanding and response generation. Tool execution and offer approval remain deterministic server-side operations. Without a key, Koin uses a safe demo response engine.

## Connect Twilio Voice

1. Ensure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER` are set.
2. Deploy the API to a public HTTPS host with WebSocket support.
3. Set the Twilio number's incoming Voice webhook to `POST https://YOUR_API_DOMAIN/twilio/voice`.
4. Set `TWILIO_CONVERSATION_RELAY_ENABLED=true` and configure Conversation Relay for the account.
5. The webhook returns TwiML that connects the call to `wss://YOUR_API_DOMAIN/twilio/relay`.
6. Set `TWILIO_WEBHOOK_VALIDATE=true` in production. Twilio signature validation requires the exact public URL and auth token.

The Conversation Relay protocol can evolve. The adapter handles the documented setup/prompt/interrupt/DTMF event pattern and emits text tokens through the WebSocket. Validate against your account's current Twilio Console and docs before a live judging call.

## Enable WhatsApp

Set `TWILIO_STATUS_CALLBACK_URL` to `https://YOUR_API_DOMAIN/twilio/whatsapp/status` if you want provider delivery callbacks. Set `TWILIO_WHATSAPP_FROM` to your approved sender (or `whatsapp:+14155238886` for the Twilio Sandbox). The buyer must have opted in. Sandbox recipients must join your sandbox first. Koin asks for/validates the buyer's WhatsApp number instead of assuming the caller ID is WhatsApp-enabled. Set up your WhatsApp sender and templates as required by Meta/Twilio before production use.

During a call, the agent can invoke `send_inventory_to_whatsapp`. This sends the selected vehicle's approved image and details through Twilio's Messages API, associates the delivery with the same conversation ID, and lets the call continue. The app records queued/sent/failed status; final delivery/read receipts depend on the messaging callback configuration.

## Deployment

A starter Render API service definition is included in `render.yaml`. Configure its secret environment variables in the Render dashboard. The Next.js web app can be deployed separately; set `NEXT_PUBLIC_API_URL` to the API origin. For Windows-specific commands, see `docs/LOCAL_SETUP_WINDOWS.md`.

## Supabase

Apply `supabase/migrations/0001_initial.sql` to a Supabase project. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the API server only. The current API includes a seeded in-memory repository for local development and hackathon demo resilience; the Supabase schema and adapter boundary are supplied for production persistence. Do not expose the service role key to the browser.

## Quality checks

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Security notes

- Never commit `.env` or share Twilio Auth Tokens / Supabase service-role keys.
- Keep seller reservation prices server-side. The browser and language model never receive them.
- Validate Twilio signatures in production and use HTTPS/WSS.
- Require buyer consent before WhatsApp messages; do not assume caller ID equals WhatsApp identity.
- Treat AI output as untrusted. All inventory reads and business actions pass through validated server tools.
- Add real seller authentication, tenant isolation and operational alerting before onboarding external dealerships. The included demo workspace is intentionally seeded and is not a production identity provider.

## License

MIT. See `LICENSE`.
