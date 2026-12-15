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
        FILES = Collections.unmodifiableMap(files);
    }
    private WebView webView;
    private AtomicFile updateFile;
    private volatile Map<String, byte[]> activeFiles;
    private final AtomicBoolean checking = new AtomicBoolean(false);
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
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface public void checkForUpdates() { checkUpdates(true); }
            @JavascriptInterface public void signInToSupabase() { runOnUiThread(() -> MainActivity.this.signInToSupabase()); }
        }, "StudyUpdater");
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
                return new WebResourceResponse(mime, mime.equals("image/png") ? null : "UTF-8", 200, "OK", headers, new ByteArrayInputStream(content));
            }
        });
        setContentView(webView);
        webView.loadUrl("https://" + APP_HOST + "/index.html");
        checkUpdates(false);
    }

    // Identity is exchanged directly with Supabase, never returned to page JavaScript.
    // This first step creates the Auth user only; no persistent AI session is set up yet.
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
            // Do not persist a session before the owner-only AI flow is ready.
            notifySignIn("Google account connected. AI setup still needs to be completed.");
        } catch (Exception ignored) { notifySignIn("Could not connect your Google account. Please try again later."); }
        finally { if (connection != null) connection.disconnect(); }
    }
    private void notifySignIn(String message) { runOnUiThread(() -> { if (!isFinishing() && !isDestroyed()) Toast.makeText(this, message, Toast.LENGTH_LONG).show(); }); }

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
        while ((length = input.read(buffer)) != -1) { total += length; if (total > 2 * 1024 * 1024) throw new Exception("File too large"); output.write(buffer, 0, length); }
        return output.toByteArray();
    }
    private static String sha256(byte[] data) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(data); StringBuilder result = new StringBuilder();
        for (byte b : digest) result.append(String.format(java.util.Locale.US, "%02x", b & 0xff)); return result.toString();
    }
    @Override public void onBackPressed() { if (webView.canGoBack()) webView.goBack(); else super.onBackPressed(); }
}
