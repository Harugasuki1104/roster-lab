package cn.rosterlab.community;

import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Read-only endpoints. A page cannot choose the HTTPS URL, headers or request body. */
final class Downloads {
    private static final String LOCAL = MainActivity.ORIGIN + "/roster/";
    private static final String COMPANION = "https://assets.warhammer-community.com/eng_09-12_warhammer40k_event_companion-nhuujbdwr1-bkjc4crzf4.pdf";
    private static final int COMPANION_LENGTH = 19467138;
    private static final String INDEX = "https://pypi.org/pypi/wh40kdc/json";
    private static final String APP = "https://api.github.com/repos/Harugasuki1104/roster-lab/releases/latest";
    private static final String UPSTREAM = "https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz";
    private static final int SOURCE_BYTES = 2358249;
    private static final int MAX_ARCHIVE = 8 * 1024 * 1024;

    private static final class Offer {
        final String url, route;
        final int size;
        Offer(String url, String hash, int size) {
            this.url = url;
            this.route = LOCAL + "package/" + hash + ".tgz";
            this.size = size;
        }
    }
    private volatile Offer lastOffer;

    static boolean isArchive(String url) {
        return url.matches("https://files\\.pythonhosted\\.org/packages/[a-f0-9]{2}/[a-f0-9]{2}/[a-f0-9]{60}/wh40kdc-1\\.[0-9]{1,4}\\.[0-9]{1,4}\\.tar\\.gz");
    }

    /** Register only the one active sdist announced by the fixed package index.
     * JS additionally verifies the version, digest, inner file and data schema. */
    private static Offer offer(byte[] bytes) throws JSONException {
        JSONObject p = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
        JSONObject info = p.getJSONObject("info");
        String version = info.getString("version");
        if (!"wh40kdc".equals(info.getString("name")) || info.optBoolean("yanked", false)
                || !version.matches("1\\.(?:0|[1-9][0-9]{0,3})\\.(?:0|[1-9][0-9]{0,3})")) return null;
        String name = "wh40kdc-" + version + ".tar.gz";
        JSONArray files = p.getJSONArray("urls");
        if (files.length() > 100) return null;
        Offer candidate = null;
        for (int i = 0; i < files.length(); i++) {
            JSONObject file = files.getJSONObject(i);
            if (!"sdist".equals(file.optString("packagetype"))) continue;
            String url = file.getString("url");
            long length = file.getLong("size");
            String hash = file.getJSONObject("digests").getString("sha256");
            if (candidate != null || file.optBoolean("yanked", true)
                    || !name.equals(file.getString("filename")) || !url.endsWith("/" + name)
                    || !isArchive(url) || length <= 0 || length > MAX_ARCHIVE || !hash.matches("[a-f0-9]{64}")) {
                return null;
            }
            candidate = new Offer(url, hash, (int) length);
        }
        return candidate;
    }

    private static byte[] get(String url, int limit, boolean exact) throws IOException {
        HttpsURLConnection remote = (HttpsURLConnection) new URL(url).openConnection();
        try {
            remote.setInstanceFollowRedirects(false);
            remote.setRequestMethod("GET");
            remote.setConnectTimeout(15000);
            remote.setReadTimeout(25000);
            remote.setUseCaches(false);
            remote.setRequestProperty("Accept-Encoding", "identity");
            remote.setRequestProperty("User-Agent", "RosterLab/0.2.8");
            if (remote.getResponseCode() != 200) throw new IOException("Unexpected status");
            long size = remote.getContentLengthLong();
            if (size > limit || (exact && size >= 0 && size != limit)) throw new IOException("Unexpected size");
            try (InputStream in = remote.getInputStream()) {
                if (exact) {
                    byte[] data = new byte[limit];
                    int n = 0;
                    while (n < limit) {
                        int count = in.read(data, n, limit - n);
                        if (count < 0) throw new IOException("Incomplete file");
                        n += count;
                    }
                    if (in.read() != -1) throw new IOException("Oversize file");
                    return data;
                }
                ByteArrayOutputStream result = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int count;
                while ((count = in.read(chunk)) != -1) {
                    if (result.size() + count > limit) throw new IOException("Oversize index");
                    result.write(chunk, 0, count);
                }
                return result.toByteArray();
            }
        } finally { remote.disconnect(); }
    }

    WebResourceResponse fetch(String path) {
        try {
            byte[] bytes;
            boolean json = false;
            if (path.equals(LOCAL + "wh40kdc.json")) {
                lastOffer = null;
                bytes = get(INDEX, 1024 * 1024, false);
                lastOffer = offer(bytes);
                json = true;
            } else if (path.equals(LOCAL + "app-release.json")) {
                bytes = get(APP, 256 * 1024, false);
                json = true;
            } else if (path.equals(LOCAL + "event-companion.pdf")) {
                bytes = get(COMPANION, COMPANION_LENGTH, true);
            } else if (path.equals(LOCAL + "community.tgz")) {
                bytes = get(UPSTREAM, SOURCE_BYTES, true);
            } else {
                Offer selected = lastOffer;
                if (selected == null || !path.equals(selected.route)) return null;
                bytes = get(selected.url, selected.size, true);
            }
            HashMap<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(json ? "application/json" : "application/octet-stream",
                    json ? "utf-8" : null, 200, "OK", headers, new ByteArrayInputStream(bytes));
        } catch (IOException | JSONException | SecurityException e) {
            return new WebResourceResponse("text/plain", "utf-8", 502, "Source unavailable",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }
}
