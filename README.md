# Koin

**A voice sales agent that moves vehicle enquiries forward while respecting seller rules.** Koin answers buyer calls, searches dealership inventory, handles bounded negotiations, captures leads and sends vehicle details to WhatsApp without ending the phone call.

## What's included

- Next.js seller workspace with inventory, leads, calls, conversations, negotiation rules, analytics and activity history.
- Fastify API with admin sign-in, Twilio Voice webhooks, Conversation Relay WebSocket, WhatsApp inbound/outbound messaging and status callbacks.
- Gemini sales agent with multi-turn conversation context and a deterministic fallback.
- Server-side negotiation engine. The model never approves offers or sees private seller minimum prices.
- Shared conversation sessions across voice and WhatsApp, with Supabase persistence when configured.
- Browser microphone simulator using Web Speech API where supported. This is a local voice test, not a PSTN call.

## Requirements

- Node.js 22 LTS
- pnpm 9+
- Admin email, password and 32+ character JWT secret
- Gemini API key for model-generated responses
- Supabase project for durable production storage
- Twilio account with Conversation Relay enabled and a WhatsApp sender for real calls and messaging

## Run locally

PowerShell:

    corepack enable
    pnpm install
    Copy-Item .env.example .env
    pnpm dev

Fill KOIN_ADMIN_EMAIL, KOIN_ADMIN_PASSWORD and JWT_SECRET in the API environment before starting. Open http://localhost:3000 and sign in. API health is available at http://localhost:4000/health.

Demo mode defaults to true. Without Supabase, the local server uses seeded in-memory business data and conversation sessions. In demo mode, WhatsApp sends are simulated by default. Set TWILIO_LIVE_SEND=true only when you deliberately want real WhatsApp sends while keeping demo mode enabled; production mode sends live messages. Set GEMINI_API_KEY to use Gemini instead of the deterministic fallback.

## Enable persistent storage

Apply all migrations in order:

1. supabase/migrations/0001_initial.sql
2. supabase/migrations/0002_runtime_state.sql
3. supabase/migrations/0003_lead_conversation_link.sql

Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API server only. When Supabase is configured, inventory, policies, leads and conversation sessions are restored and persisted.

## Connect real Twilio calls

1. Deploy the API to a public HTTPS host with WebSocket support.
2. Set PUBLIC_API_URL and PUBLIC_WS_URL.
3. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER and TWILIO_CONVERSATION_RELAY_ENABLED=true.
4. Enable Conversation Relay and accept the required AI/ML addendum in the Twilio Console.
5. Koin assigns the number's Voice webhook automatically when TWILIO_AUTO_CONFIGURE_NUMBER=true. Set it to false only if you plan to configure the webhook manually.
6. Keep TWILIO_WEBHOOK_VALIDATE=true and test a real inbound call.

The WebSocket endpoint validates Twilio signatures and uses application reconnect to restore the same conversation session after a temporary connection drop.

## Enable WhatsApp

1. Connect an approved Twilio WhatsApp sender or use the Twilio Sandbox.
2. Set TWILIO_WHATSAPP_FROM to the sender in whatsapp:+E164 format.
3. Create and get approval for two Twilio WhatsApp Content templates, then set TWILIO_WHATSAPP_CONTENT_SID (media template) and TWILIO_WHATSAPP_TEXT_CONTENT_SID (text-only fallback), and TWILIO_WHATSAPP_MEDIA_BASE_URL (the shared public HTTPS prefix for vehicle images).
4. For production, create a Twilio Messaging Service, add the WhatsApp sender to its sender pool, and set TWILIO_MESSAGING_SERVICE_SID. Koin configures that service's inbound webhook automatically. For Sandbox testing without templates, configure the inbound webhook manually to POST https://YOUR_API_DOMAIN/twilio/whatsapp/inbound if you want inbound replies.
5. Ensure the recipient has opted in. Sandbox recipients must join the sandbox.

Koin adds the delivery status callback to each outbound message automatically. It sends the selected vehicle's public details and image while keeping the phone call open. Provider callbacks distinguish queued, sent, delivered, read and failed messages.

## Language support

The speech language and provider can be configured in the API environment. Twilio automatic language detection requires Deepgram transcription and ElevenLabs TTS. Support for Nigerian Pidgin, Yoruba, Igbo and Hausa depends on the speech providers enabled on the Twilio account and must be tested with real calls.

## Quality checks

    pnpm typecheck
    pnpm test
    pnpm build

See docs/DEPLOYMENT.md and docs/VOICE_AND_WHATSAPP.md for complete setup.

## Current scope

This runtime is configured for one dealership workspace. It is not yet a multi-tenant SaaS deployment. Production deployment still requires public hosting, applied Supabase migrations, Twilio Conversation Relay enablement and WhatsApp sender onboarding.

## License

MIT. See LICENSE.
