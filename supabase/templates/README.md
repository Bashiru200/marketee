# Markeetee Supabase Auth emails

In the hosted Supabase project's **Authentication → Email Templates**, paste each HTML file into its matching template and set the subject below. Supabase continues to generate the verification links and codes for both web and mobile.

| Supabase template | File | Subject |
| --- | --- | --- |
| Confirm sign up | `confirmation.html` | Confirm your email |
| Reset password | `recovery.html` | Reset your password |
| Invite user | `invite.html` | You’re invited to Markeetee |
| Magic link or OTP | `magic-link.html` | Sign in to Markeetee |
| Change email address | `email-change.html` | Confirm your email change |
| Reauthentication | `reauthentication.html` | Verify your identity |

Regenerate the files after editing the shared email design in `lib/emailTemplates.ts`:

```sh
node scripts/generate-auth-email-templates.cjs
```

Set `NEXT_PUBLIC_APP_URL` when generating templates for a different branded domain. Business claim email is sent by the application with `RESEND_API_KEY` and `EMAIL_FROM`. SMS claims use the existing Twilio configuration.
