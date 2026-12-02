# Trace Lens 描圖鏡

[English](./README.md) · **繁體中文**

> **離線 AR 描圖 PWA**：把半透明參考圖疊在即時相機畫面上，用手機螢幕對準實體紙張描圖

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外，全文見 [LICENSE](./LICENSE)

<p align="center">
  <a href="https://reikama414.github.io/trace-lens/">線上示範</a>
  ·
  <a href="https://github.com/ReiKama414/trace-lens">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">個人網站</a>
  ·
  <a href="#快速開始">快速開始</a>
  ·
  <a href="#license--權限">授權</a>
</p>

---

## 亮點

- **相機與圖層** — 後置相機即時畫面，匯入的圖片以半透明圖層疊在上面
- **手勢** — 單指拖曳、雙指縮放與旋轉；桌面可用滑鼠滾輪縮放
- **圖層控制** — 透明度、水平／垂直鏡像、鎖定與位置微調。鎖定後雙指改成控制相機變焦
- **本機線稿提取** — 邊緣偵測，可調靈敏度、平滑、粗細與顏色，並可去除白底。不走遠端 API
- **相機工具** — 變焦、手電筒、前後鏡頭切換，以及灰階、反色、亮度、對比（可套在圖片或相機畫面）
- **留在本機** — IndexedDB 專案、可安裝 PWA、正式建置後可離線，並支援螢幕恆亮與沉浸模式

## 技術棧

| 層級 | 選用 |
| --- | --- |
| UI | React · TypeScript · Vite |
| 狀態 | Zustand |
| 畫面 | Canvas 2D · MediaDevices |
| 儲存 | IndexedDB（`idb`） |
| 圖示 | Lucide |
| 安裝 | vite-plugin-pwa |

## 快速開始

需要近期的 Node.js，以及 Chromium 系瀏覽器。相機需在 HTTPS 或 `localhost`

```bash
npm install
npm run dev
```

開啟 Vite 印出的網址。同網段手機實測請走 HTTPS，或部署 `dist/` 建置結果

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器，含 HMR（`host: true`） |
| `npm run build` | 型別檢查並產出正式建置 |
| `npm run preview` | 預覽建置結果（會註冊 service worker） |
| `npm run typecheck` | 只做型別檢查 |
| `npm run icons` | 以 `scripts/make-icons.mjs` 重新產出 PWA 圖示 |

> **提醒：** 離線安裝與快取需要先 `npm run build`，再 `npm run preview`（或靜態 HTTPS 主機）。非安全的遠端 HTTP 無法使用相機

## 操作

1. 依提示允許相機權限
2. 匯入參考圖（按鈕、拖放，或桌面貼上）
3. 拖曳、捏合、旋轉，讓圖層對齊紙張
4. 調低透明度、提取線稿，或鎖定圖層後改用雙指變焦相機
5. 專案會自動存進 IndexedDB；可在專案頁重新命名、複製或刪除

## 專案結構

```
trace-lens/
├── public/icons/         # PWA 圖示
├── scripts/make-icons.mjs
├── src/
│   ├── components/       # 介面、舞台、面板、畫面
│   ├── lib/              # 相機、Canvas 引擎、影像處理、IndexedDB
│   ├── styles/app.css
│   ├── App.tsx
│   ├── main.tsx
│   └── store.ts
├── index.html
├── LICENSE
├── README.md
└── README.zh-TW.md
```

## 第三方程式

`package.json` 的依賴維持各自授權。本倉庫應用程式原始碼為 MIT

## 連結

| | |
| --- | --- |
| 線上示範 | [GitHub Pages](https://reikama414.github.io/trace-lens/) |
| 倉庫 | [trace-lens](https://github.com/ReiKama414/trace-lens) |
| 作者 | [ReiKama414](https://github.com/ReiKama414) |
| 作品集 | [個人網站](https://reikama414.vercel.app/) |
| 授權全文 | [LICENSE](./LICENSE) |

---

## License / 權限

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外

Copyright (c) 2026 ReiKama414

- [GitHub](https://github.com/ReiKama414/trace-lens)
- [個人網站](https://reikama414.vercel.app/)
- [授權全文](./LICENSE)

---

<sub>Trace Lens · ReiKama414 · MIT License</sub>
