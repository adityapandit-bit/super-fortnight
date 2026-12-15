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

### PDF import preview

The subject workspace includes a preliminary local PDF reader and text extractor. Original files are stored in IndexedDB on the device (up to 10 MB each); they are not included in the current text-backup feature. A page range of up to 50 pages may be extracted with page numbers. The reader uses bundled PDF.js and Tesseract.js; their Apache 2.0 licenses are in `assets/pdfjs/LICENSE` and `assets/ocr/LICENSE`. English OCR runs locally for up to 10 selected pages; the bundled English model comes from the Apache-licensed naptha/tessdata project (4.0.0_best_int). This is **not** a complete Study from PDF workflow: AI generation from PDFs, and review/saving of AI-generated materials are not implemented. The open original PDF can be searched page by page; English OCR search covers its first 10 pages. Extracted text can be edited and explicitly saved as a subject note with page labels. Android's file picker and bundled reader require a new native build, which has not been tested on a phone.
