# Security and trust boundaries

- **Dashboard access:** the seller API uses a signed 12-hour HMAC bearer token. Configure KOIN_ADMIN_EMAIL, KOIN_ADMIN_PASSWORD and a JWT_SECRET of at least 32 characters. The browser stores the token in session storage and sends it only as an Authorization header.
- **Price confidentiality:** minimumPrice is server-side policy data. Public inventory serialization strips it. The language model receives public asking prices only. The deterministic negotiation service is the only component that reads the private floor.
- **Tool authorization:** all state-changing actions use validated API schemas. The model cannot call arbitrary URLs or SQL, change seller policy, or approve its own exceptions.
- **WhatsApp consent:** caller ID is not proof of WhatsApp identity. Collect the WhatsApp destination and explicit consent before sending. Store the destination, provider SID, consent state and message statuses in the conversation session.
- **Provider webhooks:** Twilio HTTP webhooks and Conversation Relay WebSocket handshakes validate X-Twilio-Signature by default. Use the exact externally visible HTTPS/WSS URLs and do not disable validation in production.
- **Secrets:** Twilio Auth Token, Gemini API key and Supabase service-role key are server-only. Never commit .env or expose these values to the browser. Rotate any credential that has been exposed.
- **Persistence:** Supabase runtime state tables have RLS enabled and no public policies. The API uses service-role access. Protect the API host and service-role key.
- **Tenant isolation:** this branch implements a single-dealership runtime state. It is not a multi-tenant SaaS deployment. Add dealership-scoped authenticated data access before onboarding multiple dealerships.
- **Prompt injection:** buyer messages and inventory descriptions are untrusted input. The model cannot override seller rules or access secrets.
- **Auditability:** conversation messages, system negotiation decisions, WhatsApp message SIDs and delivery status updates are persisted against a shared conversation ID.