package com.superfortnight.study;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import android.util.AtomicFile;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.content.ActivityNotFoundException;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends Activity {
    private static final String GOOGLE_WEB_CLIENT_ID = "691074858111-tfv5kqukhjkkg0gl00m6a8u57crk1svl.apps.googleusercontent.com";
    private static final String SUPABASE_URL = "https://ycpaaekrspagpjdtjlir.supabase.co";
    // Publishable project key, not a service-role key.
    private static final String SUPABASE_PUBLISHABLE_KEY = "sb_publishable_HwrNNu8gjoPhMV2qpePipg_xT5AqS8d";
    private static final String APP_HOST = "study.superfortnight.local";
    private static final String UPDATE_HOST = "adityapandit-bit.github.io";
    private static final String UPDATE_ROOT = "https://" + UPDATE_HOST + "/super-fortnight/";
    private static final Map<String, String> FILES;
    static {
        Map<String, String> files = new HashMap<>();
        files.put("index.html", "text/html"); files.put("app.js", "text/javascript");
        files.put("styles.css", "text/css"); files.put("assets/logo.png", "image/png");
        files.put("assets/pdfjs/pdf.min.mjs", "text/javascript");
        files.put("assets/pdfjs/pdf.worker.min.mjs", "text/javascript");
        files.put("assets/pdfjs/LICENSE", "text/plain");
        files.put("assets/ocr/tesseract.min.js", "text/javascript");
        files.put("assets/ocr/worker.min.js", "text/javascript");
        files.put("assets/ocr/tesseract-core-lstm.wasm.js", "text/javascript");
        files.put("assets/ocr/eng.traineddata.gz", "application/gzip");
        files.put("assets/ocr/LICENSE", "text/plain");
        FILES = Collections.unmodifiableMap(files);
    }
    private static final int PICK_PDF_REQUEST = 837;
    private ValueCallback<Uri[]> pendingPdfPicker;
    private WebView webView;
    private AtomicFile updateFile;
    private volatile Map<String, byte[]> activeFiles;
    private final AtomicBoolean checking = new AtomicBoolean(false);
    private volatile String accessToken;
    private final AtomicBoolean aiBusy = new AtomicBoolean(false);
    private boolean initialResume = true;
    private boolean updateDialogVisible = false;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        updateFile = new AtomicFile(new File(getFilesDir(), "web-update.json"));
        activeFiles = readSavedUpdate();
        if (activeFiles == null) activeFiles = readBundledFiles();
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(true);
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface public boolean supportsPdfPicker() { return true; }
            @JavascriptInterface public void checkForUpdates() { checkUpdates(true); }
            @JavascriptInterface public void signInToSupabase() { runOnUiThread(() -> MainActivity.this.signInToSupabase()); }
            @JavascriptInterface public void signOutStudyAi() { accessToken = null; notifySignIn("Signed out on this device."); }
            @JavascriptInterface public void requestStudyAi(String action, String text) { MainActivity.this.requestStudyAi(action, text); }
        }, "StudyUpdater");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (view != webView || webView.getUrl() == null || !webView.getUrl().startsWith("https://" + APP_HOST + "/") || pendingPdfPicker != null) return false;
                pendingPdfPicker = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/pdf").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivityForResult(intent, PICK_PDF_REQUEST); }
                catch (ActivityNotFoundException error) { pendingPdfPicker = null; callback.onReceiveValue(null); }
                return true;
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("https".equals(url.getScheme()) && APP_HOST.equals(url.getHost())) return false;
                if (request.isForMainFrame() && ("https".equals(url.getScheme()) || "http".equals(url.getScheme()))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, url)); } catch (Exception ignored) { }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!APP_HOST.equals(request.getUrl().getHost())) return super.shouldInterceptRequest(view, request);
                String path = request.getUrl().getPath();
                String name = path == null || path.equals("/") ? "index.html" : path.substring(1);
                String mime = FILES.get(name); byte[] content = activeFiles.get(name);
                if (mime == null || content == null) return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                Map<String, String> headers = new HashMap<>(); headers.put("Cache-Control", "no-store");
                return new WebResourceResponse(mime, (mime.equals("image/png") || mime.equals("application/gzip")) ? null : "UTF-8", 200, "OK", headers, new ByteArrayInputStream(content));
            }
        });
        setContentView(webView);
        webView.loadUrl("https://" + APP_HOST + "/index.html");
        checkUpdates(false);
    }

    // Identity is exchanged directly with Supabase, never returned to page JavaScript.
    // Session stays in memory only; restarting the app requires a fresh sign-in.
    private void signInToSupabase() {
        try {
            byte[] random = new byte[32]; new SecureRandom().nextBytes(random);
            final String nonce = Base64.encodeToString(random, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            final String hashedNonce = sha256(nonce.getBytes(StandardCharsets.UTF_8));
            GetGoogleIdOption option = new GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(false).setNonce(hashedNonce)
                .setServerClientId(GOOGLE_WEB_CLIENT_ID).build();
            GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
            CredentialManager.create(this).getCredentialAsync(this, request, new CancellationSignal(),
                command -> runOnUiThread(command), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override public void onResult(GetCredentialResponse response) {
                        Credential credential = response.getCredential();
                        if (!(credential instanceof CustomCredential) || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                            notifySignIn("Google sign-in was not completed."); return;
                        }
                        try {
                            String token = GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                            if (token.isEmpty()) throw new IllegalStateException("Empty credential");
                            new Thread(() -> exchangeIdentity(token, nonce)).start();
                        } catch (Exception ignored) { notifySignIn("Google sign-in could not be completed."); }
                    }
                    @Override public void onError(GetCredentialException error) { notifySignIn("Google sign-in was cancelled or unavailable."); }
                });
        } catch (Exception ignored) { notifySignIn("Google sign-in is unavailable on this device."); }
    }

    private void exchangeIdentity(String token, String nonce) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(SUPABASE_URL + "/auth/v1/token?grant_type=id_token").openConnection();
            connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(15000); connection.setReadTimeout(15000);
            connection.setRequestMethod("POST"); connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setRequestProperty("apikey", SUPABASE_PUBLISHABLE_KEY);
            JSONObject payload = new JSONObject().put("provider", "google").put("id_token", token).put("nonce", nonce);
            try (java.io.OutputStream out = connection.getOutputStream()) { out.write(payload.toString().getBytes(StandardCharsets.UTF_8)); }
            if (connection.getResponseCode() != 200) throw new Exception("Sign-in rejected");
            JSONObject session;
            try (InputStream in = connection.getInputStream()) { session = new JSONObject(new String(readBytes(in), StandardCharsets.UTF_8)); }
            if (session.optJSONObject("user") == null || session.optJSONObject("user").optString("id").isEmpty()) throw new Exception("Missing user");
            String nextToken = session.optString("access_token");
            if (nextToken.isEmpty()) throw new Exception("Missing session");
            accessToken = nextToken;
            notifySignIn("Google account connected for this app session.");
        } catch (Exception ignored) { notifySignIn("Could not connect your Google account. Please try again later."); }
        finally { if (connection != null) connection.disconnect(); }
    }
    // Called only after the user explicitly submits text and accepts the privacy notice.
    private void requestStudyAi(String action, String text) {
        final String token = accessToken;
        if (token == null) { aiResult(false, "Please connect your Google account in your profile first."); return; }
        if (!("summary".equals(action) || "quiz".equals(action) || "flashcards".equals(action)) || text == null || text.trim().isEmpty() || text.length() > 12000 || text.getBytes(StandardCharsets.UTF_8).length > 20000) {
            aiResult(false, "Please enter study text within the size limit."); return;
        }
        if (!aiBusy.compareAndSet(false, true)) { aiResult(false, "An AI request is already running."); return; }
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(SUPABASE_URL + "/functions/v1/study-ai").openConnection();
                connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(15000); connection.setReadTimeout(45000);
                connection.setRequestMethod("POST"); connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setRequestProperty("apikey", SUPABASE_PUBLISHABLE_KEY);
                connection.setRequestProperty("Authorization", "Bearer " + token);
                byte[] payload = new JSONObject().put("action", action).put("text", text).toString().getBytes(StandardCharsets.UTF_8);
                try (java.io.OutputStream out = connection.getOutputStream()) { out.write(payload); }
                int code = connection.getResponseCode();
                if (code != 200) {
                    if (code == 401) { if (token.equals(accessToken)) accessToken = null; aiResult(false, "Your sign-in expired. Connect your Google account again."); }
                    else if (code == 403) aiResult(false, "This account is not authorized for private AI.");
                    else if (code == 429) aiResult(false, "Daily AI limit reached. Try again tomorrow.");
                    else aiResult(false, "AI is unavailable or not configured yet. Please try again later.");
                    return;
                }
                JSONObject body;
                try (InputStream in = connection.getInputStream()) { body = new JSONObject(new String(readBytes(in), StandardCharsets.UTF_8)); }
                String result = body.optString("result", "");
                if (result.isEmpty()) throw new Exception("Empty result");
                aiResult(true, result);
            } catch (Exception ignored) { aiResult(false, "Could not reach the AI service. Please try again later."); }
            finally { if (connection != null) connection.disconnect(); aiBusy.set(false); }
        }).start();
    }
    private void aiResult(boolean success, String text) {
        try {
            JSONObject detail = new JSONObject().put("ok", success).put("text", text);
            runOnUiThread(() -> { if (!isFinishing() && !isDestroyed()) webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('study-ai-result',{detail:" + detail.toString() + "}))", null); });
        } catch (Exception ignored) { }
    }

    private void notifySignIn(String message) { runOnUiThread(() -> { if (!isFinishing() && !isDestroyed()) Toast.makeText(this, message, Toast.LENGTH_LONG).show(); }); }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PICK_PDF_REQUEST && pendingPdfPicker != null) {
            ValueCallback<Uri[]> callback = pendingPdfPicker; pendingPdfPicker = null;
            Uri uri = resultCode == RESULT_OK && data != null ? data.getData() : null;
            callback.onReceiveValue(uri != null && "content".equals(uri.getScheme()) ? new Uri[]{uri} : null);
        }
    }
    @Override protected void onDestroy() {
        if (pendingPdfPicker != null) { pendingPdfPicker.onReceiveValue(null); pendingPdfPicker = null; }
        super.onDestroy();
    }

    @Override protected void onResume() {
        super.onResume();
        if (initialResume) initialResume = false;
        else if (webView != null) checkUpdates(false);
    }

    private void checkUpdates(boolean manual) {
        if (!checking.compareAndSet(false, true)) {
            if (manual) runOnUiThread(() -> Toast.makeText(this, "Already checking for updates…", Toast.LENGTH_SHORT).show());
            return;
        }
        if (manual) runOnUiThread(() -> Toast.makeText(this, "Checking for updates…", Toast.LENGTH_SHORT).show());
        new Thread(() -> {
            try {
                JSONObject manifest = new JSONObject(new String(download("web-manifest.json"), StandardCharsets.UTF_8));
                JSONObject hashes = manifest.getJSONObject("files");
                if (manifest.optString("version").isEmpty()) throw new Exception("Missing version");
                Map<String, byte[]> candidate = new HashMap<>();
                for (String name : FILES.keySet()) {
                    byte[] data = download(name);
                    if (!sha256(data).equalsIgnoreCase(hashes.getString(name))) throw new Exception("Update files do not match");
                    candidate.put(name, data);
                }
                boolean same = true;
                for (String name : FILES.keySet()) if (!sha256(candidate.get(name)).equals(sha256(activeFiles.get(name)))) { same = false; break; }
                final boolean unchanged = same;
                runOnUiThread(() -> {
                    if (isFinishing() || isDestroyed()) return;
                    if (unchanged) { if (manual) Toast.makeText(this, "You're up to date!", Toast.LENGTH_LONG).show(); return; }
                    if (updateDialogVisible) return;
                    updateDialogVisible = true;
                    new AlertDialog.Builder(this).setTitle("Pls boss, update the app ✨")
                        .setMessage("A new study app update is ready. Your saved data will stay on this device.")
                        .setPositiveButton("Update app", (dialog, which) -> {
                            if (saveUpdate(manifest, candidate)) { activeFiles = Collections.unmodifiableMap(candidate); webView.reload(); }
                            else Toast.makeText(this, "Couldn't save the update. Your current version is still safe.", Toast.LENGTH_LONG).show();
                        }).setNegativeButton("Later", null).setOnDismissListener(dialog -> updateDialogVisible = false).show();
                });
            } catch (Exception ignored) {
                if (manual) runOnUiThread(() -> Toast.makeText(this, "Couldn't check for updates. Your last working version is still available.", Toast.LENGTH_LONG).show());
            } finally { checking.set(false); }
        }).start();
    }

    private Map<String, byte[]> readBundledFiles() {
        Map<String, byte[]> files = new HashMap<>();
        try { for (String name : FILES.keySet()) try (InputStream input = getAssets().open(name)) { files.put(name, readBytes(input)); } }
        catch (Exception e) { throw new IllegalStateException("Missing bundled study app", e); }
        return Collections.unmodifiableMap(files);
    }

    private Map<String, byte[]> readSavedUpdate() {
        try (InputStream input = updateFile.openRead()) {
            JSONObject saved = new JSONObject(new String(readBytes(input), StandardCharsets.UTF_8));
            JSONObject hashes = saved.getJSONObject("manifest").getJSONObject("files"), encoded = saved.getJSONObject("contents");
            Map<String, byte[]> files = new HashMap<>();
            for (String name : FILES.keySet()) { byte[] data = Base64.decode(encoded.getString(name), Base64.DEFAULT); if (!sha256(data).equalsIgnoreCase(hashes.getString(name))) return null; files.put(name, data); }
            return Collections.unmodifiableMap(files);
        } catch (Exception ignored) { return null; }
    }

    private boolean saveUpdate(JSONObject manifest, Map<String, byte[]> files) {
        FileOutputStream stream = null;
        try {
            JSONObject encoded = new JSONObject(); for (String name : FILES.keySet()) encoded.put(name, Base64.encodeToString(files.get(name), Base64.NO_WRAP));
            JSONObject saved = new JSONObject(); saved.put("manifest", manifest); saved.put("contents", encoded);
            stream = updateFile.startWrite(); stream.write(saved.toString().getBytes(StandardCharsets.UTF_8)); updateFile.finishWrite(stream); return true;
        } catch (Exception e) { if (stream != null) updateFile.failWrite(stream); return false; }
    }

    private byte[] download(String name) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(UPDATE_ROOT + name + "?fresh=" + System.currentTimeMillis()).openConnection();
        try {
            connection.setConnectTimeout(12000); connection.setReadTimeout(12000); connection.setUseCaches(false);
            connection.setRequestProperty("Cache-Control", "no-cache, no-store, max-age=0");
            if (connection.getResponseCode() != 200 || !UPDATE_HOST.equals(connection.getURL().getHost()) || !"https".equals(connection.getURL().getProtocol())) throw new Exception("Update unavailable");
            try (InputStream input = connection.getInputStream()) { return readBytes(input); }
        } finally { connection.disconnect(); }
    }
    private static byte[] readBytes(InputStream input) throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream(); byte[] buffer = new byte[8192]; int length, total = 0;
        while ((length = input.read(buffer)) != -1) { total += length; if (total > 32 * 1024 * 1024) throw new Exception("File too large"); output.write(buffer, 0, length); }
        return output.toByteArray();
    }
    private static String sha256(byte[] data) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(data); StringBuilder result = new StringBuilder();
        for (byte b : digest) result.append(String.format(java.util.Locale.US, "%02x", b & 0xff)); return result.toString();
    }
    @Override public void onBackPressed() { if (webView.canGoBack()) webView.goBack(); else super.onBackPressed(); }
}
