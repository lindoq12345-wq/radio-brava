// Use a channel for its current broadcast, or a video for a specific music stream.
export const liveChannels = [
  {
    id: "record-news", section: "tv", title: "Record News", genre: "Notícias do Brasil",
    schedule: "Conforme a programação", guide: "Samsung TV Plus · Brasil",
    channel: "UCuiLR4p6wQ3xLEm15pEn1Xw", video: "N17i5vKfBb8", color: "#135b7c"
  },
  {
    id: "abc-news-live", section: "tv", title: "ABC News Live", genre: "Notícias em inglês",
    schedule: "Canal 24h", guide: "Google TV Freeplay · EUA",
    channel: "UCBi2mrWuNuyYy4gbM6fU18Q", video: "uckBy26QsOw", color: "#394981"
  },
  {
    id: "nasa-live", section: "tv", title: "NASA", genre: "Espaço e missões",
    schedule: "Conforme a programação", guide: "NASA",
    channel: "UCLA_DiR1FfKNvjuUpBHmylQ", video: "ROboUHfPUrU", color: "#513579"
  },
  {
    id: "euronews-pt", section: "tv", title: "Euronews em Português", genre: "Notícias da Europa",
    schedule: "Conforme a programação", guide: "Samsung TV Plus · Brasil",
    channel: "UCUmEPYxmnyQDeRUcFkslmQw", video: "XuZAl-ZPEcA", color: "#156663"
  },
  {
    id: "bandnews-fm", section: "radio", title: "BandNews FM", genre: "Rádio jornalismo",
    schedule: "Conforme a programação", guide: "Samsung TV Plus · Brasil",
    channel: "UCWijW6tW0iI5ghsAbWDFtTg", video: "aiWYS6nIqBQ", color: "#165e62"
  },
  {
    id: "lofi-hip-hop", section: "radio", title: "Lofi Hip Hop", genre: "Batidas para estudar",
    schedule: "Rádio 24h", guide: "Lofi Girl",
    video: "rFZHOHl-L8A", color: "#784224"
  },
  {
    id: "synthwave", section: "radio", title: "Synthwave Radio", genre: "Eletrônica retrô",
    schedule: "Rádio 24h", guide: "Lofi Girl",
    video: "4xDzrJKXOOY", color: "#643e86"
  }
].map(station => ({
  ...station,
  embed: station.channel
    ? "/api/live/" + station.id
    : "https://www.youtube-nocookie.com/embed/" + station.video + "?autoplay=1",
  watch: "https://www.youtube.com/" + (station.channel
    ? "channel/" + station.channel + "/live"
    : "watch?v=" + station.video)
}));
