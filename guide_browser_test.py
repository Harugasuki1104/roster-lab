"""Offline manual regression test for the public HTML.

Build with ROSTERLAB_EMBED first. Set ROSTERLAB_GUIDE to your local English
Event Companion PDF. No PDF, screenshots or external connections are needed
in the source tree. CHROME_PATH can select a specific Chromium test build.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
HTML = ROOT / 'dist/RosterLab-v0.2.8.html'


def check(browser, manual):
    context = browser.new_context(viewport={'width': 360, 'height': 792},
                                  has_touch=True, offline=True)
    page = context.new_page()
    page.set_default_timeout(30000)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
    page.on('console', lambda m: errors.append(m.text) if 'ignoring errors' in m.text else None)

    # Directly use the built controls. Modern Playwright's visibility helper
    # itself requires checkVisibility(), absent on some supported WebViews.
    def enter():
        page.goto(HTML.as_uri())
        page.wait_for_function('()=>document.querySelector("#rows .rlname") !== null')
        page.evaluate('()=>document.querySelector("[data-a=maps]").click()')
        page.wait_for_function('()=>document.querySelector(".bg-board") !== null')

    def select(i, j, k):
        page.evaluate("""([i,j,k])=>{
          for (const key of ['side0-'+i,'side1-'+j,'layout'+k])
            document.querySelector('[data-map="'+key+'"]').click()
        }""", [i, j, k])

    def check_map(n):
        page.wait_for_function("""n=>{
          const el=document.querySelector('.bg-stage[data-kind=map] canvas');
          return !!document.querySelector('.bg-transfer.error') ||
            !!el && el.getAttribute('aria-label').includes('第 '+n+' 页')
        }""", arg=n)
        error = page.locator('.bg-transfer.error').all_inner_texts()
        assert not error, (n, error)
        # A completed render can still be an empty canvas if PDF.js swallowed
        # a font-buffer error. Check both deployments and the terrain colours.
        counts = page.evaluate("""()=>{
          const src=document.querySelector('.bg-stage[data-kind=map] canvas');
          const tile=document.createElement('canvas');
          tile.width=88;tile.height=120;
          const ctx=tile.getContext('2d');
          ctx.drawImage(src,0,0,88,120);
          const pixels=ctx.getImageData(0,0,88,120).data;
          let red=0,blue=0,green=0;
          for(let i=0;i<pixels.length;i+=4){
            const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
            if(r-g>60 && r-b>60)red++;
            if(b-r>50 && b-g>10)blue++;
            if(g-r>45 && g-b>10)green++;
          }
          return [red,blue,green];
        }""")
        assert min(counts) > 25, (n, counts)
        assert '已保存至本机' in page.locator('.bg-caption').inner_text()

    try:
        enter()
        select(1, 3, 2)
        page.wait_for_function('()=>!!document.querySelector("[data-map=view-map]:enabled")')
        page.evaluate('()=>document.querySelector(".bg-manual").scrollIntoView()')
        page.locator('#mapfile').set_input_files(str(manual))
        check_map(32)
        assert page.evaluate("""()=>{
          const rect=document.querySelector('.bg-window').getBoundingClientRect();
          return rect.top<innerHeight && rect.bottom>100
        }""")
        # A new document must reopen the IDB snapshot with no second file read.
        enter()
        page.wait_for_function('()=>!!document.querySelector(".bg-stage canvas,.bg-transfer.error")')
        n = 9
        for i in range(5):
            for j in range(i, 5):
                for k in range(3):
                    select(i, j, k)
                    check_map(n)
                    n += 1
        assert not requests and not errors, (requests, errors[:3])
        print('PASS', browser.version, 'manual selection, offline reload and 45 nonblank maps')
    finally:
        context.close()


if __name__ == '__main__':
    manual = Path(os.environ['ROSTERLAB_GUIDE']).resolve(strict=True)
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
        try:
            check(browser, manual)
        finally:
            browser.close()
