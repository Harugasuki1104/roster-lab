package cn.rosterlab.community;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.FilterInputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.util.HashMap;
import java.io.InputStream;
import java.util.Collections;

/** Host the same community app on a stable per-package origin. */
public final class MainActivity extends Activity {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String PAGE = ORIGIN + "/roster/index.html";
    private static final String DATA = ORIGIN + "/roster/community.tgz";
    private static final String UPSTREAM = "https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz";
    private static final int SOURCE_BYTES = 2358249;
    private static final int NAVY = 0xff122e38;
    private WebView browser;
    private Documents documents;
    private boolean checkingBack;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(NAVY);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        try {
            android.content.pm.PackageInfo pkg = WebView.getCurrentWebViewPackage();
            if (pkg == null || Integer.parseInt(pkg.versionName.split("\\.")[0]) < 100)
                throw new IllegalStateException("WebView needs update");
            browser = new WebView(this);
        } catch (RuntimeException unavailable) {
            TextView help = new TextView(this);
            help.setText("军表工坊\n\n请启用或更新 Android 系统 WebView（100 或以上），然后重新打开应用。");
            help.setGravity(android.view.Gravity.CENTER);
            help.setTextSize(18);
            help.setTextColor(0xffffffff);
            help.setPadding(48, 48, 48, 48);
            frame.addView(help);
            return;
        }
        frame.addView(browser, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        documents = new Documents(this);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setUserAgentString(settings.getUserAgentString() + " RosterLabApp/0.2.0");
        browser.setBackgroundColor(NAVY);
        browser.setWebViewClient(new OfflineClient());
        browser.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                                        FileChooserParams params) {
                if (!PAGE.equals(view.getUrl())) return false;
                documents.open(result);
                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
        browser.loadUrl(PAGE);
    }

    // WebView's ordinary network stack remains blocked. This read-only route
    // accepts no URL, query, cookie, request headers or body from the page.
    // The page independently pins both the archive and JSON SHA-256.
    private WebResourceResponse fetchSource() {
        HttpsURLConnection connection = null;
        try {
            final HttpsURLConnection remote = (HttpsURLConnection) new URL(UPSTREAM).openConnection();
            connection = remote;
            remote.setInstanceFollowRedirects(false);
            remote.setRequestMethod("GET");
            remote.setConnectTimeout(15000);
            remote.setReadTimeout(25000);
            remote.setUseCaches(false);
            remote.setRequestProperty("Accept-Encoding", "identity");
            if (remote.getResponseCode() != 200 || (remote.getContentLengthLong() >= 0
                    && remote.getContentLengthLong() != SOURCE_BYTES)) throw new IOException("Unexpected archive");
            InputStream input = new FilterInputStream(remote.getInputStream()) {
                @Override public void close() throws IOException {
                    try { super.close(); } finally { remote.disconnect(); }
                }
            };
            HashMap<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse("application/octet-stream", null, 200, "OK", headers, input);
        } catch (IOException | SecurityException failure) {
            if (connection != null) connection.disconnect();
            return new WebResourceResponse("text/plain", "utf-8", 502, "Source unavailable",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private final class OfflineClient extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
            if (!req.isForMainFrame() && "GET".equals(req.getMethod()) && DATA.equals(req.getUrl().toString())) {
                return fetchSource();
            }
            if (req.isForMainFrame() && "GET".equals(req.getMethod()) && PAGE.equals(req.getUrl().toString())) {
                try {
                    InputStream input = getAssets().open("index.html");
                    return new WebResourceResponse("text/html", "utf-8", 200, "OK",
                            Collections.singletonMap("Cache-Control", "no-store"), input);
                } catch (IOException ignored) { /* Only an absent APK asset can fail here. */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 403, "Offline",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            Uri uri = req.getUrl();
            if (!req.isForMainFrame()) return !"about:blank".equals(uri.toString())
                    && !"about:srcdoc".equals(uri.toString());
            if (PAGE.equals(uri.toString())) return false;
            String host = uri.getHost();
            if (req.hasGesture() && "https".equals(uri.getScheme()) && uri.getUserInfo() == null
                    && ("wahapedia.ru".equals(host) || "github.com".equals(host) || "listhammer.info".equals(host)
                    || "40kdc.alpacasoft.dev".equals(host) || "pypi.org".equals(host)
                    || "creativecommons.org".equals(host) || UPSTREAM.equals(uri.toString())
                    || "40k-rules.warhammer-community.com".equals(host)
                    || "assets.warhammer-community.com".equals(host) || "www.warhammer-community.com".equals(host))) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException ignored) {
                    Toast.makeText(MainActivity.this, "未找到可以打开此来源的浏览器", Toast.LENGTH_SHORT).show();
                }
            }
            return true;
        }

        @Override public void onPageFinished(WebView v, String url) {
            if (PAGE.equals(url) && PAGE.equals(v.getUrl())) documents.connect(v);
        }
    }

    // A pushed history entry inside the WebView represents a sheet, a model, or a matrix.
    private void navigateBack() {
        if (browser == null) { finish(); return; }
        if (checkingBack) return;
        checkingBack = true;
        browser.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');"
                + "if(d){d.close();return true;}"
                + "const a=document.getElementById('matrix')?.contentDocument?.querySelectorAll('dialog[open]');"
                + "if(a?.length){a[a.length-1].close();return true;}"
                + "if(history.state?.lab&&history.length>1&&history.state.parent){history.back();return true;}"
                + "return false})()", result -> {
            checkingBack = false;
            if (browser == null || "true".equals(result)) return;
            if (browser.canGoBack()) browser.goBack();
            else finish();
        });
    }

    @Override public void onBackPressed() { navigateBack(); }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (documents != null) documents.result(request, result, data);
    }

    @Override protected void onPause() {
        if (browser != null) browser.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (browser != null) browser.onResume();
    }

    @Override protected void onDestroy() {
        if (documents != null) documents.close();
        if (browser != null) {
            ((ViewGroup) browser.getParent()).removeView(browser);
            browser.destroy();
            browser = null;
        }
        super.onDestroy();
    }
}
