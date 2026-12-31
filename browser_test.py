"""Offline desktop and touch smoke tests. Uses a fresh temporary browser profile."""
from pathlib import Path
import os
import subprocess
import sys
import tempfile
import json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
PAGE = ROOT / 'dist/RosterLab-v0.2.8.html'


def exercise(browser, width, folder):
    ctx = browser.new_context(viewport={'width': width, 'height': 844}, has_touch=True,
                              offline=True, accept_downloads=True)
    t = ctx.new_page()
    t.set_default_timeout(8000)
    errors = []
    t.on('pageerror', lambda e: errors.append(str(e)))
    t.on('dialog', lambda d: d.accept())
    t.goto(PAGE.as_uri())

    def click(action):
        b = t.locator('[data-a="' + action + '"]:visible').first
        if width < 800:
            b.tap()
        else:
            b.click()

    def expect_title(value):
        t.locator('.pack-strip').get_by_text(value, exact=False).first.wait_for()
        assert t.locator('#rows .rlname').count() == 5
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')

    expect_title('虚构数据')
    click('maps')
    t.locator('[data-map="choose"]').wait_for()
    assert not t.locator('#local-guide').count()
    for left in range(5):
        for right in range(left, 5):
            t.locator(f'[data-map="side0-{left}"]').click()
            t.locator(f'[data-map="side1-{right}"]').click()
            for k in range(3):
                t.locator(f'[data-map="layout{k}"]').click()
                page = 9 + (left * (11 - left) // 2 + right - left) * 3 + k
                assert t.locator('.bg-map-title a').get_attribute('href').endswith(f'#page={page}')
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
    t.locator('[data-map="expand"]').click()
    panel = t.locator('.bg-enlarge[open]')
    for key in ('turn', 'more', 'fit', 'shrink'):
        panel.locator(f'[data-map="{key}"]').click()
    t.locator('#mapfile').set_input_files({'name':'wrong.pdf', 'mimeType':'application/pdf','buffer':b'wrong'})
    t.locator('.bg-error').wait_for()
    click('home')
    expect_title('虚构数据')
    click('events')
    assert t.locator('dialog .pack-events a').count() == 5
    click('close')
    click('packs')
    with t.expect_download() as result:
        click('samplepack')
    file = folder / 'custom.json'
    result.value.save_as(file)
    assert json.loads(file.read_text('utf8'))['id'] != 'starter'
    with t.expect_file_chooser() as input_file:
        click('choosepack')
    input_file.value.set_files(file)
    expect_title('我的演练库')
    t.reload()
    expect_title('我的演练库')
    click('compare')
    click('launch')
    if t.locator('dialog[open] [data-a=go]').count():
        click('go')
    frame = t.frame_locator('#matrix')
    frame.locator('table#matrix tbody td').first.wait_for()
    assert frame.locator('table#matrix tbody tr').count() == 4
    click('compare')
    click('home')
    click('backup')
    with t.expect_download() as result:
        click('saveall')
    backup = folder / 'rosters.json'
    result.value.save_as(backup)
    assert len(json.loads(backup.read_text('utf8'))['rosters']) == 5
    click('close')
    click('packs')
    with t.expect_file_chooser() as picker:
        click('choosepack')
    picker.value.set_files(backup)
    t.locator('dialog .modal-message').wait_for()
    click('backpack')
    expect_title('虚构数据')
    click('packs')
    click('resumePack')
    expect_title('我的演练库')
    assert not errors, errors
    print('PASS', width, 'px, events, template, pack install, reload, offline matrix, backup, invalid JSON, switch')
    ctx.close()


if __name__ == '__main__':
    subprocess.run([sys.executable, 'build.py'], cwd=ROOT, check=True, env={**os.environ, "ROSTERLAB_EMBED": ""})
    with sync_playwright() as p, tempfile.TemporaryDirectory() as temp:
        browser = p.chromium.launch(headless=True, executable_path=os.getenv('CHROME_PATH'))
        for width in [1366, 390, 320]:
            exercise(browser, width, Path(temp))
        browser.close()
