# Deployment

## 1. Deploy the API and web app

- Deploy apps/api to a Node.js 22 host that supports HTTPS and WebSockets.
- Deploy apps/web to a Next.js-compatible host.
- Set NEXT_PUBLIC_API_URL to the API's HTTPS origin and WEB_ORIGIN to the web app origin.
- Set PUBLIC_API_URL and PUBLIC_WS_URL to the externally reachable API HTTPS and WSS URLs. Do not use localhost for Twilio webhooks.

## 2. Configure environment variables

Copy .env.example to .env for local use, or set the same values as server-side environment variables in the deployment host.

Required dashboard security:
- KOIN_ADMIN_EMAIL
- KOIN_ADMIN_PASSWORD
- JWT_SECRET with at least 32 characters

Required AI:
- GEMINI_API_KEY

Required persistence:
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY (API only; never expose it to the browser)

Required live voice and WhatsApp:
- TWILIO_ACCOUNT_SID
- TWILIO_AUTH_TOKEN
- TWILIO_PHONE_NUMBER
- TWILIO_AUTO_CONFIGURE_NUMBER=true (automatically assigns the Voice webhook)
- TWILIO_CONVERSATION_RELAY_ENABLED=true
- TWILIO_WHATSAPP_FROM
- TWILIO_MESSAGING_SERVICE_SID (required for production Content templates)
- TWILIO_WHATSAPP_CONTENT_SID (approved media template)
- TWILIO_WHATSAPP_TEXT_CONTENT_SID (approved text template)
- TWILIO_WHATSAPP_MEDIA_BASE_URL (public HTTPS prefix for inventory images)
- PUBLIC_API_URL=https://...
- PUBLIC_WS_URL=wss://...
- TWILIO_WEBHOOK_VALIDATE=true

Set DEMO_MODE=false only after the required services and provider setup are complete. Production startup fails fast when required integrations are missing. Demo mode can run with seeded in-memory data and simulates WhatsApp sends by default. Set TWILIO_LIVE_SEND=true only when intentionally testing real message delivery in demo mode.

## 3. Initialize Supabase

Apply every migration in order:
1. supabase/migrations/0001_initial.sql
2. supabase/migrations/0002_runtime_state.sql
3. supabase/migrations/0003_lead_conversation_link.sql

The current single-dealership runtime persists inventory, policies and leads in koin_state, and conversation transcripts/session state in koin_conversations. These tables have RLS enabled and no public policies; the API accesses them using the service-role key. Do not use the service-role key in frontend code. This is not yet a multi-tenant dealership product.

## 4. Configure Twilio Voice

1. Enable Conversation Relay and accept the required AI/ML addendum in Twilio.
2. With TWILIO_AUTO_CONFIGURE_NUMBER=true and TWILIO_PHONE_NUMBER set, Koin assigns the incoming Voice webhook to POST https://YOUR_API_DOMAIN/twilio/voice at API startup. If you set auto-configuration to false, configure both the incoming Voice webhook POST https://YOUR_API_DOMAIN/twilio/voice and the call status callback POST https://YOUR_API_DOMAIN/twilio/voice/status manually.
3. Keep request signature validation enabled.
4. Confirm the WebSocket URL wss://YOUR_API_DOMAIN/twilio/relay is publicly reachable.
5. Place a real test call and verify setup, prompt, interrupt and reconnect events.

The Conversation Relay WebSocket endpoint validates Twilio's X-Twilio-Signature header. The public URL configured in PUBLIC_WS_URL must match the externally visible URL Twilio calls.

## 5. Configure Twilio WhatsApp

1. Connect an approved Twilio WhatsApp sender, or use the Twilio Sandbox for testing.
2. Set TWILIO_WHATSAPP_FROM to the sender in whatsapp:+E164 format.
3. Create and get approval for the media and text Content templates described in docs/VOICE_AND_WHATSAPP.md, then set TWILIO_WHATSAPP_CONTENT_SID and TWILIO_WHATSAPP_TEXT_CONTENT_SID.
4. Create a Twilio Messaging Service, add the WhatsApp sender to its sender pool, and set TWILIO_MESSAGING_SERVICE_SID. Koin configures that service's inbound webhook automatically. This is required for production Content template delivery.
5. Ensure recipients have opted in. Sandbox recipients must join the sandbox.

Koin attaches the delivery status callback to each outbound message. The API stores provider message SIDs and callback statuses. A queued or sent message is not the same as a delivered or read message.

## 6. Verify

Run:
    pnpm typecheck
    pnpm test
    pnpm build

Then test:
- Dashboard login and sign-out.
- Inventory create/update and policy validation.
- Multi-turn context in the browser microphone simulator.
- A real inbound phone call through Conversation Relay.
- WhatsApp number collection, consent denial and consent approval.
- WhatsApp media send while the call stays active.
- WhatsApp inbound reply linked to the same conversation.
- Delivery callbacks, invalid number, unavailable inventory and provider failure.
- Offer accept, counter, reject and human escalation.
- Inspection request capture and seller confirmation/decline from the conversation record.

Credentials alone are not sufficient: the API and web app must be deployed, Supabase migrations applied, Twilio webhooks assigned, Conversation Relay enabled, and the WhatsApp sender onboarded.