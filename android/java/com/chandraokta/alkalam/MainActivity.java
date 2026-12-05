package com.chandraokta.alkalam;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/* Al-Kalam — pembungkus WebView.
 *
 * Aplikasi memakai ES module, dan module tidak bisa dimuat dari file://
 * (diblokir CORS). Karena itu HTML dimuat dengan base URL https://alkalam.local
 * lewat loadDataWithBaseURL, lalu seluruh aset (css/js/ikon) dipetakan ke
 * assets/www melalui shouldInterceptRequest. Dengan cara ini:
 *   - module & localStorage berjalan (origin https)
 *   - tidak ada permintaan jaringan untuk aset
 *   - fetch data ayat/audio ke https tetap normal
 */
public class MainActivity extends Activity {
    private static final String BASE = "https://alkalam.local/";
    private static final String HOST = "alkalam.local";
    private static final String TAG = "AlKalam";
    private WebView web;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setStatusBarColor(Color.rgb(7, 12, 9));
        getWindow().setNavigationBarColor(Color.rgb(7, 12, 9));

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(7, 12, 9));
        web.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u != null && HOST.equals(u.getHost())) {
                    String path = u.getPath();
                    if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
                    try {
                        InputStream in = getAssets().open("www" + path);
                        return new WebResourceResponse(mimeOf(path), "utf-8", in);
                    } catch (IOException e) {
                        Log.w(TAG, "aset tidak ditemukan: " + path, e);
                        return new WebResourceResponse("text/plain", "utf-8", null);
                    }
                }
                return null;
            }
        });
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        setContentView(web);

        String html = readAsset("www/index.html");
        if (html == null) {
            web.loadDataWithBaseURL(BASE,
                    "<html><body style='background:#070C09;color:#fff;font-family:sans-serif;padding:24px'>" +
                    "<h3>Aset aplikasi tidak ditemukan</h3><p>Pasang ulang APK.</p></body></html>",
                    "text/html", "utf-8", null);
        } else {
            web.loadDataWithBaseURL(BASE, html, "text/html", "utf-8", null);
        }
    }

    private String readAsset(String name) {
        InputStream in = null;
        try {
            in = getAssets().open(name);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            Log.e(TAG, "gagal membaca " + name, e);
            return null;
        } finally {
            if (in != null) try { in.close(); } catch (IOException ignored) { }
        }
    }

    private static String mimeOf(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
