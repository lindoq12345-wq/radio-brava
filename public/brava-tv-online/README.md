# BRAVA TV Online

Streaming gratuito com canais de TV pública, jornalismo e esportes. O atalho Rádio Brava abre o site separado de rádio.

## Recursos

- Página estática em `index.html`, servida pelo Next.js em `/brava-tv-online/`.
- Players oficiais abrem na própria página. **Janela flutuante** usa o modo nativo do navegador para vídeo direto quando disponível. Para players incorporados, ou se o modo nativo não estiver disponível, mantém o mesmo vídeo em uma miniatura no canto da página. Essa miniatura não fica sobre outros apps. **Ampliar** restaura sem recarregar.
- Menu responsivo na parte superior, com atalhos para as seções da grade.
- Busca por texto com limpeza e feedback; busca por voz em português do Brasil se o navegador oferecer suporte.
- Interface responsiva em `studio.css` e arte vetorial original em `studio-signal.svg`.
- Favoritos e vídeos abertos recentemente são guardados localmente no aparelho, sem conta.
- Navegação dos cards por teclado/controle.
- Cards sem player web público mostram essa limitação e não abrem links externos.

## Hospedagem gratuita

O diretório é publicado pelo projeto Rádio Brava na Vercel em `/brava-tv-online/`. O deploy de produção vem da branch principal no plano Hobby gratuito.

## Reprodução ao vivo

- A grade tem programação em português. TV aberta e pública fica uma vez em **Ao vivo**, com seções separadas de Esportes, Games, Humor e Notícias. O link antigo `#tv-aberta` redireciona para `#ao-vivo`.
- A confirmação do sinal consulta a emissora; no YouTube também confere o vídeo específico, em vez de confiar só no selo da lista. Em Esportes e Games, transmissões anunciadas como replays ou apenas narração não entram na grade.
- O clique faz nova checagem. Para feeds oficiais HLS com acesso público, o vídeo pode tocar no player da Brava e mantém o player da emissora como alternativa. Se a transmissão terminar ou não permitir incorporação, a janela explica o motivo e permite tentar de novo.
- Use a opção **Consultar situação dos canais** para ver inclusive os canais que não estão no ar.
- Consulte as páginas oficiais de [TV Câmara](https://www2.camara.leg.br/camaranoticias/tv/aoVivo.html), [TV Cultura](https://culturaplay.tvcultura.com.br/embeds/13643-01-tv-cultura-ao-vivo) e [Canal Gov](https://canalgov.ebc.com.br/ao-vivo) para conferir a origem dos players.

Validações: `node --experimental-strip-types --test tests/live-broadcast.test.mjs`, `npm run lint`, `npm run typecheck` e `npm run build`. Com o servidor na porta 4328 e Playwright para Python instalado, execute `python -m unittest discover -s tests -p test_brava_tv_browser.py`. O teste do navegador simula mudança de estado da emissora; a reprodução real deve ser verificada separadamente.

### Canais oficiais adicionados
- Esportes: [CazéTV](https://www.youtube.com/channel/UCZiYbVptd3PVPf4f6eR6UaQ), [ge tv](https://www.youtube.com/channel/UCgCKagVhzGnZcuP9bSMgMCg) e [Paulistão](https://www.youtube.com/channel/UCaf4uhI8ItLyM_6kZ5I5Zdw).
- Games: [CBLOL](https://www.youtube.com/channel/UC48rkTlXjRd6pnqqBkdV0Mw), [VALORANT Esports BR](https://www.youtube.com/channel/UCW-4nEie-LVG7LK3CkQeBuw) e [Free Fire Esports Brasil](https://www.youtube.com/channel/UCOaQsQIByJYHyETtw48l_Vw).
- Humor: [PortaTV](https://www.youtube.com/channel/UCQrMiti9PEQ-oxes6BA9hIw), programação contínua quando o sinal estiver ativo. Pode conter linguagem adulta.
