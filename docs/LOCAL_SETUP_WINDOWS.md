# Local setup on Windows

1. Install Node.js 22 LTS.
2. Open PowerShell in the extracted koin folder.
3. Enable pnpm: corepack enable.
4. Install packages: pnpm install.
5. Create your local environment file: Copy-Item .env.example .env.
6. Open .env and set KOIN_ADMIN_EMAIL, KOIN_ADMIN_PASSWORD and JWT_SECRET. JWT_SECRET must be at least 32 characters.
7. Add GEMINI_API_KEY if you want Gemini-powered responses. Without it, the local demo uses the deterministic fallback.
8. Start both apps: pnpm dev.
9. Open http://localhost:3000 and sign in with the admin credentials from .env.

For local demo mode, leave DEMO_MODE=true. The API uses seeded data and in-memory sessions unless Supabase credentials are provided. The browser microphone simulator uses the Web Speech API and works best in Chrome or Edge with microphone permission enabled.

For persistent local data, apply all SQL migrations in supabase/migrations and set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the API environment. Never place the service-role key in a NEXT_PUBLIC variable or commit .env.

For real Twilio calls, deploy the API to a public HTTPS/WSS host, set PUBLIC_API_URL and PUBLIC_WS_URL, enable Conversation Relay in Twilio, set TWILIO_CONVERSATION_RELAY_ENABLED=true and TWILIO_PHONE_NUMBER. Koin assigns the number's Voice webhook automatically unless TWILIO_AUTO_CONFIGURE_NUMBER=false. Localhost is not reachable by Twilio.

For WhatsApp delivery, configure a Twilio WhatsApp sender and set TWILIO_WHATSAPP_FROM. Demo mode simulates sends by default; set TWILIO_LIVE_SEND=true only when you intentionally want a real message sent. A normal Twilio phone number does not automatically become a WhatsApp sender. For production phone-to-WhatsApp handoffs, create and approve media and text Content templates and set TWILIO_WHATSAPP_CONTENT_SID and TWILIO_WHATSAPP_TEXT_CONTENT_SID. Sandbox recipients must join the Twilio Sandbox.

If Windows says scripts are disabled, use a normal PowerShell terminal with Corepack or run commands from Windows Terminal. Do not change the machine-wide execution policy just for this project.