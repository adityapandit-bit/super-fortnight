# Personal study AI backend (not deployed)

This is a server-side starting point, **not yet connected to the app**. It verifies a Google ID token for one configured Google account and uses Cloud Run's service identity to call Vertex AI. No API key belongs in the APK, and the server does not log study text or tokens.

Before deployment:
- Vertex AI and Cloud Run can incur charges. Review pricing and configure budget alerts. Alerts are not hard spending caps.
- Configure a Google OAuth client and a secure way for the Android app to obtain its ID token. The app currently has no Google sign-in, so the endpoint cannot yet be used.
- Configure `GOOGLE_OAUTH_CLIENT_ID` and either `ALLOWED_GOOGLE_SUBJECT` (the stable account `sub`) or `ALLOWED_GOOGLE_EMAIL` privately. Email matching requires Google to mark the address verified; a subject takes precedence if both are supplied. Never put tokens or credentials in the repository.
- Give a dedicated Cloud Run service account only the permissions it needs for Vertex AI. Application authentication must remain enabled on any reachable endpoint.
- The in-process rate limit is per instance and resets on restart; it is not distributed protection or a billing cap. Add managed quota/rate controls, monitoring and appropriate budget safeguards before real use.
- CORS permits the app's current origin only. Review any additional browser origins explicitly.
- Submitting text sends it to Google Vertex AI. The app needs a clear consent and privacy notice before this is connected.

Set `GOOGLE_CLOUD_PROJECT`, `GOOGLE_OAUTH_CLIENT_ID`, and either `ALLOWED_GOOGLE_SUBJECT` or `ALLOWED_GOOGLE_EMAIL`; optionally set `GOOGLE_CLOUD_LOCATION` and `VERTEX_MODEL`. Use `npm ci && npm test` for mocked HTTP tests. Deployment needs Google Cloud setup and explicit approval.
