# 3Hearts v1.2 — passwordless login (staging only)

Future public page: https://lovebirds.chat/3Hearts/
Branch: development/three-person-chat
Firebase project: languagetranslation-f409b

The public homepage on main remains unchanged. No OAuth provider, mail sender or Cloud Function has been configured or deployed.

## Methods
Google, Apple, Facebook/Meta, Microsoft: Firebase OAuth popup.
Email-only: six-digit code sent through a server function, confirmed through a second server function. No permanent Lovebirds password is created or stored.

Firebase Authentication automatically provisions a UID record after successful sign-in. The site operator does not have to create users or handle password resets.

## Required before deploying

1. In Firebase Authentication > Sign-in method, enable Google, Apple, Facebook, Microsoft as desired. Email/Password is NOT required. Apple requires web OAuth configuration with an Apple Developer account; Facebook and Microsoft require provider credentials and redirect URL setup.
2. Add lovebirds.chat to Firebase Authentication Authorized domains.
3. Enable Cloud Functions v2 and Cloud Firestore for the Firebase project (billing may be required).
4. Set up a Cloudflare Turnstile widget for lovebirds.chat. Paste only its PUBLIC site key into the TURNSTILE_SITE_KEY constant in 3Hearts/index.html.
5. Set up Resend outbound email for signin@lovebirds.chat. Verify its sending domain using Cloudflare DNS SPF/DKIM records, and generate a send-only API key. Do not remove the existing five GitHub Pages DNS records.
6. In a terminal at the 3Hearts/backend directory, install dependencies and set these Firebase secrets:
   - firebase functions:secrets:set THREEHEARTS_OTP_PEPPER --project languagetranslation-f409b
   - firebase functions:secrets:set THREEHEARTS_RESEND_API_KEY --project languagetranslation-f409b
   - firebase functions:secrets:set THREEHEARTS_TURNSTILE_SECRET --project languagetranslation-f409b
7. Review and merge—not replace—your Firestore rules so browsers have no access to threeHeartsOtpChallenges or threeHeartsOtpIpLimits. Review existing RTDB and Storage rules as well; broader parent permissions may override child restrictions.
8. Run npm --prefix functions install; then firebase deploy --only functions:threeHeartsRequestEmailOtp,functions:threeHeartsVerifyEmailOtp --project languagetranslation-f409b.
9. Test with actual email delivery, social OAuth providers, an authorized account and an uninvited account, and Hanna's phone/network BEFORE publishing this branch.

## Private room admission
For the Sarti–Hanna–Aimi private room, an administrator must associate each authenticated Firebase UID with one of three roles under 3HeartsMembers/{uid}/role. These are ROOM MEMBERSHIPS, not manually created user accounts. This is temporary for a fixed private room. Commercial onboarding will need automated room invitations and role policies, and must NOT put every self-registered customer into this room.

## Security
Six-digit codes expire after 10 minutes and can be used only once. Server uses HMAC-SHA256 to store the digest rather than plaintext code, and limits requests per email/IP and guesses per code. The mail API key, OTP pepper and Turnstile secret live in Firebase Secret Manager. Do NOT rotate the OTP pepper without migrating email-only user UIDs. This is not a production-ready service until billing, secrets, security rules, real login flows and abuse monitoring have been configured and verified.

Note: The email OTP path explicitly refuses to log in to an existing social account with the same email. People must use their social provider until account linking is safely added.

## References
https://firebase.google.com/docs/auth
https://firebase.google.com/docs/auth/admin/create-custom-tokens
https://firebase.google.com/docs/auth/web/redirect-best-practices
https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
https://resend.com/docs/guides/dns/cloudflare
