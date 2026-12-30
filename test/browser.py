"""Run on a built app with playwright for Python. Set EDGE_PATH to use local Edge."""
from pathlib import Path
import os, tempfile, zipfile
from playwright.sync_api import sync_playwright, expect

url=os.getenv("FILEFIT_URL") or (Path(__file__).resolve().parents[1]/"dist"/"FileFit.html").as_uri()
locales=['en','zh-CN','zh-TW','ja','ko']
def check(app,width,locale):
    page=app.new_page(viewport={'width':width,'height':950},locale=locale,accept_downloads=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(4500)
    page.goto(url)
    def capture(stage):
        if os.getenv('CAPTURE'):
            page.evaluate("document.fonts.ready")
            page.screenshot(path=str(Path(os.getenv('CAPTURE'))/f"{stage}-{width}-{locale}.png"),full_page=True)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,locale,stage)
    expect(page.locator('#language')).to_have_value(locale)
    capture('start')
    page.locator('#sample').click()
    expect(page.locator('.entry')).to_have_count(1)
    page.locator('#requirements').fill('JPG 413x579 px 200 KB')
    page.locator('#parse').click()
    expect(page.locator('#width')).to_have_value("413")
    expect(page.locator('#height')).to_have_value("579")
    page.locator('#process').click()
    expect(page.locator('.result')).to_have_count(1,timeout=12000)
    capture('result')
    with page.expect_download() as v:
        page.locator('.result a[download]').first.click()
    assert v.value.path().stat().st_size<=200000
    dims=page.evaluate("""async () => {const a= document.querySelector('.result a[download]'); const im=new Image(); im.src=a.href;await im.decode();return [im.width,im.height]}""")
    assert dims==[413,579],dims
    page.locator('#share').click()
    expect(page.locator('dialog[open]')).to_be_visible()
    shared=page.locator('#link').input_value()
    assert 'width=413' in shared and 'height=579' in shared
    page.keyboard.press("Escape")
    page.locator('[data-mode=pdf]').click()
    expect(page.locator('#action')).to_be_visible()
    page.locator('#requirements').fill('PDF 950 KB')
    page.locator('#parse').click()
    expect(page.locator('#max')).to_have_value('950')
    page.locator('[data-mode=video]').click()
    expect(page.locator('#format')).to_have_value("mp4")
    page.locator('#requirements').fill('WebM, 12 MB')
    page.locator('#parse').click()
    expect(page.locator('#format')).to_have_value('webm')
    expect(page.locator('#max')).to_have_value('12')
    page.locator('[data-mode=image]').click()
    expect(page.locator('.entry')).to_have_count(1)
    assert not errors,errors
    page.close()
    print('OK',width,locale,flush=True)
with sync_playwright() as p:
    app=p.chromium.launch(executable_path=os.getenv('EDGE_PATH'))
    for w in [1440,390]:
        for loc in locales: check(app,w,loc)
    app.close()
