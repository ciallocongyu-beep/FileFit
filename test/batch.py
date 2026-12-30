"""Exercise local-only processing, names, ZIP budgets, crop, template and failure states."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
import os, zipfile, re

url=os.getenv("FILEFIT_URL") or (Path(__file__).resolve().parents[1]/"dist"/"FileFit.html").as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("EDGE_PATH"))
 p=b.new_page(locale='zh-Hant-HK',viewport={'width':360,'height':840})
 p.set_default_timeout(6000)
 errors,reqs,failed=[],[],set()
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda r:reqs.append((r.method,r.url)))
 p.on('requestfailed',lambda r:failed.add(r.url))
 p.goto(url)
 expect(p.locator('#language')).to_have_value('zh-TW')
 p.locator('#language').select_option('en')
 p.locator('#sample').click()
 p.locator('[data-op=add]').wait_for()
 p.locator('#requirements').fill('JPEG, 413x579, 20KB to 200KB, name + ID')
 p.locator('#parse').click()
 p.locator('#person').fill('Alice-private')
 p.locator('#number').fill('3267543')
 p.locator('#share').click()
 link=p.locator('#link').input_value()
 expect(p.locator('#qr')).to_be_visible()
 with p.expect_download() as q: p.locator('#save-qr').click()
 assert q.value.path().read_bytes().startswith(b'\x89PNG')
 assert 'Alice' not in link and '3267543' not in link and 'identity' in link
 p.locator('#close').click()
 p.locator('[data-op=crop]').click()
 expect(p.locator('#crop')).to_be_visible()
 p.locator('#range0').fill("63")
 p.locator('#apply').click()
 p.locator('#process').click()
 el=p.locator('.result a[download]').first
 expect(el).to_have_attribute('download','Alice-private_3267543.jpg')
 with p.expect_download() as d: el.click()
 assert 20000<=d.value.path().stat().st_size<=200000
 assert 'Alice' not in p.evaluate('JSON.stringify(localStorage)')
 p.locator('[data-op=clear]').click()
 p.locator('#reset').click()
 payload={'name':'duplicate.jpg','mimeType':'image/jpeg','buffer':d.value.path().read_bytes()}
 p.locator('#file').set_input_files([payload,payload,payload])
 p.locator('summary').click()
 p.locator('#scope').select_option('total')
 p.locator('#max').fill('150')
 p.locator('#process').click()
 expect(p.locator('.result')).to_have_count(3)
 with p.expect_download() as z: p.locator('#zip').click()
 with zipfile.ZipFile(z.value.path()) as files:
    assert len(set(files.namelist()))==3
    assert sum(i.file_size for i in files.infolist())<=150000
    assert files.testzip() is None
 for fmt,head in [('webp',b'RIFF'),('png',b'\x89PNG')]:
    p.locator('#format').select_option(fmt)
    p.locator('#process').click()
    expect(p.locator('.result')).to_have_count(3,timeout=15000)
    with p.expect_download() as target: p.locator('.result a[download]').first.click()
    assert target.value.path().read_bytes().startswith(head)
 p.locator('#width').fill('413')
 p.locator('#height').fill('579')
 p.locator('#max').fill('0.1')
 p.locator('#process').click()
 expect(p.locator('.issue')).to_have_count(3)
 expect(p.locator('.result')).to_have_count(0)
 p.locator('[data-mode=pdf]').click()
 p.locator('#sample').click()
 expect(p.locator('.entry')).to_have_count(1)
 p.locator('#action').select_option("split")
 p.locator('#range').fill('2-1')
 p.locator('#process').click()
 expect(p.locator('.issue')).to_contain_text('valid page')
 p.locator('#range').fill('1-2,3')
 p.locator('#process').click()
 expect(p.locator('.result')).to_have_count(2)
 p.locator('#action').select_option('merge')
 p.locator('#process').click()
 expect(p.locator('#error')).to_be_visible()
 p.goto(url+'#'+link.split('#')[1])
 expect(p.locator('#naming')).to_have_value('identity')
 expect(p.locator('#person')).to_have_value('')
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.goto(url+'?lang=ko')
 expect(p.locator('#language')).to_have_value('ko')
 assert not errors,errors
 for method,address in reqs:
    parsed=urlparse(address)
    if parsed.netloc=='filefit-local.bravebench16.chatgpt.site' and parsed.path.startswith('/cdn-cgi/challenge-platform/'):
        assert method=='GET' or address in failed, 'Host challenge unexpectedly transmitted data'
        continue
    assert method=='GET' and (address.startswith(('data:','blob:')) or address in [url,url+'?lang=ko'] or address.endswith(('/lib/pdf.mjs','/sw.js','/manifest.webmanifest','/icon-192.png','/icon-512.png'))), (method,address)
 b.close()
 print("ZIP, privacy, template, crop, invalid size, PDF split and error states passed.")
