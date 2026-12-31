"""Offline browser test for downloads, switching, storage and error recovery.

All HTTPS requests are intercepted. Set ROSTERLAB_ARCHIVE to test a successful
response using the verified archive on your machine. The repository has none.
"""
import json
import os
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
PAGE = ROOT / "dist/RosterLab-v0.2.8.html"
ARCHIVE = os.getenv("ROSTERLAB_ARCHIVE")
INDEX = "https://pypi.org/pypi/wh40kdc/json"
BASE = "https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz"


def metadata(version, url, size, digest):
    return {"info": {"name": "wh40kdc", "version": version, "yanked": False},
            "urls": [{"packagetype": "sdist", "filename": url.split("/")[-1], "yanked": False,
                      "url": url, "size": size, "digests": {"sha256": digest}}]}


BASE_INFO = metadata("1.6.2", BASE, 2358249, "4f396137cc088c670ec78bdd405a2e1a04df012db885557b2832d00f9bd90dd8")


def run(browser, width):
    ctx = browser.new_context(viewport={"width": width, "height": 844}, has_touch=True)
    errors, requests, pending = [], [], []
    mode = "unavailable"

    def intercept(route):
        url = route.request.url
        requests.append(url)
        if url not in [INDEX, BASE]:
            errors.append("Unexpected network request " + url[:75])
            return route.abort()
        if mode == "slow":
            pending.append(route)
            return
        if mode == "unavailable":
            return route.abort("internetdisconnected")
        if url == INDEX:
            return route.fulfill(status=200, json=BASE_INFO, headers={"Access-Control-Allow-Origin": "*"})
        body = Path(ARCHIVE).read_bytes()
        if mode == "corrupt":
            body = body[:-1] + bytes([body[-1] ^ 1])
        route.fulfill(status=200, body=body, headers={"Access-Control-Allow-Origin": "*",
                                                      "Content-Type": "application/octet-stream"})

    ctx.route("https://**/*", intercept)

    def tab():
        p = ctx.new_page()
        p.set_default_timeout(11000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("dialog", lambda d: d.accept())
        p.goto(PAGE.as_uri())
        p.locator("#rows").wait_for()
        return p

    p = tab()

    def click(action, page=p):
        scope = page.locator("dialog[open]") if page.locator("dialog[open]").count() else page
        el = scope.locator('[data-a="' + action + '"]:visible').first
        if width < 800:
            el.tap()
        else:
            el.click()

    def check(title, page=p):
        page.locator(".pack-strip strong").filter(has_text=title).wait_for()
        assert page.locator("#rows .rlname").count() == 5
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    check("虚构数据")
    assert not requests
    click("online")
    p.locator("dialog .src-error").wait_for()
    assert len(requests) == 1
    assert p.locator("dialog .src-error").inner_text().find("PyPI") >= 0
    click("close")
    check("虚构数据")
    mode = "slow"
    click("online")
    p.locator("dialog progress").wait_for()
    for _ in range(40):
        if pending:
            break
        p.wait_for_timeout(50)
    assert pending
    click("close")
    pending.pop().abort()
    check("虚构数据")
    p.reload()
    check("虚构数据")
    assert len(requests) == 2
    if ARCHIVE:
        # Start with a separate manual pack, just as an existing v0 user may.
        demo = json.loads((ROOT / "demo.json").read_text("utf8"))
        demo.update(id="test-keep", title="手动包留存测试")
        p.locator("#packfile").set_input_files({"name": "local.json", "mimeType": "application/json",
                                                "buffer": json.dumps(demo).encode()})
        check("手动包留存测试")
        stale = tab()
        mode = "corrupt"
        click("online")
        p.locator("dialog .src-error").filter(has_text="SHA-256").wait_for()
        click("close")
        check("手动包留存测试")
        mode = "ok"
        click("online")
        check("实战数据")
        assert requests == [INDEX, INDEX, INDEX, BASE, INDEX, BASE]
        p.reload()
        check("实战数据")
        assert requests == [INDEX, INDEX, INDEX, BASE, INDEX, BASE]
        assert p.locator(".pack-strip").get_by_text("Powered by 40kdc-data", exact=False).count()
        click("packs", stale)
        click("backpack", stale)
        stale.locator(".modal-message").filter(has_text="另一窗口").wait_for()
        stale.close()
        p.reload()
        check("实战数据")
        click("compare")
        click("launch")
        if p.locator("dialog[open] [data-a=go]").count():
            click("go")
        matrix = p.frame_locator("#matrix")
        matrix.locator("table#matrix tbody td").first.wait_for()
        assert matrix.locator("table#matrix tbody tr").count() == 3
        assert matrix.locator("a[href='https://40kdc.alpacasoft.dev/']").count() == 1
        click("compare")
        click("home")
        click("packs")
        mode = "unavailable"
        click("online")
        p.locator("dialog .src-error").wait_for()
        click("close")
        check("实战数据")
        click("packs")
        click("resumePack")
        check("手动包留存测试")
        click("packs")
        click("backpack")
        check("虚构数据")
        click("cached")
        check("实战数据")
        click("packs")
        click("backpack")
        check("虚构数据")
        # Disk path must apply exactly the same verification as the GET.
        click("packs")
        with p.expect_file_chooser() as chooser:
            click("choosearchive")
        chooser.value.set_files(Path(ARCHIVE))
        check("实战数据")
        assert requests == [INDEX, INDEX, INDEX, BASE, INDEX, BASE, INDEX]
    assert not errors, errors
    print("PASS", width, "px", "all source tests" if ARCHIVE else "offline failure and cancel")
    ctx.close()


if __name__ == "__main__":
    subprocess.run([sys.executable, "build.py"], cwd=ROOT, check=True, env={**os.environ, "ROSTERLAB_EMBED": ""})
    with sync_playwright() as driver:
        chrome = driver.chromium.launch(headless=True, executable_path=os.getenv("CHROME_PATH"))
        for size in [1366, 390, 320]:
            run(chrome, size)
        chrome.close()
