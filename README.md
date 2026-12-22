# Casevora-Notes｜外匯交易學習筆記

整理直播重點、上課重點與開單紀錄的個人筆記網站。純前端，不需要安裝套件或編譯，直接放上 GitHub Pages 就能用。

## 資料存在哪裡

筆記、圖片和附件都存在使用者瀏覽器的 IndexedDB（資料庫名稱 `casevora-notes`）。本專案與 GitHub Pages 都不會收到這些資料。換裝置或清除瀏覽資料前，請先在「資料與備份」下載 JSON 備份。

## 檔案說明

| 檔案 | 用途 |
|---|---|
| `js/schema.js` | 三大模組的欄位、狀態與預設分類，要增減欄位改這裡 |
| `js/db.js` | 資料庫讀寫 |
| `js/record.js` | 編輯頁、自動保存、開單追蹤、修改歷史 |
| `js/trade.js` | 直播筆記的盈虧比計算 |
| `js/market.js` | 行情範本、常用術語、從筆記擷取價位 |
| `js/editor.js` | 文字編輯器與圖片調整 |
| `js/files.js` | 圖片、附件、放大檢視 |
| `js/pages.js` | 首頁、清單、搜尋、設定、使用說明 |
| `js/export.js`、`js/backup.js` | PDF、JSON 備份與還原 |
| `js/ai.js`、`backend-example/` | AI 整理與後端範例 |
| `js/cloud.js`、`docs/cloud-sync.md` | 跨裝置同步的預留接口 |
| `sw.js` | 離線開啟；新增 js 檔時要加進清單，並把版本號加一 |

## 部署

Settings → Pages → Deploy from a branch → `main`、`/ (root)`。

## 測試

`pip install playwright pillow && playwright install chromium && python3 tests/e2e.py`

## 安全

- 不要把 API Key 寫進這個公開專案。AI 金鑰只放在後端。
- 這個專案是公開的，請勿把備份檔或真實筆記上傳到這裡。
