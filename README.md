# Super Fortnight

A cozy, browser-based study dashboard with a to-do list, 25-minute focus timer, and quick notes. Tasks, notes, and completed focus sessions are saved in your browser's local storage.

Open `index.html` in a browser, or run a local server:

```sh
python3 -m http.server 8000
```

## Android APK

The Android wrapper loads the bundled study app in a WebView. GitHub Actions builds a debug APK on push, available as the `Super-Fortnight-APK` workflow artifact. To build locally, install Android SDK 35, JDK 17 and Gradle 8.9, then run `gradle -p android assembleDebug`. If the web app changes, copy `index.html`, `app.js`, and `styles.css` into `android/app/src/main/assets/` before building.

The Android app loads bundled files initially and checks GitHub Pages for verified updates, keeping the last accepted version offline. Changes to native Android code or the launcher icon still require a new APK. Debug builds may use different signing keys and may not install over one another.

## Publishing web updates

The Android app checks GitHub Pages for `web-manifest.json`, downloads every listed asset and verifies its SHA-256 hash before offering the update. It keeps the last accepted bundle locally. After any change to `index.html`, `app.js`, `styles.css`, or `assets/logo.png`, run `python3 tools/update_manifest.py`, sync the bundled assets for future APKs, and commit the generated manifest with the web files. Pages must deploy the same commit. A changed or missing manifest prevents partial updates from being installed.

### Stable Android signing

The optional manually dispatched `Build signed Android APK` workflow uses the repository Actions secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_SIGNING_PASSWORD`. The keystore must contain the `superfortnight` alias and use the same password for the PKCS12 store and key. Never commit a signing key or password. Keep a separate secure backup: losing the key can prevent future Android upgrades. This release workflow is separate from the existing debug build and does not publish an APK automatically. A newly generated signing key does not match earlier debug builds and installing it may require uninstalling the old app, which deletes its local data.

### Study from PDF

The subject workspace supports locally stored originals (up to 10 MB each), page extraction, English on-device OCR, page search and reviewed AI-generated notes, flashcards and quizzes. Search with OCR is limited to a chosen range of at most 10 pages at a time. Generated materials are drafts until explicitly saved; verify their content and page citations against the original. AI uses the existing signed-in Android bridge or the published web sign-in and sends the extracted text to Supabase and Gemini after consent. Individual AI requests have a 12,000-character limit. OCR and AI can make mistakes; citation presence does not prove a claim. The reader uses PDF.js and Tesseract.js; Apache 2.0 licenses are bundled with the assets, and the English model comes from naptha/tessdata (4.0.0_best_int).

Version 2 text backups contain original PDFs (at most 50 MB total); restore merges originals rather than deleting existing files and checks each PDF hash. Version 1 backups remain readable and do not modify stored PDFs. Backup text can be large and private; keep it securely. Native picker and Android behaviour require testing on a device.

### Public web and Safari

The existing GitHub Pages deployment is `https://adityapandit-bit.github.io/super-fortnight/`. The browser Google OAuth flow uses PKCE with a session-only access token and the public Supabase publishable key; the Gemini key remains a server secret. Supabase redirects must allow the exact Pages URL. The Google OAuth client must permit `https://ycpaaekrspagpjdtjlir.supabase.co/auth/v1/callback`; verify this in Google Cloud if sign-in reports a redirect error. AI remains owner-only and requires a network connection. The normal browser file input is used outside Android.

Web study data and PDFs live in browser storage, which Safari may clear or restrict. Keep a private backup; no web offline guarantee is made. iOS Safari file selection, OCR, Google sign-in and storage limits still require real-device verification.
