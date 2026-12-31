"""Offline, complete UI paths, including touch, armament persistence and PK."""
from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
HTML = ROOT / "dist/RosterLab-v0.2.8.html"


def check(browser, width):
    touch = width < 760
    cx = browser.new_context(viewport={"width": width, "height": 844 if touch else 945},
                             has_touch=touch, offline=True)
    p = cx.new_page()
    p.set_default_timeout(5200)
    errors, network = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: network.append(r.url) if r.url.startswith("http") else None)
    p.on("dialog", lambda d: d.accept())
    loc = p.locator

    def click(el):
        el.tap() if touch else el.click()

    def hit(a, v=None, kind="a"):
        sel = f'[data-{kind}="{a}"]' + (f'[data-v="{v}"]' if v is not None else "")
        click(loc(sel + ":visible").first)

    def pk(a, v=None):
        hit(a, v, "pk")

    def kit(a, v=None):
        hit(a, v, "kit-action")

    def tidy():
        assert not errors and not network, (errors, network)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        hidden = p.evaluate("""[...document.querySelectorAll('dialog[open] .body,.rule-section,.card-weapons,.trait-info,.step-line,.step-box,.step-detail,.step-group,.step-head,.step-actions')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.scrollWidth,e.clientWidth])""")
        assert not hidden, hidden

    def shot(name):
        tidy()
        if os.getenv("LAB_QA"):
            p.wait_for_timeout(290)
            p.screenshot(path=Path(os.getenv("LAB_QA"))/f"{name}-{width}.png")

    def add(label, query=None):
        loc('[data-field=search]').fill(query or label)
        row = loc("#picker .pick-row").filter(has=loc('small[lang=en]').filter(has_text=re.compile('^'+re.escape(label)+'$')))
        assert row.count() == 1, (label, row.count())
        click(row if row.get_attribute("data-a") == "add" else row.locator("[data-a=add]"))

    def start():
        p.goto(HTML.as_uri())
        loc(".pack-strip.src-ready").wait_for()

    def home():
        p.reload()
        loc(".pack-strip.src-ready").wait_for()

    def row(k):
        return loc('.step-line[data-item="'+k+'"]:visible').first

    def n(k):
        return int(row(k).locator("output").inner_text().strip("× "))

    def open_line(k):
        click(row(k).locator(".step-weapon>summary"))
        row(k).locator(".step-detail").wait_for()

    def adjust(k, direction="plus"):
        click(row(k).locator('[data-dir='+direction+']'))

    def y(k):
        return row(k).bounding_box()["y"]

    def anchor(q, dest=70):
        q.evaluate("""(e,t)=>{
          const pane=e.closest('dialog .body')||window;
          pane.scrollBy({top:e.getBoundingClientRect().top-t,behavior:'instant'})
        }""", dest)

    def saved(k, text):
        pk("pick", k)
        click(loc("[data-pksrc=library]"))
        loc(".pk-search input").fill(text)
        click(loc("button.pk-choice").first)

    def reopen():
        home()
        click(loc("#rows .rlname").filter(has_text="圣堂远征"))
        hit("unit", 0)
        row(sword).wait_for()

    sword, power, hammer, claws = "chainsword", "mastercraftedpowerweapon", "thunderhammer", "twinlightningclaws"
    pistol, plasma = "heavyboltpistol", "plasmapistol"
    try:
        start()
        hit("db")
        loc("[data-field=dbf]").select_option(label="星际战士")
        loc("[data-field=dbchapter]").select_option(label="黑色圣堂")
        for term in ("格里玛度斯", "Grimaldus", "格里马杜斯"):
            loc("[data-field=dbq]").fill(term)
            assert loc("#catalog .picker").count()==1,term
        hit("ref")
        loc("#detail .rule-unit").wait_for()
        assert "坚韧 T +1" in loc("#detail .rule-unit").inner_text()
        assert not loc("#detail .card-weapons table").is_visible()
        assert loc("#detail .rule-joins span").count()==5
        shot("library-card")
        home()
        hit("new")
        loc("[data-field=faction]").select_option(label="星际战士")
        loc("[data-field=chapter]").select_option(label="黑色圣堂")
        loc("[data-field=name]").fill("圣堂远征")
        click(loc('[data-field=det][value="突击兄弟会"]'))
        hit("apply")
        if touch:
            hit("addunit")
        add("Sword Brethren Squad")
        add("Chaplain Grimaldus","格里马杜斯")
        hit("pickdone")
        hit("unit", 1)
        hit("card")
        dialog = loc('#dialog')
        group = dialog.locator(".rule-section.rule-unit")
        group.wait_for()
        assert dialog.locator('.rule-section[open]').count() == 3
        assert dialog.locator('.rule-name b').all_inner_texts() == ["虔信者祷文","圣殿圣物","忠诚的苦修机仆","不怕疼 5+","领导","战斗条令"]
        assert "重掷命中骰" in group.inner_text()
        assert "0 个运输位" in group.inner_text()
        assert group.locator("li").count()==3
        assert dialog.locator(".rule-joins span").count()==5
        assert not dialog.locator(".card-weapons .weapon-table").is_visible()
        anchor(group, 79)
        shot("card")
        click(group.locator("summary"))
        assert not group.locator("li").first.is_visible()
        click(dialog.locator(".card-weapons>summary"))
        trait = dialog.locator(".trait-info").filter(has_text="危险").first
        click(trait.locator("summary"))
        assert "危险武器" in trait.inner_text()
        shot("cardgun")
        hit("close")
        if touch:
            hit("outline")
        hit("unit", 0)
        row(sword).wait_for()
        assert n(sword)==4 and n(pistol)==4 and n(hammer)==0
        assert not loc(".step-detail:visible").count()
        group = loc(".step-group:visible").first
        anchor(group)
        shot("fold")
        open_line(sword)
        open_line(power)
        assert row(sword).locator(".stat-pack b").all_inner_texts()==["6","2+","5","-1","1"]
        assert row(power).locator(".stat-pack b").all_inner_texts()==["3","2+","5","-2","2"]
        assert "连击" in row(sword).inner_text() and "致命一击" in row(power).inner_text()
        anchor(group)
        assert y(power)+row(power).bounding_box()["height"]<p.viewport_size["height"]-50
        shot("expand")
        click(row(sword).locator(".trait-info>summary"))
        assert "额外造成 1 次命中" in row(sword).inner_text()
        anchor(row(power), 310)
        before = y(power)
        adjust(power)
        assert n(power)==1 and n(sword)==4 and loc(".step-alert:visible").count()==1
        assert abs(y(power)-before)<3, ("scroll", before,y(power))
        assert row(sword).locator(".trait-info[open]").count()==1
        assert row(power).locator(".step-detail").is_visible()
        shot("skill")
        adjust(power,"minus")
        assert n(power)==0 and n(sword)==4
        adjust(sword,"minus")
        assert not loc("dialog[open]").count() and n(sword)==3 and n(pistol)==4
        shot("single-step")
        adjust(hammer)
        assert n(hammer)==1 and n(sword)==3
        assert row(hammer).locator('[data-dir=plus]').is_enabled()
        adjust(hammer)
        assert n(hammer)==2 and n(sword)==3
        adjust(hammer,"minus")
        adjust(claws)
        assert n(sword)==3 and n(pistol)==4 and n(claws)==1
        adjust(sword,"minus")
        adjust(pistol,"minus")
        adjust(plasma)
        adjust(pistol,"minus")
        open_line(plasma)
        assert row(plasma).locator(".weapon-stat").count()==2
        pick=row(plasma).locator("select")
        mode=pick.locator("option").last.get_attribute("value")
        pick.select_option(mode)
        assert pick.input_value()==mode and "过载" in row(plasma).inner_text()
        anchor(row(plasma))
        shot("changed")
        reopen()
        assert [n(k) for k in (sword,hammer,claws,plasma,pistol)]==[2,1,1,1,2]
        open_line(plasma)
        assert pick.input_value()==mode
        loc('[data-field=kitsize]:visible').first.select_option(index=1)
        assert n(sword)==3 and row(hammer).locator('[data-dir=plus]').is_enabled()
        loc('[data-field=kitsize]:visible').first.select_option(index=2)
        assert row(hammer).locator('[data-dir=plus]').is_enabled()
        adjust(hammer)
        assert n(hammer)==2 and n(sword)==7
        assert row(hammer).locator('[data-dir=plus]').is_enabled()
        adjust(sword,"minus")
        assert n(sword)==6 and not loc(".step-alert:visible").count()
        tidy()
        home()
        hit("duel")
        saved(0,"剑之兄弟会")
        saved(1,"格里马杜斯")
        pk("kit",0)
        loc(".pk-gear").wait_for()
        assert n(hammer)==2
        open_line(hammer)
        anchor(row(hammer),285)
        before=y(hammer)
        adjust(hammer,"minus")
        assert n(hammer)==1 and n(sword)==6 and loc(".pk-gear .step-alert").count()==1
        assert abs(y(hammer)-before)<3, ("PK scroll",before,y(hammer))
        assert row(hammer).locator(".step-detail").is_visible()
        shot("duel-gear")
        adjust(sword,"minus")
        assert n(sword)==5 and n(hammer)==1
        assert not loc(".step-actions").count()
        kit("accept")
        pk("phase","fight")
        pk("run")
        loc(".pk-metrics").wait_for()
        pk("kit",0)
        assert n(hammer)==1
        kit("cancel")
        reopen()
        assert n(hammer)==2
        hit("resetgear")
        group.wait_for()
        assert not n(hammer)
        hit("kitswap")
        option=loc(".swap").filter(has_text="大师级动力武器").first
        option.locator("select").select_option("2")
        click(option.locator("[data-a=kitapply]"))
        assert n(power)==2
        tidy()
        print("PASS",width,"reference, folds, keywords, stepper, selection, limits, saved modes, PK, bulk")
    except Exception:
        print("FAILED",width, errors, network, loc("body").inner_text()[-300:])
        if os.getenv("LAB_QA"):
            p.screenshot(path=Path(os.getenv("LAB_QA"))/f"issue-kit-{width}.png")
        raise
    finally:
        cx.close()


if __name__ == "__main__":
    with sync_playwright() as engine:
        browser = engine.chromium.launch(headless=True, executable_path=os.getenv("CHROME_PATH"))
        for width in [390,1366,320]:
            check(browser,width)
        browser.close()
