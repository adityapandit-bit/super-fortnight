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
