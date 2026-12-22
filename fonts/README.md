# fonts

跟「記帳幫手」同一套字型檔，在「設定 → 外觀 → 字體」選了才會載入（`js/look.js`）。每種字型都分成兩份，`*.css` 用 unicode-range 讓瀏覽器只下載畫面上用得到的那份；`*-preview.woff2` 只有幾個字，給設定頁預覽用。

- **全瀨體**（`allseto-*`，cjkFonts）：字型檔本身沒有附授權文字，請以字型來源網站（cjkFonts）公告的授權條款為準，再決定是否繼續公開放在這個專案。
- **隨峰體**（`thepeak-*`，The Peak Font Beta V0.102，作者阿坤／cjkFonts，https://cjkfonts.io）：SIL Open Font License 1.1（寫在字型檔內）。
- **馬路口圓體**（`maruko-*`，Maruko Gothic CJK TC Medium，max32002，https://github.com/max32002/maruko-gothic）：SIL Open Font License 1.1，全文在 `OFL-maruko-gothic.txt`。
- **朱雀仿宋**（`zhuque-*`，Zhuque Fangsong technical preview 0.212，TrionesType／JadeFoci）：SIL Open Font License 1.1（寫在字型檔內）。
- **霞鶩文楷**、**芫荽手寫**：從 Google Fonts 載入，不放在這裡。

字型沒有的字，會自動用思源黑體或系統字補上。
