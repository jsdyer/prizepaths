"""Smoke test the saved catalogue under its GitHub Pages path."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, base, width, path, live=False):
    page = browser.new_page(viewport={"width": width, "height": 925}, ignore_https_errors=live)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})")
    if not live:
        page.route("**/assets/tool-*", lambda r: r.fulfill(status=200, content_type="text/javascript", body=""))
    page.goto(base, wait_until="domcontentloaded")
    page.wait_for_selector("#person", timeout=30000)
    print(width, page.inner_text("#person"), page.inner_text("#status"), flush=True)
    assert page.inner_text("#person") == "Donna Strickland"
    assert page.locator("#list [aria-current]").count() == 1
    assert page.locator("#plot button").count() > 10
    page.screenshot(path=path / f"{width}-first.png")
    page.locator("#examples button").first.click()
    assert page.input_value("#country") == "Canada"
    assert "Waterloo" in page.inner_text("#trail")
    page.select_option("#field", label="Physics")
    page.locator('[data-decade="2010"]').click()
    assert page.input_value("#period") == "2010"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.fill("#institution", "Waterloo")
    assert page.inner_text("#person") == "Donna Strickland"
    assert "1 entry" in page.inner_text("#status")
    shared = page.url
    page.screenshot(path=path / f"{width}-filtered.png")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#person")
    assert page.url == shared and "Waterloo" == page.input_value("#institution")
    page.locator("#related button").first.click()
    assert page.inner_text("#person") != "Donna Strickland"
    page.go_back()
    assert page.inner_text("#person") == "Donna Strickland"
    page.click("#clear")
    page.fill("#q", "insulin")
    assert "Banting" in page.inner_text("#list")
    with page.expect_download() as d:
        page.click("#csv")
    assert b"Banting" in d.value.path().read_bytes()
    page.fill("#q", "xNoSuchDiscoveryx")
    assert page.is_visible("#no-results") and not page.is_visible("#profile")
    page.click("#again")
    page.click("#random")
    assert " / " in page.inner_text("#rank")
    page.locator("#examples button").last.click()
    assert "other awards" in page.inner_text("#related").lower()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()


def main():
    shot = ROOT / "browser-checks"
    shot.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as p:
        shutil.copytree(ROOT / "dist", Path(tmp) / "prizepaths")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=tmp))
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN"))
            for width in (360, 1280):
                check(browser, f"http://127.0.0.1:{server.server_port}/prizepaths/", width, shot)
            browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
