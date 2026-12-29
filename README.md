# 🌴 Balance Croatia 2027 — Lineup Explorer & Player

Interactive web app to discover and listen to **all 96 announced artists** of **Balance Croatia 2027** (August 5–9, 2027 • The Garden Resort, Tisno, Croatia) plus **81 full live sets from Balance Croatia 2025 & 2026**.

👉 **Live App:** https://smasherr.github.io/balance-croatia-2027/  
🪞 **Mirror:** https://balance-croatia-2027.netlify.app/

![Balance Croatia 2027 Lineup Explorer](public/preview.png)

## Features

- **All 96 announced 2027 artists** playable directly in-app (SoundCloud DJ sets, YouTube sets, and Spotify top tracks)
- **Fast-skip controls for long DJ sets** (`-1m`, `+5m`, `+10m`, jump to `15m / 30m / 45m`) via SoundCloud Widget API
- **Personal discovery workflow:** mark artists as **Must-See ★**, **Interested**, **Already Know**, or **Skip**, add personal notes, and track discovery progress (`0 / 96`) — saved locally in `localStorage`
- **“Discover Unknown” shuffle** + keyboard shortcuts (`Space`, `←/→`, `R`, `J`, `1–4`)
- **Share & Compare with friends:** generate a compact `#s=...` URL to compare Must-See lists and see mutual matches without overwriting each other’s ratings
- **2025 & 2026 Live Sets Archive:** 81 verified live sets recorded at The Garden Resort (Tisno), cross-linked with the 2027 lineup (`Playing in 2027` filter + official 2026 SoundCloud playlist)
- **Built-in Tracklists (2,750+ tracks across 133 sets):** clickable timestamp cues to jump straight to any track in YouTube/SoundCloud sets (**80/81** Balance Croatia 2025/2026 live sets + **61/96** 2027 artists), live **Now Playing** sync & auto-scroll, full-text track search in the Archive, 1-click **Copy raw** / **Download all raw tracklists (`.txt`)**, and direct **1001Tracklists** search links
- **Seamless Session & Playback Resume (`F5` persistence):** automatically remembers your active tab, filters, sort order, page scroll position, and per-set playback timestamp across reloads
- **Multi-language UI:** English (`EN`), German (`DE`), and Russian (`RU`) with auto-detection

## Run Locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## License

MIT — feel free to fork, star, or adapt for your favorite festival!
