# Voice and WhatsApp

## Live phone calls

1. Deploy the Fastify API to a public host that supports HTTPS and WebSockets.
2. Set PUBLIC_API_URL=https://api.example.com and PUBLIC_WS_URL=wss://api.example.com.
3. Set TWILIO_PHONE_NUMBER to the E.164 number in your Twilio account. Koin configures its incoming Voice webhook to POST https://api.example.com/twilio/voice on startup when TWILIO_AUTO_CONFIGURE_NUMBER=true.
4. Enable Conversation Relay for the Twilio account and accept Twilio's required AI/ML addendum.
5. Set TWILIO_CONVERSATION_RELAY_ENABLED=true, TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.
6. Keep TWILIO_WEBHOOK_VALIDATE=true. Both the HTTP webhook and WebSocket handshake validate X-Twilio-Signature.

The API returns Conversation Relay TwiML with application reconnect enabled. It passes the conversation ID as a custom parameter. On reconnect, Koin restores the same server-side session and continues with its transcript and buyer context. Partial prompts are ignored until the caller's turn is complete. Interrupt events remove the unheard portion of the agent's last reply from the stored transcript.

The browser simulator can use the browser's Web Speech API for microphone input and spoken replies. It is a local microphone test, not a PSTN phone call. A real phone call requires the public Twilio webhook and WSS setup above.

## WhatsApp handoff during a call

- Koin asks for a WhatsApp number in international E.164 format. It does not assume the caller ID is the WhatsApp destination.
- Koin asks for explicit consent before sending the requested vehicle.
- The API reads the selected vehicle from inventory and sends only its public asking price, approved specifications and public image URL.
- The phone WebSocket remains open while Twilio processes the WhatsApp message.
- The initial Messages API status is recorded. Later callbacks update queued, sent, delivered, read, failed or undelivered status. Koin does not claim delivery merely because Twilio accepted the API request.
- If sending fails, Koin explains the failure and continues the call.

Configure the Twilio WhatsApp sender in TWILIO_WHATSAPP_FROM. For production phone-to-WhatsApp handoffs, create and approve two Twilio Content templates: a media template and a text-only fallback. Set their SIDs in TWILIO_WHATSAPP_CONTENT_SID and TWILIO_WHATSAPP_TEXT_CONTENT_SID. Set TWILIO_WHATSAPP_MEDIA_BASE_URL to a public HTTPS prefix shared by all vehicle image URLs. In the media template, set the media field to that fixed prefix followed by /{{1}} (for example, https://assets.example.com/vehicles/{{1}}). The variable is only the relative file path after the fixed domain. Use this body: `Here are the details for {{2}}. Listed price: {{3}}. Vehicle information: {{4}}. Reply here if you would like to arrange an inspection.` The text template uses: `Here are the details for {{1}}. Listed price: {{2}}. Vehicle information: {{3}}. Reply here if you would like to arrange an inspection.` Provide sample values for every placeholder when submitting the templates. Vehicle image URLs in production must start with TWILIO_WHATSAPP_MEDIA_BASE_URL. If you use Supabase Storage, create a public bucket (for example `koin-vehicles`) and set the base to `https://PROJECT.supabase.co/storage/v1/object/public/koin-vehicles`; upload vehicle images beneath that prefix. The text template uses {{1}} vehicle name, {{2}} listed price and {{3}} description. Demo mode simulates sends by default; set TWILIO_LIVE_SEND=true only for an intentional live-message test. Production mode sends live messages. For the Twilio Sandbox, use the sandbox sender and ensure every test recipient has joined the sandbox. A phone number with SMS/MMS capability is not automatically a WhatsApp sender.

Production Content templates require a Twilio Messaging Service. Add the WhatsApp sender to its sender pool and set TWILIO_MESSAGING_SERVICE_SID; Koin configures the service's inbound webhook to POST https://api.example.com/twilio/whatsapp/inbound on startup. For Sandbox testing without templates, you can configure the inbound webhook manually in Twilio. Koin attaches POST https://api.example.com/twilio/whatsapp/status as the status callback to each outbound message. TWILIO_STATUS_CALLBACK_URL can override this URL if needed. Inbound WhatsApp replies are linked to the most recent conversation associated with that WhatsApp number and continue the same transcript.

WhatsApp business-initiated messages outside the 24-hour customer-service window require an approved template. A buyer giving a WhatsApp number during a phone call does not itself open the WhatsApp service window. Production WhatsApp use also requires an approved sender, recipient opt-in and applicable Meta/Twilio messaging requirements. Free-form replies may be restricted outside the customer service window.

## Language configuration

The default speech language is English (US). Set TWILIO_TRANSCRIPTION_LANGUAGE, TWILIO_TTS_LANGUAGE, and optional provider/voice settings to match the capabilities enabled on the Twilio account. Twilio automatic language detection (multi) requires Deepgram transcription and ElevenLabs TTS. Actual support for Nigerian Pidgin, Yoruba, Igbo and Hausa depends on the selected speech recognition and synthesis providers; do not assume every language is supported by the account.

## Important limits

Credentials do not create a public endpoint, enable Conversation Relay on a Twilio account, or onboard a WhatsApp sender. Those provider and deployment steps must be completed outside the codebase.