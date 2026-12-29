# Outbound Email and WhatsApp Setup

Adhar Generic Medicine Store does not simulate successful notifications. The admin integration panel reports `Configured` only when the required server-side values are present.

## SMTP outbound email

Add these values to the ignored root `.env` file or to the deployment secret store:

```dotenv
SMTP_HOST=smtp.your-provider.example
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
SMTP_FROM=
```

Use port `465` for implicit TLS when required by the provider. Never place the SMTP password in frontend code, Git, screenshots, or chat messages.

The application records notification delivery as `SENT` only after Nodemailer receives a provider response. Missing credentials are recorded as failed/unconfigured and do not block checkout.

## WhatsApp Cloud API

Create/configure a Meta WhatsApp Business app, then add these values to the ignored root `.env` file or deployment secret store:

```dotenv
WHATSAPP_PHONE_NUMBER_ID=your-meta-phone-number-id
WHATSAPP_ACCESS_TOKEN=your-meta-access-token
```

The application also accepts `WHATSAPP_API_KEY` for backward compatibility. The token must be an approved server-side token with permission to send WhatsApp messages. Configure and approve the message templates required for notifications outside an active customer conversation window, and obtain customer consent before sending messages.

## Activate locally

1. Add the provider values to `.env`; do not commit the file.
2. Restart the backend so the server-only configuration is reloaded.
3. Sign in as a store administrator and open Store & Provider Settings.
4. Confirm the integration changes from `Unconfigured` to `Configured`.
5. Send only a controlled test to an account/number you own and verify the notification record and provider response.

The current local project has neither SMTP credentials nor WhatsApp credentials configured, so external delivery cannot be claimed until the above setup and controlled provider tests are completed.
