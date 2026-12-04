// Canais oficiais com programação em português; disponibilidade é verificada antes de abrir.
export const liveChannels = [
  {id: "record-news", section: "noticias", title: "Record News", channel: "UCuiLR4p6wQ3xLEm15pEn1Xw", color: "#135b7c"},
  {id: "euronews-pt", section: "noticias", title: "Euronews em Português", channel: "UCUmEPYxmnyQDeRUcFkslmQw", color: "#156663"},
  {id: "tv-camara", section: "aberta", title: "TV Câmara", player: "https://www2.camara.leg.br/camaranoticias/tv/embedAoVivo.html", manifest: "https://stream3.camara.gov.br/tv1/manifest.m3u8", color: "#325579"},
  {id: "tv-senado", section: "aberta", title: "TV Senado", channel: "UCLgti7NuK0RuW9wty-fxPjQ", color: "#365e72"},
  {id: "tv-brasil", section: "aberta", title: "TV Brasil", player: "https://aovivo.ebc.com.br/embed-tvbrasil.html", manifest: "https://tvbrasil-stream.ebc.com.br/index.m3u8", color: "#24685f"},
  {id: "tv-cultura", section: "aberta", title: "TV Cultura", player: "https://culturaplay.tvcultura.com.br/embeds/13643-01-tv-cultura-ao-vivo/embed", manifest: "https://player-tvcultura.stream.uol.com.br/live/tvcultura.m3u8", color: "#2f5278"},
  {id: "canal-gov", section: "aberta", title: "Canal Gov", player: "https://aovivo.ebc.com.br/embed-canalgov.html?autoplay=1&v=2", manifest: "https://canalgov-stream.ebc.com.br/index.m3u8", color: "#306555"},
  {id: "canal-goat", section: "esportes", title: "Canal GOAT", channel: "UC_oToDrJ6uca7d1dFVBmLtg", color: "#935330"},
  {id: "lnf-tv", section: "esportes", title: "LNF TV", channel: "UCBDt7m7iQrrz6PMFWfV5tGQ", color: "#286768"},
  {id: "volei-brasil", section: "esportes", title: "Vôlei Brasil", channel: "UCas3I6sh_-cf6O2fI1FO9vQ", color: "#355d99"},
  {id: "sbt-news", section: "noticias", title: "SBT News", channel: "UC376n347Ob5Lwzq2WGzF1AA", color: "#783858"},
  {id: "cnn-brasil", section: "noticias", title: "CNN Brasil", channel: "UCvdwhh_fDyWccR42-rReZLw", color: "#98363c"},
  {id: "band-jornalismo", section: "noticias", title: "Band Jornalismo", channel: "UCoa-D_VfMkFrCYodrOC9-mA", color: "#804f26"},
  {id: "canal-saude", section: "noticias", title: "Canal Saúde", channel: "UC0Q3GfF9amdyyjTA9DpTnyw", color: "#23685a"},
  {id: "radio-mec", section: "radio", title: "Rádio MEC", player: "https://aovivo.ebc.com.br/embed-audio.html?emissora=radio-mec-fm---rio-de-janeiro", manifest: "https://radiomecfm-stream.ebc.com.br/ebc/radiomecfm/playlist.m3u8", color: "#55733c"},
  {id: "bandnews-fm", section: "radio", title: "BandNews FM", channel: "UCWijW6tW0iI5ghsAbWDFtTg", color: "#165e62"}
].map(station => ({
  ...station,
  embed: "/api/live/" + station.id,
  watch: station.player || "https://www.youtube.com/channel/" + station.channel + "/live",
}));
