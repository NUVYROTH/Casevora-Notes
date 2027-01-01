# AGENTS.md：交易學習 Notes（Casevora-Notes）

> 給接手的 AI 代理（Claude Code、Codex 等）和協作者看的專案說明。建立於 2027-01-01。
> 這個倉庫沒有 `CLAUDE.md`；以下依 `README.md`、commit 紀錄和先前工作筆記整理，標「（推測）」的是推論。
> 這個倉庫是**公開**的：這份檔案和任何 commit 都不要寫公司名稱、客戶或廠商資料、真實姓名、電子郵件、金鑰。

## 這是什麼、給誰用

擁有者自己用的外匯／加密貨幣交易學習筆記網站：直播筆記（盈虧比計算）、上課重點、開單紀錄（計畫中／持倉中／已出場、追蹤、勝率與統計）、圖片編輯（框起來、並排、畫線）、匯出 PDF／Word、JSON 備份。純前端，沒有編譯步驟。

## 版本

| 版本 | 位置 | 說明 |
|---|---|---|
| 網址版 | 本倉庫 `main` → `https://nuvyroth.github.io/Casevora-Notes/` | 資料存在瀏覽器 IndexedDB `casevora-notes` |
| 雲端版 | 私人 claude.ai Artifact（多檔） | 資料存在登入者的 claude.ai 帳號 |

- 雲端版打包：`python3 -I tools/build_cloud.py <repo> <輸出資料夾>`，再整個資料夾發布；capabilities 用 db、user、assets、downloads。
- 兩邊要一起更新（擁有者習慣說「雲端版和 GitHub 版都上線」）。

## 檔案

- `index.html`、`css/`、`js/`（各模組用途見 `README.md` 的表）、`sw.js`（新增 js 檔要加進清單並把版本號加一）。
- `cloud/`：雲端版的儲存層（`cloud-store.js` 模擬 IndexedDB 介面）；`js/cloud.js` 是跨裝置同步的預留接口，說明在 `docs/cloud-sync.md`。
- `backend-example/ai-proxy-worker.js`：AI 代理的範例；**AI 金鑰只能放後端，不能進這個公開倉庫**。
- `tests/e2e.py`：Playwright 端對端測試（`pip install playwright pillow && playwright install chromium && python3 tests/e2e.py`）。開單部分的測試可能落後於程式（推測）。

## 修改流程（推測）

- 遠端有很多 `claude/<功能>` 分支，看起來是每個需求一個分支、做完合併到 `main`。合併前先問擁有者。

## 踩過的坑

- 打包雲端版後檢查頂層名稱不要撞名（曾經 `CLOUD` 重複，雲端存取整個沒載入）。
- 更新後第一次開可能還跑舊快取，第二次才是新版。
- 字體：有一款字體的授權不確定，放進公開倉庫前要先確認授權。
- 不要把備份檔或真實筆記上傳到這個倉庫。

## Casevoras 系列共通規則

- 回覆擁有者一律用**繁體中文**，白話、短、先講結果；不要重複問已回答過的事。
- 程式碼裡**不能有任何金鑰**（API key、`service_role` 等）。
- 測試、截圖一律用**假資料**（例：王小明、作業員 A、0912-345-678、TEST-001），電腦與手機（約 390 寬）尺寸都要看，手機不能左右捲動。
- 頁面上的誠實文案（本機儲存・僅在此裝置此瀏覽器有效・請勿用無痕視窗・定期下載備份）不能拿掉。
- 每一頁都有使用說明；改功能時要**同一次**把說明一起改。
- 沒有擁有者一句「可以上線」（或同意直接上線的話），不要合併到 `main`。
- 這個雲端工作環境常常連不到 `*.github.io`，沒辦法親自看線上版時要老實說。
