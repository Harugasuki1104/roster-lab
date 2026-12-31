"""Exercise the local file with realistic duplicate squads, touch and desktop."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

HTML=Path(__file__).resolve().parent/'dist/RosterLab-v0.2.8.html'


def check(browser,width,tmp):
    touch=width<760
    ctx=browser.new_context(viewport={'width':width,'height':844 if touch else 920},
                            has_touch=touch,offline=True)
    p=ctx.new_page()
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
    p.on('dialog',lambda d:d.accept())
    loc=p.locator

    def click(x):
        x.tap() if touch else x.click()

    def hit(a,v=None):
        sel=f'[data-a="{a}"]'+(f'[data-v="{v}"]' if v is not None else '')
        click(loc(sel+':visible').first)

    def board(i):
        click(loc(f'[data-field="rideboard:{i}"]'))

    def go():
        p.goto(HTML.as_uri())
        loc('.pack-strip.src-ready').wait_for()

    def reopen():
        p.reload()
        loc('.pack-strip.src-ready').wait_for()
        click(loc('#rows .rlname').filter(has_text='搭乘演练'))

    def add(en):
        loc('[data-field=search]').fill(en)
        row=loc('#picker .pick-row').filter(has=loc('small[lang=en]').get_by_text(en,exact=True))
        if not row.count():
            row=loc('#picker .pick-row').filter(has_text=en)
        assert row.count()==1,(en,row.count())
        click(row if row.get_attribute('data-a')=='add' else row.locator('[data-a=add]'))

    def snap(name):
        assert not errors,errors
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        bad=p.evaluate("""[...document.querySelectorAll('dialog .body,.ride-panel,.ride-option,.ride-unit,.ride-link,.ride-gun,.ride-vehicle,.unitlist')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.scrollWidth,e.clientWidth])""")
        assert not bad,bad
        if os.getenv('LAB_QA'):
            p.wait_for_timeout(240)
            p.screenshot(path=Path(os.environ['LAB_QA'])/f'{name}-{width}.png')

    def adjust(key,dir='plus'):
        click(loc(f'.step-line[data-item="{key}"]:visible [data-dir={dir}]').last)
        assert not loc('dialog[open]').count()

    def guns():
        return loc('.ride-gun output').all_inner_texts()

    try:
        go()
        hit('new')
        loc('[data-field=faction]').select_option(label='星际战士')
        loc('[data-field=chapter]').select_option(label='火蜥蜴')
        loc('[data-field=name]').fill("搭乘演练")
        click(loc('[data-field=det][value="钢铁风暴矛头"]'))
        hit('apply')
        if touch:
            hit('addunit')
        for name in ['Impulsor']*2+['Eradicator Squad with Melta Rifles']*2:
            add(name)
        hit('pickdone')
        hit('unit',1)
        adjust('ironhailskytalonarray')
        if touch:
            hit('outline')
        hit('unit',2)
        adjust('multimelta')
        assert loc('.step-alert:visible').count()
        adjust('meltarifle','minus')
        assert not loc('.step-alert:visible').count()
        if touch:
            hit('outline')
        hit('embark',-1)
        sel=loc('[data-field=ridevehicle]')
        assert '90 分' in sel.locator('option').first.inner_text()
        assert '95 分' in sel.locator('option').last.inner_text()
        board(2)
        assert loc('.ride-meter strong').all_inner_texts()==['6 / 7','3 / 7']
        click(loc('.ride-guns summary'))
        assert guns()==['1','2','0'],guns()
        snap('ride-guns')
        hit('ridegun','2:1:-1')
        assert guns()==['1','1','0']
        hit('ridegun','2:2:1')
        assert guns()==['1','1','1']
        hit('rideauto',2)
        assert guns()==['1','2','0']
        click(loc('[data-field="ridefire:2"]'))
        assert not guns() and loc('.ride-meter strong').last.inner_text()=='0 / 7'
        click(loc('[data-field="ridefire:2"]'))
        board(3)
        assert '超过容量' in loc('.ride-panel').inner_text()
        board(3)
        sel.select_option('1')
        board(3)
        snap('ride-cabin')
        hit('ridesave')
        assert loc('.unitlist .ride-tag').count()==4
        snap('ride-list')
        reopen()
        hit('unit',3)
        hit('embark',3)
        assert sel.input_value()=='1'
        assert loc('[data-field="rideboard:3"]').is_checked()
        sel.select_option('0')
        board(3)
        assert '超过容量' in loc('.ride-panel').inner_text()
        hit('close')
        hit('embark',3)
        assert sel.input_value()=='1'
        hit('close')
        if touch:
            hit('outline')
        hit('unit',0)
        adjust('stormbolters')
        assert loc('.step-alert:visible').count()
        snap('ride-invalid')
        reopen()
        assert loc('.unitlist .ride-tag').count()==4
        notes=loc('.roster-notes' if touch else 'main > .notice').first
        assert '军表应指定一名主将' in notes.text_content()
        assert '风暴爆弹枪' in notes.text_content() and '现有 2 件' in notes.text_content()
        hit('raw')
        assert '纯文本不含搭乘与射击孔选枪' in loc('dialog').inner_text()
        hit('close')
        hit('compare')
        for side in ('A','B'):
            field=loc('[data-field='+side+']')
            field.select_option(value=field.locator('option').filter(has_text='搭乘演练').get_attribute('value'))
        hit('launch')
        assert not loc('dialog[open]').count(),loc('dialog').inner_text()
        mat=p.frame_locator('#matrix')
        mat.locator('table#matrix tbody td').first.wait_for()
        assert mat.locator('table#matrix tbody td').count()==36
        assert mat.locator('.deck-axis').count()==4
        assert mat.locator('table#matrix thead th .compactText').is_visible()==touch
        assert mat.locator('table#matrix thead th .desktopText').is_visible()!=touch
        assert '1＋3' in mat.locator('table#matrix tbody tr').nth(4).inner_text()
        assert '射击孔' in mat.locator('table#matrix tbody tr').nth(4).inner_text()
        snap('ride-matrix')
        click(mat.locator('#m4-0'))
        if touch:
            click(mat.locator('#breakdown'))
        data=mat.locator('.colwide tbody').inner_text()
        assert '多管热熔' in data and '热熔步枪' in data and '爆弹手枪' not in data and '猎手档' in data,data
        assert '钢铁风暴共用' in mat.locator('.deck-note').inner_text()
        snap('ride-detail')
        if touch:
            mat.locator('#resultPanel').evaluate('(e)=>e.close()')
        with p.expect_download() as download:
            hit('exportmatrix')
        out=Path(tmp)/f'deck-{width}.html'
        download.value.save_as(out)
        p.goto(out.as_uri())
        loc('table#matrix tbody td').first.wait_for()
        assert loc('.deck-axis').count()==4
        assert loc('#m0-4').inner_text()==loc('#m0-0').inner_text()
        assert loc('#m4-0').inner_text()!=loc('#m0-0').inner_text()
        click(loc('#direction'))
        assert loc('#m4-0').inner_text()==loc('#m0-0').inner_text()
        assert loc('#m0-4').inner_text()!=loc('#m0-0').inner_text()
        snap('ride-export')
        print('PASS',width,'two vehicles, two squads, overcapacity, custom, cancel, save, copy, 6x6, both axes, offline export')
    except Exception:
        print('FAILED',width,errors,loc('body').inner_text()[-270:])
        if os.getenv('LAB_QA'):
            p.screenshot(path=Path(os.environ['LAB_QA'])/f'issue-ride-{width}.png')
        raise
    finally:
        ctx.close()


if __name__=='__main__':
    with TemporaryDirectory() as tmp,sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path=os.environ.get('CHROME_PATH'))
        for width in (390,1366,320):
            check(browser,width,tmp)
        browser.close()
