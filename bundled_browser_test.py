"""Black-box tests for the offline HTML shipped inside the signed APK as well.
Run with ROSTERLAB_EMBED pointing to the pinned archive. Does not use a profile.
"""
from pathlib import Path
import os
import subprocess
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
PAGE = ROOT / 'dist/RosterLab-v0.2.8.html'


def exercise(browser, width):
    context = browser.new_context(viewport={'width': width, 'height': 862},
                                  has_touch=width < 800, offline=True)
    page = context.new_page()
    errors, visits = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda r: visits.append(r.url) if r.url.startswith('http') else None)
    page.on('dialog', lambda dialog: dialog.accept())
    page.set_default_timeout(7500)
    find = page.locator

    def hit(node):
        node.tap() if width < 800 else node.click()

    def act(s):
        hit(find('[data-a="' + s + '"]:visible').first)

    def pk(k, value=None):
        selector = '[data-pk="' + k + '"]'
        if value is not None:
            selector += '[data-v="' + str(value) + '"]'
        hit(find(selector + ':visible').first)

    def choose(i, name, join=False, library=False):
        pk('join' if join else 'pick', i)
        if library:
            hit(find('[data-pksrc=library]'))
        find('.pk-search input').fill(name)
        hit(find('button.pk-choice').first)

    def tidy():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert not errors, errors
        assert not visits, visits

    def run():
        pk('run')
        find('.pk-metrics').wait_for()
        tidy()
        return find('.pk-metrics strong').all_text_contents()

    def board(k):
        hit(find('[data-map="' + k + '"]:visible').first)

    try:
        page.goto(PAGE.as_uri())
        find('.pack-strip.src-ready').wait_for()
        assert '1.6.3' in find('.pack-strip').inner_text()
        assert '1015' in find('.pack-strip').inner_text()
        original = find('#rows .rlname').all_text_contents()
        assert len(original) == 5
        page.reload()
        find('.pack-strip.src-ready').wait_for()
        tidy()
        act('duel')
        choose(0, '锤头鲨')
        assert '锤头鲨炮艇' in find('.pk-team-A').inner_text()
        pk('kit', 0)
        rail = find('#dialog .step-line[data-item=railgun]')
        assert rail.count() == 1 and not rail.locator('details.step-weapon').evaluate('n => n.open')
        hit(rail.locator('.step-weapon>summary'))
        for label in ['磁轨炮', 'Railgun', '毁灭伤害', 'DEVASTATING WOUNDS']:
            assert label in find('#dialog').inner_text()
        hit(find('[data-kit-action=accept]'))
        tidy()
        pk('pick', 0)
        find('.pk-search input').fill('Allarus')
        hit(find('.pk-widen'))
        assert find('.pk-rail [aria-pressed=true]').inner_text() == '全部阵营'
        hit(find('button.pk-choice').first)
        pk('join', 0)
        assert find('.pk-choice').count() == 2
        hit(find('.pk-choice').filter(has_text='图拉真'))
        choose(1, '突击终结者小队')
        choose(1, '终结者装甲旗手', True)
        choose(1, '终结者装甲连长', True)
        assert find('.pk-team-B .pk-members > div').count() == 3
        pk('remove', '1:2')
        hit(find('[data-pk-field="rule:shackle"]'))
        values = run()
        assert values == ['19.35', '5.76', '79.58%'], values
        for key in ['damage', 'kills', 'wounds', 'hits', 'saves']:
            pk('chart', key)
            pk('bar', 1)
            assert '至多 1' in find('.pk-percent').inner_text()
            pk('step', '1')
            assert '至少 2' in find('.pk-percent').inner_text()
            assert find('.pk-bars small').evaluate_all(
                "nodes=>nodes.every(x=>x.getBoundingClientRect().height<=14)")
            tidy()
        pk('kit', 0)
        find('[data-kit-field=kitsize]').select_option(index=1)
        hit(find('[data-kit-action=kitswap]').first)
        swap = find('.swap').filter(has_text='斧').first
        hit(swap.locator('[data-kit-action=kitapply]'))
        axe = find('#dialog .step-line[data-item=castellanaxe]')
        assert '堡主之斧' in axe.locator('.step-weapon>summary').inner_text() and axe.locator('output').inner_text() == '3'
        hit(find('[data-kit-action=accept]'))
        assert find('.pk-metrics').count() == 0
        assert '阿拉琉斯终结者 × 3' in find('.pk-team-A').inner_text()
        pk('dets', 0)
        hit(find('[data-kit-field=det][value="帝皇亲选"]'))
        assert find('[data-kit-field=det][value="帝谕使"]').is_disabled()
        hit(find('[data-kit-action=accept]'))
        hit(find('[data-pk-field="rule:chosen"]'))
        pk('phase', 'fight')
        hit(find('.pk-weapons summary'))
        first = find('.pk-gun b').first.inner_text()
        hit(find('.pk-gun [data-pk=down]').first)
        assert first != find('.pk-gun b').first.inner_text()
        hit(find('.pk-gun [data-pk=less]').first)
        assert '不参战' in find('.pk-gun').first.inner_text()
        pk('restoreGuns')
        pk('section', 'manual')
        find('[data-pk-field="attack:hitRR"]').select_option('failed')
        pk('manual', 'weapon')
        find('[data-pk-field="attack:attacks"]').select_option('D3')
        hit(find('[data-pk-field="attack:lethal"]'))
        pk('side', 1)
        find('[data-pk-field="defend:fnp"]').select_option('5')
        assert run() != values
        pk('swap')
        assert '终结者装甲旗手' in find('.pk-team-A').inner_text()
        pk('phase', 'shoot')
        run()
        pk('clear')
        assert find('.pk-metrics').count() == 0
        pk('undo')
        find('.pk-metrics').wait_for()
        choose(0, '特拉蒙', library=True)
        assert '实卡试算' in find('.pk-team-A').inner_text()
        run()
        act('home')
        assert find('#rows .rlname').all_text_contents() == original
        act('maps')
        board('side0-0')
        board('side1-4')
        board('layout0')
        assert find('[data-plate]').count() == 16 and find('[data-marker]').count() == 6
        assert '21 页' in find('.bg-map-title').inner_text()
        assert find('[data-map=view-map]').is_visible()
        assert find('[data-grid="1"]').count() == 1
        assert find('[data-dim]').count() >= 14
        assert '每格 1″' in find('.bg-caption').inner_text()
        board('view-terrain')
        assert not find('[data-dim]').count()
        board('view-measure')
        tidy()
        hit(find('[data-plate="0"] .board-plate').first)
        assert '1 / 16' in find('.map-dimension').inner_text()
        board('nextPlate')
        board('expand')
        board('turn')
        assert '2 / 16' in find('.map-dimension:visible').inner_text()
        board('shrink')
        find('.bg-grid > .bg-board').wait_for()
        tidy()
        act('compare')
        act('launch')
        if find('dialog[open] [data-a=go]').count():
            act('go')
        frame = page.frame_locator('#matrix')
        assert '3.64' in frame.locator('table#matrix tbody td').first.inner_text()
        hit(frame.locator('#rankBtn'))
        hit(frame.locator('[data-axis="B"]'))
        frame.locator('#rankUnit').select_option(index=1)
        hit(frame.locator('[data-match-row]').first)
        hit(frame.locator('[data-unit-axis="A"]').first)
        assert frame.locator('#rankPanel').is_visible()
        assert frame.locator('#rankUnit').input_value() == '0'
        tidy()
        print('PASS', width, 'px, offline bundle, PK, gear, 5 charts, 3-way attachment, maps, ranking')
    except Exception:
        print('Page errors', errors, 'requests', visits)
        print(find('body').inner_text()[-480:])
        raise
    finally:
        context.close()


if __name__ == '__main__':
    if not os.getenv('ROSTERLAB_EMBED'):
        sys.exit('Set ROSTERLAB_EMBED to the pinned archive or --fetch')
    subprocess.run([sys.executable, 'build.py'], cwd=ROOT, check=True)
    with sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, executable_path=os.getenv('CHROME_PATH'))
        for width in (1366, 390, 320):
            exercise(browser, width)
        browser.close()
