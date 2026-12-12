# Architecture

## Runtime boundaries

- Web is a seller-facing client. It holds only a short-lived dashboard bearer token and never holds Twilio or Supabase service credentials.
- API owns business decisions, provider credentials, inventory access, dashboard authorization and conversation state.
- Agent core interprets buyer requests and generates language. It is not trusted to authorize actions.
- Negotiation is deterministic. Private minimums are never passed to the model or public inventory responses.
- Channel orchestrator binds voice and WhatsApp actions to one conversation ID and persists the session transcript.
- Supabase stores the current single-dealership business snapshot and conversation sessions. RLS is enabled and only the API service-role key can access runtime state tables.

## Request flow

1. Twilio sends an inbound voice webhook to /twilio/voice.
2. API validates the Twilio signature and returns Conversation Relay TwiML.
3. Conversation Relay connects to /twilio/relay over WSS and sends a signed setup event with the conversation reference.
4. Complete speech turns enter the agent with the recent transcript and selected vehicle context.
5. The API executes inventory lookups and deterministic offer decisions, records inspection requests and flags offers that require seller review.
6. If a buyer requests WhatsApp, Koin collects the destination and explicit consent.
7. Messaging sends approved vehicle details/media, stores the provider SID and records subsequent delivery callbacks.
8. The voice WebSocket remains open. Inbound WhatsApp replies are attached to the same conversation where the destination matches.

## Persistence and runtime modes

- Demo mode can run with seeded in-memory data. When Supabase credentials are configured, the API persists the business snapshot and conversation sessions.
- Production mode requires Supabase, Gemini, Twilio Voice/WhatsApp configuration, public HTTPS/WSS endpoints, admin credentials and webhook signature validation.
- Apply all migrations in supabase/migrations before starting with DEMO_MODE=false.

This deployment is currently designed for one dealership workspace. Multi-tenant dealership isolation, a transactional outbox for retryable messaging, and production-grade operator escalation workflows remain future work.