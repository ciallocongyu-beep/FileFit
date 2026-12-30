"""Verify first install, template navigation, refresh and lazy PDF loading offline."""
import os,time
from playwright.sync_api import sync_playwright,expect
url=os.getenv("FILEFIT_URL","http://127.0.0.1:4187/")
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('EDGE_PATH'))
 ctx=b.new_context()
 page=ctx.new_page()
 page.set_default_timeout(9000)
 page.goto(url)
 assert page.locator('link[rel="manifest"]').count()==1
 # Poll via the browser protocol so the public site's CSP can continue blocking eval.
 deadline=time.monotonic()+45
 while not page.evaluate("navigator.serviceWorker.controller !== null"):
    assert time.monotonic()<deadline,"The service worker did not take control"
    page.wait_for_timeout(200)
 assert page.evaluate("navigator.serviceWorker.ready.then(r=>r.active.state)")=='activated'
 assert page.evaluate("async()=>{const r=await caches.match(new URL('./',location.href));return r?.ok&&!r.redirected}")
 assert page.reload().from_service_worker
 ctx.set_offline(True)
 page.goto(url+'?lang=ko#mode=pdf&action=split')
 expect(page.locator('#language')).to_have_value('ko')
 page.locator('#sample').click()
 expect(page.locator('.entry')).to_have_count(1)
 page.locator('#process').click()
 expect(page.locator('.result')).to_have_count(3)
 page.reload()
 expect(page.locator('#action')).to_have_value('split')
 page.locator('#theme').click()
 theme=page.evaluate("document.documentElement.dataset.theme")
 page.reload()
 assert page.evaluate("document.documentElement.dataset.theme")==theme
 print('Installed service worker, offline PDF conversion, reload and theme persistence passed.')
 b.close()
