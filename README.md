# Trace Lens

**English** · [繁體中文](./README.zh-TW.md)

> An **offline AR tracing PWA**: overlay a translucent reference on the live camera so you can draw on real paper through the phone screen.

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default. Full text: [LICENSE](./LICENSE).

<p align="center">
  <a href="https://reikama414.github.io/trace-lens/">Live demo</a>
  ·
  <a href="https://github.com/ReiKama414/trace-lens">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">Portfolio</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#license--rights">License</a>
</p>

---

## Highlights

- **Camera + overlay** — rear camera live view with a translucent imported image on top.
- **Gestures** — one-finger drag, two-finger pinch and rotate; mouse wheel zooms on desktop.
- **Layer controls** — opacity, horizontal and vertical flip, lock, and fine position nudges. When locked, two-finger gestures zoom the camera instead.
- **On-device line extract** — edge detection with sensitivity, smooth, thickness, and color; optional white-background removal. No remote API.
- **Camera tools** — zoom, torch, front/rear switch, plus grayscale, invert, brightness, and contrast on the image or the camera feed.
- **Stays local** — IndexedDB projects, installable PWA, offline after a production build, optional keep-awake and immersive mode.

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React · TypeScript · Vite |
| State | Zustand |
| Picture | Canvas 2D · MediaDevices |
| Storage | IndexedDB (`idb`) |
| Icons | Lucide |
| Install | vite-plugin-pwa |

## Quick start

Use a recent Node.js and a Chromium-based browser. Camera access needs HTTPS or `localhost`.

```bash
npm install
npm run dev
```

Open the URL Vite prints. For a phone on the same network, use the LAN address over HTTPS, or deploy the `dist/` build.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server with HMR (`host: true`) |
| `npm run build` | Typecheck and production build |
| `npm run preview` | Serve the build (registers the service worker) |
| `npm run typecheck` | Typecheck only |
| `npm run icons` | Regenerate PWA icons from `scripts/make-icons.mjs` |

> **Note:** Offline install and caching need `npm run build` then `npm run preview` (or a static HTTPS host). The camera does not work on insecure remote HTTP.

## Usage

1. Allow camera permission when prompted.
2. Import a reference image (button, drag-and-drop, or paste on desktop).
3. Drag, pinch, and rotate until the overlay matches the paper.
4. Lower opacity, extract lines, or lock the layer and zoom the camera.
5. Projects save automatically in IndexedDB; rename, duplicate, or delete from the projects screen.

## Project structure

```
trace-lens/
├── public/icons/         # PWA icons
├── scripts/make-icons.mjs
├── src/
│   ├── components/       # Chrome, stage, panels, screens
│   ├── lib/              # Camera, canvas engine, processing, IndexedDB
│   ├── styles/app.css
│   ├── App.tsx
│   ├── main.tsx
│   └── store.ts
├── index.html
├── LICENSE
├── README.md
└── README.zh-TW.md
```

## Third-party code

Dependencies in `package.json` keep their own licenses. The application source in this repository is MIT.

## Links

| | |
| --- | --- |
| Live demo | [GitHub Pages](https://reikama414.github.io/trace-lens/) |
| Repository | [trace-lens](https://github.com/ReiKama414/trace-lens) |
| Author | [ReiKama414](https://github.com/ReiKama414) |
| Portfolio | [Personal site](https://reikama414.vercel.app/) |
| Full license text | [LICENSE](./LICENSE) |

---

## License / Rights

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default.

Copyright (c) 2026 ReiKama414.

- [GitHub](https://github.com/ReiKama414/trace-lens)
- [Portfolio](https://reikama414.vercel.app/)
- [Full license text](./LICENSE)

---

<sub>Trace Lens · ReiKama414 · MIT License</sub>
