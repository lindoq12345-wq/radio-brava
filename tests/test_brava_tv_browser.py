"""Smoke test da página publicada pelo Next; não usa emissoras na internet."""
import os
import unittest
from playwright.sync_api import expect, sync_playwright

URL = os.getenv("BRAVA_TV_TEST_URL", "http://127.0.0.1:4328")
CULTURA = "https://culturaplay.tvcultura.com.br/embeds/13643-01-tv-cultura-ao-vivo/embed"

class BravaTVTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        cls.browser = cls.pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
        cls.addClassCleanup(cls.browser.close)

    def test_grade_reconfere_ao_clicar_e_reproduz_sem_sair(self):
        page = self.browser.new_page(viewport={"width": 390, "height": 844})
        self.addCleanup(page.close)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/api/live/status", lambda r: r.fulfill(json={
            "checkedAt":"2026-12-04T12:00:00Z", "states":{
                "tv-cultura":"live", "tv-brasil":"live", "sbt-news":"live", "volei-brasil":"offline",
            },
        }))
        results = iter([{"state":"offline"},{"state":"live","embed":CULTURA}])
        page.route("**/api/live/tv-cultura?format=json", lambda r: r.fulfill(json=next(results)))
        page.route(CULTURA, lambda r: r.fulfill(content_type="text/html", body="<main>Player autorizado de teste</main>"))
        page.goto(URL + "/brava-tv-online/")
        public = page.locator("#public-rail")
        news = page.locator("#news-rail")
        expect(page.get_by_role("status").filter(has_text="3 sinais de TV confirmados")).to_be_visible()
        expect(news.get_by_role("button",name="Reproduzir SBT News")).to_be_visible()
        expect(page.locator("#sports-rail").get_by_role("button",name="Reproduzir Vôlei Brasil")).to_have_count(0)
        expect(page.locator('[data-id="abc-news-live"]')).to_have_count(0)
        public.get_by_role("button",name="Reproduzir TV Cultura").click()
        dialog = page.get_by_role("dialog")
        expect(dialog.get_by_role("status").filter(has_text="saiu do ar")).to_be_visible()
        expect(dialog.locator("iframe")).to_have_count(0)
        dialog.get_by_role("button",name="Verificar e tentar de novo").click()
        expect(dialog.locator("iframe")).to_have_attribute("src", CULTURA)
        expect(dialog.locator("iframe")).to_have_attribute("referrerpolicy", "strict-origin-when-cross-origin")
        expect(dialog.frame_locator("iframe").get_by_text("Player autorizado de teste")).to_be_visible()
        expect(dialog.get_by_role("link",name="Abrir no canal oficial")).to_have_count(0)
        self.assertTrue(page.url.startswith(URL))
        self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth"),390)
        dialog.get_by_role("button",name="Fechar player").click()
        expect(dialog).not_to_be_visible()
        self.assertEqual(errors,[])
