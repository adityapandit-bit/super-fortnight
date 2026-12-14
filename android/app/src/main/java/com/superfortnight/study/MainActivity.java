package com.superfortnight.study;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String APP_HOST = "study.superfortnight.local";
    private static final String REMOTE_ROOT = "https://raw.githubusercontent.com/adityapandit-bit/super-fortnight/arena/75bd3705-super-fortnight/";
    private static final Map<String, String> FILES;
    static {
        Map<String, String> files = new HashMap<>();
        files.put("index.html", "text/html");
        files.put("app.js", "text/javascript");
        files.put("styles.css", "text/css");
        files.put("assets/logo.png", "image/png");
        FILES = Collections.unmodifiableMap(files);
    }
    private WebView webView;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        webView.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!APP_HOST.equals(request.getUrl().getHost())) return super.shouldInterceptRequest(view, request);
                String path = request.getUrl().getPath();
                String name = path == null || path.equals("/") ? "index.html" : path.substring(1);
                String mime = FILES.get(name);
                if (mime == null) return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                byte[] content = download(name);
                if (content == null) {
                    if ("index.html".equals(name)) runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not check online updates. Showing the version installed on this device.", Toast.LENGTH_LONG).show());
                    try (InputStream input = getAssets().open(name)) { content = readBytes(input); }
                    catch (Exception ignored) { return null; }
                }
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store");
                return new WebResourceResponse(mime, mime.equals("image/png") ? null : "UTF-8", 200, "OK", headers, new ByteArrayInputStream(content));
            }
        });
        setContentView(webView);
        webView.loadUrl("https://" + APP_HOST + "/index.html");
    }

    private byte[] download(String name) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(REMOTE_ROOT + name + "?fresh=" + System.currentTimeMillis()).openConnection();
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(10000);
            connection.setRequestProperty("Cache-Control", "no-cache, no-store, max-age=0");
            connection.setRequestProperty("Pragma", "no-cache");
            connection.setUseCaches(false);
            if (connection.getResponseCode() != 200) return null;
            try (InputStream input = connection.getInputStream()) { return readBytes(input); }
        } catch (Exception ignored) { return null; }
        finally { if (connection != null) connection.disconnect(); }
    }

    private static byte[] readBytes(InputStream input) throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int length, total = 0;
        while ((length = input.read(buffer)) != -1) {
            total += length;
            if (total > 2 * 1024 * 1024) throw new IllegalStateException("File too large");
            output.write(buffer, 0, length);
        }
        return output.toByteArray();
    }

    @Override public void onBackPressed() {
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
