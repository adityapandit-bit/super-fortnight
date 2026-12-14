# Super Fortnight

A cozy, browser-based study dashboard with a to-do list, 25-minute focus timer, and quick notes. Tasks, notes, and completed focus sessions are saved in your browser's local storage.

Open `index.html` in a browser, or run a local server:

```sh
python3 -m http.server 8000
```

## Android APK

The Android wrapper loads the bundled study app in a WebView. GitHub Actions builds a debug APK on push, available as the `Super-Fortnight-APK` workflow artifact. To build locally, install Android SDK 35, JDK 17 and Gradle 8.9, then run `gradle -p android assembleDebug`. If the web app changes, copy `index.html`, `app.js`, and `styles.css` into `android/app/src/main/assets/` before building.

The Android app loads its web files from this branch on launch, with bundled files as an offline fallback. Future web changes must be pushed to this branch and mirrored into the bundled assets for new installations. Changes to native Android code or the launcher icon still require a new APK.
