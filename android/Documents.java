package cn.rosterlab.community;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * A single private message port in the local top-level page handles exports.
 * No filesystem paths, network access, JavaScript interfaces or persistent grants.
 */
final class Documents {
    private static final int OPEN = 11;
    private static final int SAVE = 12;
    private static final int LIMIT = 32 * 1024 * 1024;
    private final Activity activity;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private ValueCallback<Uri[]> choose;
    private WebMessagePort channel;
    private List<byte[]> content;
    private String name;
    private int size;
    private boolean writing;

    Documents(Activity owner) { activity = owner; }

    void connect(WebView view) {
        if (channel != null) return;
        WebMessagePort[] ports = view.createWebMessageChannel();
        channel = ports[0];
        channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort port, WebMessage message) {
                if (port == channel && MainActivity.PAGE.equals(view.getUrl())) receive(message.getData());
            }
        });
        view.postWebMessage(new WebMessage("roster-lab:android", new WebMessagePort[]{ports[1]}),
                Uri.parse(MainActivity.ORIGIN));
    }

    void open(ValueCallback<Uri[]> result) {
        if (choose != null || content != null || writing) {
            result.onReceiveValue(null);
            return;
        }
        choose = result;
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false);
        try {
            activity.startActivityForResult(intent, OPEN);
        } catch (RuntimeException error) {
            choose.onReceiveValue(null);
            choose = null;
            Toast.makeText(activity, "未能打开系统文件选择器", Toast.LENGTH_SHORT).show();
        }
    }

    private static String safeName(String raw) {
        String cleaned = raw.replaceAll("[\\p{Cntrl}\\\\/:*?\"<>|\\u202A-\\u202E\\u2066-\\u2069]", "_").trim();
        int dot = cleaned.lastIndexOf('.');
        if (dot < 0) return null;
        String ext = cleaned.substring(dot).toLowerCase(Locale.ROOT);
        if (!ext.equals(".json") && !ext.equals(".txt") && !ext.equals(".html")) return null;
        String base = cleaned.substring(0, dot).replaceFirst("^[. ]+", "");
        if (base.isEmpty()) base = "军表工坊";
        if (base.codePointCount(0, base.length()) > 58) base = base.substring(0, base.offsetByCodePoints(0, 58));
        return base + ext;
    }

    private void receive(String part) {
        if (part == null || writing) return;
        if (part.startsWith("save:")) {
            if (choose != null || content != null || (name = safeName(part.substring(5))) == null) {
                report("error");
                return;
            }
            content = new ArrayList<>();
            size = 0;
        } else if (content != null && part.startsWith("data:")) {
            size += part.length() - 5;
            if (part.length() > 32768 + 5 || size > LIMIT) { report("large"); return; }
            content.add(part.substring(5).getBytes(StandardCharsets.UTF_8));
        } else if (content != null && "end".equals(part)) {
            writing = true;
            String mime = name.endsWith(".html") ? "text/html" : name.endsWith(".json")
                    ? "application/json" : "text/plain";
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
            try { activity.startActivityForResult(intent, SAVE); }
            catch (RuntimeException error) { report("error"); }
        }
    }

    void result(int request, int status, Intent data) {
        Uri uri = status == Activity.RESULT_OK && data != null ? data.getData() : null;
        boolean selected = uri != null && ContentResolver.SCHEME_CONTENT.equals(uri.getScheme());
        if (request == OPEN && choose != null) {
            ValueCallback<Uri[]> result = choose;
            choose = null;
            result.onReceiveValue(selected ? new Uri[]{uri} : null);
        } else if (request == SAVE && writing && content != null) {
            if (!selected) { report(status == Activity.RESULT_CANCELED ? "cancel" : "error"); return; }
            List<byte[]> dataToWrite = content;
            content = null;
            io.execute(() -> {
                try (OutputStream out = activity.getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException("No stream");
                    for (byte[] bytes : dataToWrite) out.write(bytes);
                    out.flush();
                } catch (IOException | RuntimeException error) {
                    activity.runOnUiThread(() -> report("error"));
                    return;
                }
                activity.runOnUiThread(() -> report("ok"));
            });
        }
    }

    private void report(String status) {
        writing = false;
        name = null;
        content = null;
        if (channel != null) channel.postMessage(new WebMessage(status));
    }

    void close() {
        if (choose != null) choose.onReceiveValue(null);
        choose = null;
        if (channel != null) channel.close();
        channel = null;
        content = null;
        io.shutdown();
    }
}
