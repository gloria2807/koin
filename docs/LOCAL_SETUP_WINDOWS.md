# Local setup on Windows

1. Install Node.js 22 LTS.
2. Open PowerShell in the extracted `koin` folder.
3. Enable pnpm: `corepack enable`.
4. Install packages: `pnpm install`.
5. Create your environment file: `Copy-Item .env.example .env`.
6. Open `.env` and add your Twilio Auth Token and other credentials locally. Never paste secrets into chat or commit `.env`.
7. Start both apps: `pnpm dev`.
8. Open `http://localhost:3000`.

If Windows says scripts are disabled, use a normal PowerShell terminal with Corepack or run the commands from Windows Terminal. Do not change the machine-wide execution policy just for this project.

For live Twilio calls, localhost is not publicly reachable. Deploy the API to a public HTTPS + WebSocket host or use a secure tunnel for temporary testing. Set the Twilio Voice webhook to the public `/twilio/voice` endpoint.
