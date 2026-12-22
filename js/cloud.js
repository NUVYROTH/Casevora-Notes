/* 跨裝置同步的預留接口（目前未啟用，不會連到任何雲端）。
   日後接上雲端資料庫時，實作下面四個方法並指定給 CLOUD.adapter。設計說明見 docs/cloud-sync.md */
'use strict';
const CLOUD = {
  adapter: null,
  /* adapter = {
       async signIn(), async signOut(),
       async pull(sinceMs) -> { records:[...], files:[{id,name,type,size,createdAt,blob}] },
       async push({ records, files }) -> void
     } */
  get enabled() { return !!this.adapter; }
};
