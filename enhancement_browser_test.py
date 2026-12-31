"""Test the local, bundled HTML with no network, through ordinary UI controls."""
from pathlib import Path
import os
import tempfile
import re
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
HTML = ROOT / "dist/RosterLab-v0.2.8.html"


def check(browser, width, tmp):
    touch = width <= 760
    cx = browser.new_context(viewport={"width": width, "height": 844 if touch else 940},
                             has_touch=touch, offline=True)
    p = cx.new_page()
    p.set_default_timeout(5000)
    errors, net = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: net.append(r.url) if r.url.startswith("http") else None)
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
        assert not errors and not net, (errors, net)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        assert p.evaluate("""[...document.querySelectorAll('dialog[open] .body,.enh-section,.enh-guide,.melee-panel,.enh-card,.primary-option')].every(x=>x.scrollWidth<=x.clientWidth+2)""")

    def shot(name):
        tidy()
        if os.getenv("LAB_QA"):
            p.screenshot(path=Path(os.getenv("LAB_QA"))/f"{name}-{width}.png")

    def start():
        p.goto(HTML.as_uri())
        loc(".pack-strip.src-ready").wait_for()

    def add(label):
        loc('[data-field=search]').fill(label)
        row = loc("#picker .pick-row").filter(has=loc('small[lang=en]').filter(has_text=re.compile('^'+re.escape(label)+'$')))
        assert row.count() == 1, (label, row.count())
        click(row if row.get_attribute("data-a") == "add" else row.locator("[data-a=add]"))

    def create(name, det, unit, f="星际战士"):
        hit("new")
        loc("[data-field=faction]").select_option(label=f)
        if f == "星际战士":
            loc("[data-field=chapter]").select_option(label="黑暗天使")
        loc("[data-field=name]").fill(name)
        for d in det:
            click(loc(f'[data-field=det][value="{d}"]'))
        hit("apply")
        if touch:
            hit("addunit")
        add(unit)
        hit("pickdone")
        hit("unit", 0)
        loc(".enh-section:visible").first.wait_for()

    def home():
        p.reload()
        loc(".pack-strip.src-ready").wait_for()

    def card(label):
        return loc(".enh-card").filter(has_text=label).first

    def run():
        pk("run")
        loc(".pk-metrics").wait_for()
        tidy()
        return loc(".pk-metrics strong").first.text_content()

    def saved_side(k, name):
        pk("pick", k)
        click(loc("[data-pksrc=library]"))
        loc(".pk-search input").fill(name)
        click(loc("button.pk-choice").first)

    try:
        start()
        create("近战验证", ["突击兄弟会", "巨石之怒"], "Chaplain on Bike")
        hit("eligibility")
        sheet = loc(".enh-guide")
        assert "重掷领导力" in card("身经百战").inner_text()
        assert "重掷冲锋" in card("鸦翼领主").inner_text()
        assert card("死翼突袭").locator("button").count() == 0
        assert "攻击" in card("帝国之剑").inner_text()
        assert card("帝国之剑").locator(".stat-pack b").all_text_contents() == ["6", "2+", "7", "-3", "3"]
        card("帝国之剑").evaluate("(e)=>e.scrollIntoView({block:'end'})")
        shot("guide")
        click(card("帝国之剑").locator("button"))
        selected = loc('.primary-option[aria-pressed=true]')
        assert "帝国之剑" in selected.inner_text()
        assert "牧师权杖" in loc(".melee-panel").inner_text()
        assert loc(".summary strong").text_content() == "115"
        shot("choice")
        hit("primarypick", "0:1:0")
        assert "牧师权杖" in selected.inner_text()
        home()
        click(loc("#rows .rlname").filter(has_text="近战验证"))
        hit("unit",0)
        assert "牧师权杖" in selected.inner_text()
        hit("delup")
        assert not loc(".melee-panel").count()
        assert loc(".summary strong").text_content() == "85"
        hit("eligibility")
        click(card("帝国之剑").locator("button"))
        assert "帝国之剑" in selected.inner_text()
        home()
        create("额外验证",["王座守护者"],"Shield-Captain","帝皇禁军")
        hit("eligibility")
        click(card("帝皇之光").locator("button"))
        assert loc(".extra-on").count() == 1 and "帝皇之光" in loc(".extra-on").inner_text()
        assert not loc(".primary-option").count()
        shot("extra")
        home()
        hit("duel")
        saved_side(0, "摩托牧师")
        saved_side(1, "额外验证")
        pk("phase","fight")
        sword = run()
        pk("kit",0)
        kit("eligibility")
        assert "持有者获得帝国之剑" in sheet.inner_text()
        kit("returnKit")
        kit("primarypick","0:1:0")
        kit("accept")
        mace = run()
        assert float(mace) < float(sword), (sword,mace)
        pk("kit",0)
        kit("delup")
        kit("eligibility")
        click(card("帝国之剑").locator("button"))
        kit("accept")
        assert run() == sword
        click(loc(".pk-weapons summary"))
        loc(".pk-hand select").select_option("1")
        assert run() == mace
        loc(".pk-hand select").select_option("0")
        assert run() == sword
        hit("compare")
        for side, text in [("A","近战验证"),("B","额外验证")]:
            field = loc("[data-field="+side+"]")
            field.select_option(value=field.locator("option").filter(has_text=text).get_attribute("value"))
        hit("launch")
        if loc('dialog[open] [data-a=go]').count():
            hit("go")
        mat = p.frame_locator("#matrix")
        mat.locator("table#matrix tbody td").first.wait_for()
        click(mat.locator("[data-phase=fight]:visible").first)
        if touch:
            click(mat.locator("#breakdown"))
        menu = mat.locator(".primary-controls select")
        rows = mat.locator(".colwide tbody")
        assert menu.input_value()=="0"
        assert "帝国之剑" in rows.text_content() and "牧师权杖" not in rows.text_content()
        assert mat.locator(".metricbar strong").first.inner_text()==sword
        shot("matrix")
        menu.select_option("1")
        assert "牧师权杖" in rows.text_content() and "帝国之剑" not in rows.text_content()
        assert mat.locator(".metricbar strong").first.inner_text()==mace
        if touch:
            mat.locator("#resultPanel").evaluate("(e)=>e.close()")
        with p.expect_download() as download:
            hit("exportmatrix")
        out=Path(tmp)/f"sheet-{width}.html"
        download.value.save_as(out)
        p.goto(out.as_uri())
        loc("table#matrix tbody td").first.wait_for()
        click(loc("[data-phase=fight]:visible").first)
        if touch:
            click(loc("#breakdown"))
        assert loc(".primary-controls select").input_value()=="1"
        assert "牧师权杖" in loc(".colwide tbody").text_content()
        loc(".primary-controls select").select_option("0")
        assert loc(".metricbar strong").first.inner_text()==sword
        if touch:
            loc("#resultPanel").evaluate("(e)=>e.close()")
        click(loc("#direction"))
        assert "帝皇之光" in loc(".colwide tbody").text_content()
        assert "额外攻击" in loc(".colwide tbody").text_content()
        tidy()
        start()
        create("分模型验证", [], "Death Riders", "星界军")
        assert loc(".primary-list").count()==1
        assert "野蛮利爪" in loc(".extra-on").inner_text()
        extras=loc(".extra-on").inner_text()
        assert "破片骑枪" in selected.inner_text()
        hit("primarypick","0:1:1")
        assert "动力军刀" in selected.inner_text()
        click(loc(".melee-panel .specific summary"))
        individual=loc(".primary-individual select")
        assert individual.count()==5
        individual.nth(2).select_option("0")
        assert [x.input_value() for x in individual.all()]==["1","1","0","1","1"]
        assert loc(".extra-on").inner_text()==extras
        assert selected.count()==0
        shot("individual")
        home()
        hit("edit",0)
        hit("unit",0)
        assert [x.input_value() for x in individual.all()]==["1","1","0","1","1"]
        hit("primarypick","0:0:1")
        assert "破片骑枪" in selected.inner_text()
        assert loc(".extra-on").inner_text()==extras
        tidy()
        print("PASS",width,"sword",sword,"crozius",mace,"PK, roster, shared matrix, offline export, individual & group choices")
    except Exception:
        print('FAILED',width,errors,net,p.url[:120],loc("body").inner_text()[-420:])
        if os.getenv("LAB_QA"):
            p.screenshot(path=Path(os.getenv("LAB_QA"))/f"failure-{width}.png")
        raise
    finally:
        cx.close()


if __name__=="__main__":
    with sync_playwright() as engine, tempfile.TemporaryDirectory() as tmp:
        browser=engine.chromium.launch(headless=True,executable_path=os.getenv("CHROME_PATH"))
        for width in [390,1366,320]:
            check(browser,width,tmp)
        browser.close()
