# Security and trust boundaries

- **Price confidentiality:** `minimumPrice` exists only in server-side policy data. Public inventory serialization strips it. The LLM context contains public asking prices only. The negotiation service is the only component that reads the floor.
- **Tool authorization:** all state-changing actions use validated API schemas. Do not let model-generated JSON call arbitrary URLs or SQL.
- **WhatsApp consent:** caller ID is not proof of WhatsApp identity. Collect/confirm the destination and consent before sending. Store consent timestamp and message purpose in persistent storage.
- **Provider webhooks:** enable Twilio signature validation in production and use the exact externally visible HTTPS URL. Terminate TLS at a trusted proxy and configure forwarded host/proto carefully.
- **Secrets:** Twilio Auth Token, Gemini API key and Supabase service-role key are server-only. Rotate any credential that has been exposed.
- **Tenant isolation:** use authenticated profiles and dealership-scoped RLS for every production query. Demo routes and seeded data are not suitable for public multi-tenant access.
- **Prompt injection:** customer text and inventory descriptions are untrusted input. The model cannot override system policy or access secrets.
- **Auditability:** persist offer amounts, decisions, policy version, message SID, consent and human escalations.
