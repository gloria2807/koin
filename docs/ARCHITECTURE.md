# Architecture

## Runtime boundaries

- Web is a seller-facing client. It calls the API and never holds Twilio or Supabase service credentials.
- API owns all business decisions, provider credentials, inventory access and conversation state.
- Agent core interprets requests and generates language. It is not trusted to authorize actions.
- Negotiation is a pure deterministic package. Private minimums are never passed to the model or public API.
- Channel orchestrator binds voice and WhatsApp actions to one conversation ID.
- Database schema is tenant-scoped by dealership and protected by RLS.

## Request flow

1. Twilio sends an inbound voice webhook.
2. API validates the signature and returns Conversation Relay TwiML.
3. Conversation Relay connects to `/twilio/relay` over WSS.
4. Speech events enter the agent. Inventory and negotiation tools execute on the API.
5. If a buyer requests details over WhatsApp, Koin confirms the WhatsApp destination and consent.
6. Messaging service sends approved vehicle details/media and records the provider SID/status against the active conversation.
7. Voice remains connected; the agent continues with the same context.

## Production evolution

Replace the in-memory demo repositories with Supabase repositories, add authenticated tenant resolution to every route, persist call sessions and message events, and use a queue/outbox for retryable messaging. The schema and service boundaries are already laid out for this transition.
