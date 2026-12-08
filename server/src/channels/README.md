# Channel Adapters (`server/src/channels/`)

Swagata Desk isolates all external messaging and voice delivery behind the `ChannelAdapter` interface in `adapter.ts`, so the application runs with zero API keys in demo/local mode and swaps in real providers without touching booking, inbox, or reminder logic.

## Interface

```ts
export interface ChannelAdapter {
  readonly channel: "whatsapp" | "sms" | "email" | "web_chat";
  send(msg: OutboundChannelMessage): Promise<{ outboxId: string }>;
}
```

## Plugging in Real Providers

1. **WhatsApp (Meta Cloud API / Gupshup / Interakt):**
   - Implement `WhatsAppCloudAdapter implements ChannelAdapter`.
   - Call `POST https://graph.facebook.com/v20.0/{PHONE_NUMBER_ID}/messages` with `WHATSAPP_ACCESS_TOKEN`.
   - Register a webhook route `POST /api/v1/webhooks/whatsapp` that verifies `X-Hub-Signature-256`, maps inbound sender phone -> `conversations`, passes the body to `ReceptionistBrain.respond(...)`, executes actions via `ActionExecutor`, and sends the reply through `getChannelAdapter("whatsapp").send(...)`.

2. **SMS (MSG91 / Exotel / Twilio for India DLT):**
   - Implement `Msg91SmsAdapter implements ChannelAdapter` with DLT template IDs mapped per `reminder_rules.id`.

3. **Email (Resend / Postmark / SES):**
   - Implement `ResendEmailAdapter implements ChannelAdapter` for password reset links, team invitations, and email reminders.

4. **Voice / Telephony (Exotel / Twilio / Plivo):**
   - Point the telephony provider's inbound webhook to a voice controller that transcribes caller audio (ASR in en-IN, kn-IN, hi-IN), feeds each turn to the same `ReceptionistBrain.respond(...)`, synthesises TTS, and persists `calls` + `call_turns` identically to `POST /api/v1/calls/simulate`.
