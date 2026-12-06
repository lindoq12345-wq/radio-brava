"""Checks the Rádio Brava home navigation against a running production build."""
import os
import unittest
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("RADIO_BASE_URL", "http://127.0.0.1:3000").rstrip("/")
RADIO = "https://radio-brava.vercel.app/"
ACADEMY = "https://bravacode-academy.vercel.app"
OPTIONS = {"width": 390, "height": 844}
STATION = {
    "stationuuid": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    "name": "Rádio de teste", "country": "Brasil", "countrycode": "BR",
    "bitrate": 128, "codec": "MP3", "tags": "music", "favicon": "",
    "url": BASE + "/exemplo.mp3", "url_resolved": BASE + "/exemplo.mp3",
    "geo_lat": None, "geo_long": None, "votes": 5, "homepage": "", "language": "pt",
}


class RadioMenu(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN"))
        cls.addClassCleanup(cls.browser.close)

    def new_page(self, viewport=OPTIONS, **kwargs):
        context = self.browser.new_context(viewport=viewport, service_workers="block", **kwargs)
        self.addCleanup(context.close)
        context.route("**/api/stations?**", lambda route: route.fulfill(json={
            "stations": [STATION], "nextOffset": 1, "hasMore": False,
        }))
        context.route("**/api/countries", lambda route: route.fulfill(json=[]))
        context.route("**/api/tags", lambda route: route.fulfill(json=[]))
        return context.new_page()

    def test_menu_shares_and_list_fit_at_narrow_and_desktop_widths(self):
        page = self.new_page(color_scheme="dark")
        for width in (320, 390, 470, 1440):
            with self.subTest(width=width):
                page.set_viewport_size(dict(OPTIONS, width=width))
                page.goto(BASE, wait_until="domcontentloaded")
                nav = page.get_by_role("navigation", name="Menu Brava")
                expect(nav.get_by_role("link", name="Ouvir rádio")).to_have_attribute("href", "#ouvir")
                for label, path in (
                    ("Cursos grátis", "/#cursos"),
                    ("Radar de notícias", "/noticias.html"),
                    ("Radar do Esporte", "/radar-esporte.html"),
                ):
                    link = nav.get_by_role("link", name=label + " (abre em nova aba)")
                    expect(link).to_have_attribute("href", ACADEMY + path)
                    expect(link).to_have_attribute("target", "_blank")
                    expect(link).to_be_in_viewport(ratio=1)
                toggle = page.get_by_text("Compartilhar Rádio Brava", exact=True)
                toggle.press("Enter")
                for label, host, path, param in (
                    ("WhatsApp", "wa.me", "/", "text"),
                    ("Facebook", "www.facebook.com", "/sharer/sharer.php", "u"),
                    ("X", "x.com", "/intent/tweet", "url"),
                ):
                    link = page.get_by_role("link", name=label + " (abre em nova aba)", exact=True)
                    expect(link).to_be_visible()
                    url = urlparse(link.get_attribute("href"))
                    self.assertEqual((url.scheme, url.netloc, url.path), ("https", host, path))
                    self.assertIn(RADIO, parse_qs(url.query)[param][0])
                expect(page.get_by_role("button", name="Tocar Rádio de teste")).to_be_visible()
                self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth"), width)
                toggle.press("Space")
                expect(page.get_by_role("button", name="Copiar link")).to_be_hidden()

    def test_radar_link_opens_separately_without_leaving_the_radio(self):
        page = self.new_page()
        destination = ACADEMY + "/radar-esporte.html"
        page.context.route(destination, lambda route: route.fulfill(body="Radar do Esporte"))
        page.goto(BASE)
        link = page.get_by_role("link", name="Radar do Esporte (abre em nova aba)")
        with page.expect_popup() as opened:
            link.press("Enter")
        expect(opened.value).to_have_url(destination)
        expect(page).to_have_url(BASE + "/")

    def test_clipboard_and_native_share(self):
        page = self.new_page(permissions=["clipboard-read", "clipboard-write"])
        page.add_init_script(
            "Object.defineProperty(navigator, 'share', { value: async data => { window.shareData = data; } });"
        )
        page.goto(BASE)
        page.get_by_text("Compartilhar Rádio Brava", exact=True).click()
        page.get_by_role("button", name="Copiar link").click()
        expect(page.get_by_text("Link da Rádio Brava copiado.")).to_be_visible()
        self.assertEqual(page.evaluate("navigator.clipboard.readText()"), RADIO)
        page.get_by_role("button", name="Mais opções").click()
        self.assertEqual(page.evaluate("window.shareData.url"), RADIO)

    def test_clipboard_failure_exposes_selectable_link(self):
        page = self.new_page()
        page.add_init_script(
            "Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error()) } });"
        )
        page.goto(BASE)
        page.get_by_text("Compartilhar Rádio Brava", exact=True).click()
        page.get_by_role("button", name="Copiar link").click()
        field = page.get_by_role("textbox", name="Link da Rádio Brava")
        expect(field).to_be_focused()
        expect(field).to_have_value(RADIO)
        self.assertEqual(field.evaluate("(el) => el.selectionEnd - el.selectionStart"), len(RADIO))


if __name__ == "__main__":
    unittest.main(verbosity=2)
