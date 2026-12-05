"""Smoke test da página publicada pelo Next; não usa emissoras na internet."""
import os
import re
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

    def test_miniatura_incorporada_mantem_a_imagem_e_o_mesmo_player(self):
        for width in (390, 1280):
            with self.subTest(width=width):
                page = self.browser.new_page(viewport={"width": width, "height": 820})
                self.addCleanup(page.close)
                requests, errors = [], []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("**/api/live/status", lambda r: r.fulfill(json={"states": {"tv-cultura": "live"}}))
                page.route("**/api/live/tv-cultura?format=json",
                           lambda r: r.fulfill(json={"state": "live", "embed": CULTURA}))
                def fixture(r):
                    requests.append(r.request.url)
                    r.fulfill(content_type="text/html", body="""
                    <body style="margin:0;background:#063"><div style="height:150px;color:white">Imagem da emissora</div></body>
                    """)
                page.route(CULTURA, fixture)
                page.goto(URL + "/brava-tv-online/")
                page.locator("#public-rail").get_by_role("button", name="Reproduzir TV Cultura").click()
                dialog = page.locator("#player")
                frame = dialog.frame_locator("iframe")
                expect(frame.get_by_text("Imagem da emissora")).to_be_visible()
                child = page.frame(url=CULTURA)
                child.evaluate("window.tabToken = 43")
                dialog.get_by_role("button", name="Janela flutuante").click()
                expect(dialog).to_have_attribute("data-docked", "")
                expect(frame.get_by_text("Imagem da emissora")).to_be_visible()
                self.assertTrue(dialog.evaluate("node => !node.matches(':modal')"))
                self.assertEqual(page.evaluate("getComputedStyle(document.querySelector('#player')).position"), "fixed")
                bounds = dialog.locator(".player-frame").bounding_box()
                self.assertGreater(bounds["height"], 100)
                self.assertLessEqual(bounds["x"] + bounds["width"], width)
                self.assertEqual(child.evaluate("window.tabToken"), 43)
                page.locator("#busca").fill("cultura")
                expect(frame.get_by_text("Imagem da emissora")).to_be_visible()
                dialog.get_by_role("button", name="Ampliar").click()
                self.assertTrue(dialog.evaluate("node => node.matches(':modal')"))
                expect(frame.get_by_text("Imagem da emissora")).to_be_visible()
                self.assertEqual(child.evaluate("window.tabToken"), 43)
                self.assertEqual(len(requests), 1)
                dialog.get_by_role("button", name="Fechar player").click()
                expect(dialog.locator("iframe")).to_have_count(0)
                self.assertEqual(errors, [])

    def test_pip_do_navegador_so_abre_com_quadros_e_tem_fallback(self):
        for reject_pip in (False, True):
            with self.subTest(reject_pip=reject_pip):
                page = self.browser.new_page(viewport={"width": 1200, "height": 820})
                self.addCleanup(page.close)
                manifest = "https://player-tvcultura.stream.uol.com.br/live/tvcultura.m3u8"
                page.route("**/api/live/status", lambda r: r.fulfill(json={"states": {"tv-cultura": "live"}}))
                page.route("**/api/live/tv-cultura?format=json", lambda r: r.fulfill(
                    json={"state": "live", "embed": CULTURA, "manifest": manifest}))
                page.add_init_script("""
                    window.pipCalls = 0;
                    Object.defineProperty(document, 'pictureInPictureEnabled', { value: true });
                    let current = null;
                    Object.defineProperty(document, 'pictureInPictureElement', { get: () => current });
                    document.exitPictureInPicture = async () => {
                      const old = current; current = null;
                      old?.dispatchEvent(new Event('leavepictureinpicture'));
                    };
                    HTMLVideoElement.prototype.requestPictureInPicture = async function() {
                      window.pipCalls++;
                      if (!this.videoWidth || this.readyState < 2 || __REJECT__) throw Error('indisponível');
                      current = this;
                      this.dispatchEvent(new Event('enterpictureinpicture'));
                    };
                    window.Hls = class {
                      static Events = {ERROR:'error', MANIFEST_PARSED:'ready'};
                      static isSupported() { return true; }
                      handlers = {};
                      on(name, fn) { this.handlers[name] = fn; }
                      loadSource() {}
                      attachMedia(video) {
                        const c = document.createElement('canvas'); c.width=320; c.height=180;
                        const ctx = c.getContext('2d');
                        this.interval = setInterval(() => {
                          ctx.fillStyle = '#1ce573'; ctx.fillRect(0,0,320,180);
                          ctx.clearRect(0,0,15 + Date.now()%90,12);
                        }, 100);
                        this.stream = c.captureStream(10);
                        video.srcObject=this.stream;
                        this.handlers.ready();
                      }
                      destroy() {clearInterval(this.interval); this.stream?.getTracks().forEach(x=>x.stop());}
                    };
                """.replace("__REJECT__", "true" if reject_pip else "false"))
                page.goto(URL + "/brava-tv-online/")
                page.locator("#public-rail").get_by_role("button", name="Reproduzir TV Cultura").click()
                dialog = page.locator("#player")
                page.wait_for_function("document.querySelector('#playerFrame video')?.videoWidth === 320")
                video = dialog.locator("video")
                handle = video.element_handle()
                dialog.get_by_role("button", name="Janela flutuante").click()
                self.assertEqual(page.evaluate("window.pipCalls"), 1)
                if reject_pip:
                    expect(dialog).to_have_attribute("data-docked", "")
                    expect(video).to_be_visible()
                    dialog.get_by_role("button", name="Ampliar").click()
                else:
                    expect(dialog.get_by_role("button", name="Voltar ao player")).to_be_visible()
                    self.assertTrue(handle.evaluate("v => document.pictureInPictureElement === v"))
                    dialog.get_by_role("button", name="Voltar ao player").click()
                expect(dialog.get_by_role("button", name="Janela flutuante")).to_be_visible()
                self.assertTrue(handle.evaluate("v => v.videoWidth === 320 && v === document.querySelector('#playerFrame video')"))

    def test_grade_so_mostra_tv_e_mantem_atalho_para_a_radio(self):
        page = self.browser.new_page(viewport={"width": 390, "height": 844})
        self.addCleanup(page.close)
        page.add_init_script("""
          localStorage.setItem('brava-tv-online:v1:favorites', JSON.stringify(['radio-mec','mazzaropi','tv-brasil']));
          localStorage.setItem('brava-tv-online:v1:recent', JSON.stringify(['mazzaropi','radio-mec','tv-brasil']));
        """)
        page.route("**/api/live/status", lambda r: r.fulfill(json={
            "states": {"radio-mec": "live", "bandnews-fm": "live", "tv-brasil": "live"},
        }))
        page.goto(URL + "/brava-tv-online/")
        expect(page.locator("#live-summary")).to_have_text("1 sinal de TV confirmado")
        expect(page.locator('#filmes,#radio,[href="#filmes"],[href="#radio"]')).to_have_count(0)
        expect(page.locator('[data-id="radio-mec"],[data-id="bandnews-fm"],[data-id="mazzaropi"]')).to_have_count(0)
        status = page.locator("#channel-status-list")
        expect(status).not_to_contain_text("Rádio MEC")
        expect(status).to_contain_text("TV Brasil")
        expect(page.locator('nav').get_by_text("Rádio Brava", exact=False)).to_have_attribute("href", "/")
        expect(page.locator("#ao-vivo #public-rail").get_by_role("button", name="Reproduzir TV Brasil")).to_be_visible()
        expect(page.locator("#favoritesRail").get_by_role("button", name="Reproduzir TV Brasil")).to_be_visible()
        expect(page.locator("#recentRail").get_by_role("button", name="Reproduzir TV Brasil")).to_be_visible()

    def test_menu_responsivo_preserva_ancoras_e_nao_alarga_a_pagina(self):
        anchors = {
            "Ao vivo": "#ao-vivo",
            "Esportes": "#youtube",
            "Notícias": "#noticias",
            "Games": "#games",
            "Minha lista": "#minha-lista",
        }
        for width in (320, 390, 1280):
            with self.subTest(width=width):
                page = self.browser.new_page(
                    viewport={"width": width, "height": 820}, reduced_motion="reduce")
                self.addCleanup(page.close)
                page.route("**/api/live/status", lambda r: r.fulfill(json={
                    "states": {"tv-cultura": "live", "tv-brasil": "live", "sbt-news": "live"},
                }))
                page.goto(URL + "/brava-tv-online/")
                expect(page.locator("#live-summary")).to_contain_text("3 sinais")
                nav = page.get_by_role("navigation", name="Menu principal")
                expect(nav).to_be_visible()
                expect(nav.get_by_role("link")).to_have_count(6)
                expect(nav.locator('[href="#tv-aberta"]')).to_have_count(0)
                expect(page.locator("#tv-aberta,#live-tv-rail")).to_have_count(0)
                expect(nav.get_by_role("link", name="Rádio Brava")).to_have_attribute("href", "/")
                for name, anchor in anchors.items():
                    link = nav.locator(f'a[href="{anchor}"]')
                    expect(link).to_have_accessible_name(re.compile(r"Games|Jogos", re.I) if name == "Games" else name)
                    expect(link).to_have_attribute("href", anchor)
                    link.focus()
                    expect(link).to_be_focused()
                    page.keyboard.press("Enter")
                    expect(page).to_have_url(re.compile(re.escape(URL) + r"/brava-tv-online/?" + anchor + "$"))
                    expect(link).to_have_attribute("aria-current", "location")
                    target = page.locator(anchor)
                    expect(target).to_be_in_viewport()
                    self.assertGreaterEqual(target.bounding_box()["y"] + 1,
                                            page.locator("header").bounding_box()["height"])
                    self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth"), width)

    def test_atalho_antigo_de_tv_aberta_abre_a_grade_unica(self):
        page = self.browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        self.addCleanup(page.close)
        page.route("**/api/live/status", lambda r: r.fulfill(json={"states": {"tv-cultura": "live"}}))
        page.goto(URL + "/brava-tv-online/#tv-aberta")
        expect(page).to_have_url(re.compile(re.escape(URL) + r"/brava-tv-online/?#ao-vivo$"))
        expect(page.locator("#ao-vivo #public-rail").get_by_role(
            "button", name="Reproduzir TV Cultura")).to_be_in_viewport()
        expect(page.get_by_role("navigation", name="Menu principal").locator('[href="#ao-vivo"]')
               ).to_have_attribute("aria-current", "location")

    def test_grade_unica_e_novos_canais_confirmados_de_esporte_games_e_humor(self):
        page = self.browser.new_page(viewport={"width": 390, "height": 844})
        self.addCleanup(page.close)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        groups = {}
        states = {"tv-brasil": "live", "sbt-news": "live"}
        official_video = "https://www.youtube-nocookie.com/embed/PtBR_live01"

        def candidate_routes(request):
            request.fulfill(json={"states": states})

        page.route("**/api/live/status", candidate_routes)
        page.goto(URL + "/brava-tv-online/")
        channels = page.evaluate("""async () =>
            (await import('/brava-tv-online/live-catalog.js')).liveChannels
        """)
        original_sports = {"canal-goat", "lnf-tv", "volei-brasil"}
        groups["sports"] = [ch for ch in channels if ch["section"] == "esportes"
                            and ch["id"] not in original_sports]
        groups["games"] = [ch for ch in channels if ch["section"] == "games"]
        self.assertGreaterEqual(len(groups["sports"]), 1, "Falta um novo canal oficial de esportes")
        self.assertGreaterEqual(len(groups["games"]), 1, "Falta um canal oficial de games")
        sport, game = groups["sports"][0], groups["games"][0]
        humor = next((ch for ch in channels if ch["section"] == "humor"
                      and ch["id"] == "porta-tv"), None)
        self.assertIsNotNone(humor, "Falta o PortaTV na seção Humor")
        offline_sport = groups["sports"][-1] if len(groups["sports"]) > 1 else next(
            ch for ch in channels if ch["id"] == "volei-brasil")
        states.update({sport["id"]: "live", game["id"]: "live", humor["id"]: "live",
                       offline_sport["id"]: "offline"})
        if len(groups["games"]) > 1:
            states[groups["games"][-1]["id"]] = "blocked"
        page.route(f'**/api/live/{game["id"]}?format=json', lambda r: r.fulfill(
            json={"state": "live", "embed": official_video}))
        page.route(official_video, lambda r: r.fulfill(content_type="text/html",
                                                      body="<p>Imagem do canal de teste</p>"))
        page.reload()
        expect(page.locator("#live-summary")).to_contain_text("5 sinais")
        for prefix, chosen in (("sports", sport), ("games", game), ("humor", humor)):
            expect(page.locator(f'#{prefix}-rail').get_by_role(
                "button", name=f'Reproduzir {chosen["title"]}')).to_be_visible()
        expect(page.locator("#sports-rail").get_by_role(
            "button", name=f'Reproduzir {offline_sport["title"]}')).to_have_count(0)
        if len(groups["games"]) > 1:
            expect(page.locator("#games-rail").get_by_role(
                "button", name=f'Reproduzir {groups["games"][-1]["title"]}')).to_have_count(0)

        guide_ids = page.locator(".channel-rail .live-card").evaluate_all(
            "cards => cards.map(card => card.dataset.id)")
        self.assertEqual(len(guide_ids), len(set(guide_ids)), "A grade repete canais")
        for expected_id in ("tv-brasil", "sbt-news", sport["id"], game["id"], humor["id"]):
            self.assertEqual(guide_ids.count(expected_id), 1)
        page.locator("#games-rail").get_by_role("button", name=f'Reproduzir {game["title"]}').click()
        expect(page.locator("#playerFrame iframe")).to_have_attribute("src", official_video)
        expect(page.locator("#playerFrame").frame_locator("iframe").get_by_text(
            "Imagem do canal de teste")).to_be_visible()
        self.assertEqual(errors, [])

    def test_busca_limpa_e_restaura_grade_com_menu_e_teclado(self):
        page = self.browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        self.addCleanup(page.close)
        page.route("**/api/live/status", lambda r: r.fulfill(json={
            "states": {"tv-cultura": "live", "sbt-news": "live", "tv-brasil": "live"},
        }))
        page.goto(URL + "/brava-tv-online/")
        search = page.locator("#busca")
        live = page.locator("#ao-vivo #public-rail")
        news = page.locator("#news-rail")
        feedback = page.locator("#searchFeedback")
        expect(live.get_by_role("button", name="Reproduzir TV Cultura")).to_be_visible()
        search.fill("CÚLTURA")
        expect(live.get_by_role("button", name="Reproduzir TV Cultura")).to_be_visible()
        expect(live.get_by_role("button", name="Reproduzir TV Brasil")).to_have_count(0)
        expect(news.get_by_role("button", name="Reproduzir SBT News")).to_have_count(0)
        expect(feedback).to_contain_text("1 canal")
        search.press("Enter")
        expect(feedback).to_be_focused()
        search.fill("um-canal-que-nao-existe")
        expect(live.get_by_role("button", name="Reproduzir TV Cultura")).to_have_count(0)
        expect(feedback).to_have_text("Nenhum canal encontrado.")
        expect(page.locator("#clearSearch")).to_be_visible()
        page.get_by_role("navigation", name="Menu principal").get_by_role(
            "link", name="Notícias", exact=True).click()
        expect(search).to_have_value("")
        expect(news.get_by_role("button", name="Reproduzir SBT News")).to_be_visible()
        expect(page).to_have_url(re.compile(re.escape(URL) + r"/brava-tv-online/?#noticias$"))
        search.fill("skipped")
        search.press("Escape")
        expect(search).to_have_value("")
        expect(page.locator("#clearSearch")).not_to_be_visible()
        search.fill("cultura")
        page.locator("#clearSearch").click()
        expect(search).to_be_focused()
        expect(search).to_have_value("")

    def test_favorito_e_historico_continuam_apos_recarregar(self):
        page = self.browser.new_page(viewport={"width": 390, "height": 844})
        self.addCleanup(page.close)
        page.route("**/api/live/status", lambda r: r.fulfill(json={
            "states": {"tv-cultura": "live"},
        }))
        page.route("**/api/live/tv-cultura?format=json",
                   lambda r: r.fulfill(json={"state": "live", "embed": CULTURA}))
        page.route(CULTURA, lambda r: r.fulfill(content_type="text/html", body="<p>TV Cultura</p>"))
        page.goto(URL + "/brava-tv-online/")
        public = page.locator("#public-rail")
        public.get_by_role("button", name="Salvar TV Cultura na Minha Lista").click()
        remove = public.get_by_role("button", name="Remover TV Cultura da Minha Lista")
        expect(remove).to_have_attribute("aria-pressed", "true")
        public.get_by_role("button", name="Reproduzir TV Cultura").click()
        expect(page.locator("#playerFrame iframe")).to_have_attribute("src", CULTURA)
        page.get_by_role("button", name="Fechar player").click()
        page.reload()
        for selector in ("#favoritesRail", "#recentRail"):
            expect(page.locator(selector).get_by_role(
                "button", name="Reproduzir TV Cultura")).to_be_visible()
        remove.click()
        expect(page.locator("#favoritesEmpty")).to_be_visible()
        expect(page.locator("#recentRail").get_by_role(
            "button", name="Reproduzir TV Cultura")).to_be_visible()
