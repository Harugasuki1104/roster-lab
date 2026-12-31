"""Offline end-to-end checks of the packaged roster editor. Run after a bundled build."""
import os
import re
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
PAGE = ROOT / 'dist/RosterLab-v0.2.8.html'


def exercise(browser, width, height):
    touch = width <= 900
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  has_touch=touch, offline=True)
    page = context.new_page()
    page.set_default_timeout(5000)
    errors, requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
    page.on('dialog', lambda dialog: dialog.accept())
    find = page.locator
    search = find('[data-field=search]')
    teams = find('.unitlist [data-a=unit]')

    def hit(node):
        node.tap() if touch else node.click()

    def action(name, value=None, parent=''):
        sel = f'[data-a="{name}"]'
        if value is not None:
            sel += f'[data-v="{value}"]'
        hit(find(f'{parent} {sel}:visible'.strip()).first)

    def tag(key):
        action('picktag', key)

    def add(name):
        term = find('small[lang=en]').filter(has_text=re.compile('^' + re.escape(name) + '$'))
        row = find('#picker .pick-row').filter(has=term)
        assert row.count() == 1, (name, row.count())
        node = row if row.get_attribute('data-a') == 'add' else row.locator('[data-a=add]')
        hit(node)

    def frame(kind):
        find('html[data-screen="' + kind + '"]').wait_for()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        assert page.evaluate("""[...document.querySelectorAll('#dialog[open],#dialog[open] .body,#dialog[open] .foot')].every(x=>x.scrollWidth<=x.clientWidth+1)""")
        assert not errors and not requests, (errors, requests)

    def visible_item(k):
        page.wait_for_function("""k=>{
         const item=document.querySelectorAll('.unitlist [data-a=unit]')[k].getBoundingClientRect();
         const nav=document.querySelector('header nav').getBoundingClientRect();
         const end=nav.top>innerHeight/2?nav.top:innerHeight;
         return item.bottom<=end+1 && item.top>=0
        }""", arg=k)

    try:
        page.goto(PAGE.as_uri())
        find('.pack-strip.src-ready').wait_for()
        action('new')
        find('[data-field=faction]').select_option(label='星际战士')
        find('[data-field=name]').fill('测试编组')
        action('apply')
        if touch:
            frame('editor')
            assert not find('dialog[open]').count()
            assert find('.start-list').is_visible() and not find('.unitpage').is_visible()
            action('addunit')
        find('dialog[open] #picker').wait_for()
        frame('editor')
        total = find('#picker .pick-row').count()
        assert total > 20
        tag('hq')
        assert '领导与辅助' in find('.pick-result').inner_text()
        n = find('#picker .pick-row').count()
        search.fill('旗手')
        assert 'Ancient in Terminator Armour' in find('#picker').inner_text()
        search.fill('Lieutenant')
        assert '副官' in find('#picker').inner_text()
        search.fill('')
        tag('nonhq')
        assert find('[data-v=hq]').get_attribute('aria-pressed') == 'false'
        assert find('#picker .pick-row').count() + n == total
        tag('INFANTRY')
        tag('BATTLELINE')
        search.fill('仲裁者')
        add('Assault Intercessor Squad')
        add('Assault Intercessor Squad')
        assert '共 160 分' in find('#picker').inner_text()
        assert find('.pick-total b').inner_text() == '160'
        tag('')
        assert find('[data-v=INFANTRY]').get_attribute('aria-pressed') == 'true'
        assert find('[data-v=nonhq]').get_attribute('aria-pressed') == 'false'
        tag('VEHICLE')
        assert find('#picker .empty').is_visible()
        action('pickreset', parent='.pick-search')
        assert find('#picker .pick-row').count() == total
        tag('VEHICLE')
        search.fill('Astraeus')
        add('Astraeus')
        assert '550 分' in find('.picked').inner_text() and '再加 650 分' in find('.picked').inner_text()
        action('pickreview', parent='.foot')
        assert find('.picked').count() == 2
        action('pickless')
        assert find('.pick-total b').inner_text() == '630'
        action('pickreview', parent='.foot')
        assert search.input_value() == 'Astraeus'
        assert find('[data-v=VEHICLE]').get_attribute('aria-pressed') == 'true'
        action('pickdone')
        frame('editor')
        assert teams.count() == 2 and find('.summary strong').inner_text() == '630'
        if touch:
            visible_item(1)
            assert not find('.unitpage').is_visible()
        action('addunit')
        hit(find('[data-field=all]'))
        tag('VEHICLE')
        find('[data-field=allygroup]').select_option('knights')
        assert '侍从' in find('#picker').inner_text()
        frame('editor')
        action('add', parent='#picker')
        assert find('#picker .pick-row:disabled').count()
        action('close')
        assert teams.count() == 2 and find('.summary strong').inner_text() == '630'
        action('unit', 0)
        frame('unit')
        if touch:
            action('unittools')
        action('rebind')
        assert not find('[data-a=pickdone]').count()
        search.fill('Outrider')
        tag('MOUNTED')
        assert 'Outrider Squad' in find('#picker').inner_text()
        action('close')
        assert teams.count() == 2 and find('.summary strong').text_content() == '630'
        action('addunit')
        tag('INFANTRY')
        tag('BATTLELINE')
        search.fill('Heavy Intercessor')
        for _ in range(4):
            add('Heavy Intercessor Squad')
        action('pickdone')
        frame('editor')
        assert teams.count() == 6 and find('.summary strong').inner_text() == '1090'
        if touch and height > 650:
            visible_item(5)
        if touch:
            action('unit', 5)
            frame('unit')
            action('addunit')
            tag('hq')
            search.fill('Ancient')
            add('Ancient in Terminator Armour')
            action('pickdone')
            frame('editor')
            visible_item(6)
            assert teams.count() == 7
            action('checkunit')
            frame('unit')
            assert '终结者装甲旗手' in find('.member.current h2').inner_text()
            page.go_back()
            frame('editor')
            action('addunit')
            tag('MOUNTED')
            action('add', parent='#picker')
            page.go_back()
            find('dialog').wait_for(state='hidden')
            frame('editor')
            assert teams.count() == 7
        page.reload()
        find('.pack-strip.src-ready').wait_for()
        action('edit', 0)
        frame('editor')
        assert teams.count() == (7 if touch else 6)
        assert find('.summary strong').inner_text() == ('1185' if touch else '1090')
        assert find('h1').inner_text() == '测试编组'
        if touch:
            assert not find('.unitpage').is_visible()
        print('PASS', width, height, 'list, filters, multi-pick, tiers, allies, rebind, back, reload')
    except Exception:
        print('Failed', width, height, errors, requests, find('body').inner_text()[-480:])
        raise
    finally:
        context.close()


if __name__ == '__main__':
    with sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, executable_path=os.getenv('CHROME_PATH'))
        for wh in [(390, 844), (320, 640), (844, 390), (1366, 900)]:
            exercise(browser, *wh)
        browser.close()
