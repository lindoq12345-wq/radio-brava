// Music streams use a specific broadcast because the same artist operates both channels.
export const liveChannels = [
  {id: "record-news", section: "tv", title: "Record News", channel: "UCuiLR4p6wQ3xLEm15pEn1Xw", color: "#135b7c"},
  {id: "abc-news-live", section: "tv", title: "ABC News Live", channel: "UCBi2mrWuNuyYy4gbM6fU18Q", color: "#394981"},
  {id: "nasa-live", section: "tv", title: "NASA", channel: "UCLA_DiR1FfKNvjuUpBHmylQ", color: "#513579"},
  {id: "euronews-pt", section: "tv", title: "Euronews em Português", channel: "UCUmEPYxmnyQDeRUcFkslmQw", color: "#156663"},
  {id: "tv-camara", section: "aberta", title: "TV Câmara", player: "https://www.camara.leg.br/tv/aovivo/embed", manifest: "https://stream3.camara.gov.br/tv1/manifest.m3u8", color: "#325579"},
  {id: "tv-senado", section: "aberta", title: "TV Senado", channel: "UCLgti7NuK0RuW9wty-fxPjQ", color: "#365e72"},
  {id: "tv-brasil", section: "aberta", title: "TV Brasil", player: "https://aovivo.ebc.com.br/embed-tvbrasil.html", manifest: "https://tvbrasil-stream.ebc.com.br/index.m3u8", color: "#24685f"},
  {id: "tv-cultura", section: "aberta", title: "TV Cultura", player: "https://culturaplay.tvcultura.com.br/embeds/13643-01-tv-cultura-ao-vivo", manifest: "https://player-tvcultura.stream.uol.com.br/live/tvcultura.m3u8", color: "#2f5278"},
  {id: "canal-gov", section: "aberta", title: "Canal Gov", channel: "UCjaWLFTNqLkq3ZY2BJ4NYRg", color: "#306555"},
  {id: "canal-goat", section: "esportes", title: "Canal GOAT", channel: "UC_oToDrJ6uca7d1dFVBmLtg", color: "#935330"},
  {id: "lnf-tv", section: "esportes", title: "LNF TV", channel: "UCBDt7m7iQrrz6PMFWfV5tGQ", color: "#286768"},
  {id: "volei-brasil", section: "esportes", title: "Vôlei Brasil", channel: "UCas3I6sh_-cf6O2fI1FO9vQ", color: "#355d99"},
  {id: "sbt-news", section: "esportes", title: "SBT News", channel: "UC376n347Ob5Lwzq2WGzF1AA", color: "#783858"},
  {id: "cnn-brasil", section: "esportes", title: "CNN Brasil", channel: "UCvdwhh_fDyWccR42-rReZLw", color: "#98363c"},
  {id: "band-jornalismo", section: "esportes", title: "Band Jornalismo", channel: "UCoa-D_VfMkFrCYodrOC9-mA", color: "#804f26"},
  {id: "canal-saude", section: "esportes", title: "Canal Saúde", channel: "UC0Q3GfF9amdyyjTA9DpTnyw", color: "#23685a"},
  {id: "radio-mec", section: "radio", title: "Rádio MEC", player: "https://aovivo.ebc.com.br/embed-audio.html?emissora=radio-mec-fm---rio-de-janeiro", manifest: "https://radiomecfm-stream.ebc.com.br/ebc/radiomecfm/playlist.m3u8", color: "#55733c"},
  {id: "bandnews-fm", section: "radio", title: "BandNews FM", channel: "UCWijW6tW0iI5ghsAbWDFtTg", color: "#165e62"},
  {id: "lofi-hip-hop", section: "radio", title: "Lofi Hip Hop", channel: "UCSJ4gkVC6NrvII8umztf0Ow", color: "#784224", video: "rFZHOHl-L8A"},
  {id: "synthwave", section: "radio", title: "Synthwave Radio", channel: "UCSJ4gkVC6NrvII8umztf0Ow", color: "#643e86", video: "4xDzrJKXOOY"}
].map(station => ({
  ...station,
  embed: "/api/live/" + station.id,
  watch: station.player || (station.video
    ? "https://www.youtube.com/watch?v=" + station.video
    : "https://www.youtube.com/channel/" + station.channel + "/live"),
}));
