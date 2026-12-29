"""Exercise a hypothetical new FAQ, failure, offline restore and app check.

Uses a verified external archive in memory. No modified data is written to disk
or uploaded. PyPI and GitHub are intercepted before the browser makes a request.
"""
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
from playwright.sync_api import sync_playwright

from source_browser_test import ROOT, PAGE, BASE_INFO, ARCHIVE, BASE, INDEX, metadata

GH = "https://api.github.com/repos/Harugasuki1104/roster-lab/releases/latest"
REPO = "https://github.com/Harugasuki1104/roster-lab"
TEST_VERSION = "1.82.0"
TEST_DAY = "2027-01-19"
TEST_URL = BASE.replace("1.6.2", TEST_VERSION)
CORS = {"Access-Control-Allow-Origin": "*"}


def make_test_release():
    original = Path(ARCHIVE).read_bytes()
    assert sha256(original).hexdigest() == BASE_INFO["urls"][0]["digests"]["sha256"]
    with tarfile.open(fileobj=BytesIO(original), mode="r:gz") as t:
        raw = json.load(t.extractfile("wh40kdc-1.6.2/src/wh40kdc/_bundle.json"))
    raw["game_versions"].append({"edition": "11th", "dataslate": TEST_DAY, "effective_date": TEST_DAY})
    for u in raw["units"]:
        if u["game_version"]["dataslate"] == "2026-12-09":
            u["game_version"]["dataslate"] = TEST_DAY
        if u["id"] == "shield-captain":
            u["points"][0]["cost"] += 17
        if u["id"] == "gretchin":
            u["points"] = []
    body = json.dumps(raw, ensure_ascii=False, separators=(",", ":")).encode()
    buf = BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", compresslevel=2) as tar:
        entry = tarfile.TarInfo("wh40kdc-" + TEST_VERSION + "/src/wh40kdc/_bundle.json")
        entry.size = len(body)
        tar.addfile(entry, BytesIO(body))
    future = buf.getvalue()
    return original, future, metadata(TEST_VERSION, TEST_URL, len(future), sha256(future).hexdigest())


def run(browser, width, sample):
    ctx = browser.new_context(viewport={"width": width, "height": 844}, has_touch=width < 800)
    stage, requests, errors = "base", [], []
    old, new, test_index = sample or (None, None, None)

    def intercept(route):
        req = route.request
        url = req.url
        requests.append(url)
        if req.method != "GET" or req.post_data or "referer" in req.headers or "cookie" in req.headers:
            errors.append("unexpected request metadata")
            return route.abort()
        if url == GH:
            if stage == "down":
                return route.fulfill(status=503, headers=CORS, body="unavailable")
            return route.fulfill(status=200, headers=CORS, json={
                "tag_name": "v0.29.1", "draft": False, "prerelease": False,
                "html_url": REPO + "/releases/tag/v0.29.1"
            })
        if url == INDEX:
            return route.fulfill(status=200, json=BASE_INFO if stage == "base" else test_index, headers=CORS)
        if url == BASE and old:
            return route.fulfill(status=200, body=old, headers=CORS)
        if url == TEST_URL and new:
            if stage == "down":
                return route.abort("internetdisconnected")
            return route.fulfill(status=200, body=(new[:-1] + bytes([new[-1] ^ 7])) if stage == "bad" else new,
                                 headers=CORS)
        errors.append("unexpected network request " + url[:70])
        route.abort()

    ctx.route("https://**/*", intercept)

    def tab():
        p = ctx.new_page()
        p.set_default_timeout(15000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("dialog", lambda d: d.accept())
        p.goto(PAGE.as_uri())
        p.locator("#rows").wait_for()
        return p

    page = tab()

    def click(action):
        modal = page.locator("dialog[open]")
        scope = modal if modal.count() else page
        el = scope.locator('[data-a="' + action + '"]:visible').first
        if width < 800:
            el.tap()
        else:
            el.click()

    def check(day, number, count=5):
        page.locator(".pack-strip.src-ready strong").filter(has_text=day).wait_for()
        page.locator("#rows .number").first.filter(has_text=str(number)).wait_for()
        assert page.locator("#rows .rlname").count() == count
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors, errors

    assert not requests
    click("appupdates")
    page.locator("#app-check-result").filter(has_text="发现新版本 v0.29.1").wait_for()
    assert page.locator("dialog .rl-release-link").get_attribute("href") == REPO + "/releases/latest"
    click("close")
    stage = "down"
    click("appupdates")
    page.locator("#app-check-result").filter(has_text="暂时无法查询").wait_for()
    assert page.locator("dialog .rl-release-link").is_visible()
    click("close")
    assert requests == [GH, GH] and not errors, (requests, errors)
    if not sample:
        print("PASS", width, "px · GitHub version and failure links")
        ctx.close()
        return

    stage = "base"
    click("online")
    check("2026-12-09", 685)
    assert requests[-2:] == [INDEX, BASE]
    click("online")
    page.locator("dialog .src-ok").wait_for()
    assert requests[-1] == INDEX and requests.count(BASE) == 1
    click("close")
    # Keep a real user-created record across the change in both directions.
    click("more")
    click("copy")
    page.locator(".unitpage").wait_for(state="attached")
    click("home")
    check("2026-12-09", 685, 6)
    assert "副本" in page.locator("#rows .rlname").first.inner_text()

    stage = "bad"
    click("online")
    page.locator("dialog .src-error").filter(has_text="SHA-256").wait_for()
    click("close")
    check("2026-12-09", 685, 6)
    # Trigger an actual IndexedDB transaction abort in this isolated test page.
    stage = "new"
    page.evaluate("""() => {
      const original = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function(value, key) {
        if (this.name === 'packs' && key === 'community:active') {
          IDBObjectStore.prototype.put = original;
          throw new DOMException('qa', 'QuotaExceededError');
        }
        return original.call(this, value, key);
      }
    }""")
    click("online")
    page.locator("dialog .src-error").filter(has_text="空间不足").wait_for()
    page.close()
    page = tab()
    check("2026-12-09", 685, 6)
    assert page.locator('[data-a="rollback"]').count() == 0
    click("online")
    check(TEST_DAY, 702, 6)
    assert "1014" in page.locator(".pack-strip").inner_text()
    assert "副本" in page.locator("#rows .rlname").first.inner_text()
    assert requests[-2:] == [INDEX, TEST_URL]
    stage = "base"
    click("online")
    page.locator("dialog .src-error").filter(has_text="早于已安装").wait_for()
    click("close")
    check(TEST_DAY, 702, 6)
    saved_requests = requests[:]
    page.close()
    stage = "down"
    ctx.set_offline(True)
    page = tab()
    check(TEST_DAY, 702, 6)
    click("packs")
    assert "价目变化" in page.locator(".src-history").inner_text()
    assert "回退上一版" in page.locator(".src-history").inner_text()
    click("rollback")
    check("2026-12-09", 685, 6)
    click("packs")
    assert "恢复较新版" in page.locator(".src-history").inner_text()
    click("rollback")
    check(TEST_DAY, 702, 6)
    assert requests == saved_requests
    click("compare")
    click("launch")
    if page.locator("dialog[open] [data-a=go]").count():
        click("go")
    page.frame_locator("#matrix").locator("table#matrix tbody td").first.wait_for()
    assert not errors, errors
    print("PASS", width, "px · new FAQ, same version, corrupt file, quota, stale release, retained user roster, offline rollback and matrix")
    ctx.close()


if __name__ == "__main__":
    subprocess.run([sys.executable, "build.py"], cwd=ROOT, check=True, env={**os.environ, "ROSTERLAB_EMBED": ""})
    fixture = make_test_release() if ARCHIVE else None
    with sync_playwright() as driver:
        chrome = driver.chromium.launch(headless=True, executable_path=os.getenv("CHROME_PATH"))
        for size in [1366, 390, 320]:
            run(chrome, size, fixture)
        chrome.close()
