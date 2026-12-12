# Voice + WhatsApp

## Voice

Configure an incoming Twilio Voice webhook to `POST /twilio/voice`. The endpoint returns Conversation Relay TwiML and points the relay to `/twilio/relay` over secure WebSockets. Confirm the current Conversation Relay TwiML attributes and WebSocket event schema in the Twilio Console/docs for your account before launch; provider protocols can change.

## WhatsApp while the call continues

- Keep one conversation ID for the entire call.
- Ask for a WhatsApp number if it has not been confirmed. Do not assume the phone caller ID is the WhatsApp destination.
- Obtain explicit consent to send the requested item.
- Fetch item data from server inventory; send only approved photos, specs and public asking price.
- Send via Twilio WhatsApp sender. For sandbox tests, the recipient must first join the sandbox. Production requires approved sender onboarding and applicable templates/policies.
- Store the outbound message SID and status. Do not claim delivered until the provider callback confirms it.
- Keep the voice WebSocket open while the messaging request runs. If messaging fails, explain and continue the call.

## Important limits

The local simulator demonstrates the same server-side action and shared session concept, but it is not a live audio call. Real phone calls require a publicly reachable WSS API, configured Twilio number and Conversation Relay availability. WhatsApp requires a separately enabled sender.
