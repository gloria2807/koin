# Deployment checklist

- [ ] Deploy `apps/api` to a Node host that supports HTTPS and WebSockets.
- [ ] Deploy `apps/web` to a Next.js host; set `NEXT_PUBLIC_API_URL` to API origin.
- [ ] Set production environment variables; use a strong `JWT_SECRET` even when adding auth later.
- [ ] Set `DEMO_MODE=false`; enable Twilio signature validation.
- [ ] Apply Supabase migration and replace in-memory data services with tenant-scoped persistence before production customers.
- [ ] Configure Twilio incoming Voice webhook to `/twilio/voice`.
- [ ] Test Conversation Relay WebSocket handshake and turn events from a real call.
- [ ] Configure WhatsApp sender, opt-in and message status callback.
- [ ] Test consent denial, wrong number, media failure, unavailable vehicle, below-floor offer and human escalation.
- [ ] Monitor balance and usage. Disable auto-recharge unless explicitly approved.
