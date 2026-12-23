import sys, shutil, os, re
src, out = sys.argv[1], sys.argv[2]
if os.path.isdir(out):
    shutil.rmtree(out)
os.makedirs(out + '/js'); os.makedirs(out + '/css'); os.makedirs(out + '/icons/pets'); os.makedirs(out + '/fonts')
for f in os.listdir(src + '/js'):
    shutil.copy(f'{src}/js/{f}', f'{out}/js/{f}')
shutil.copy(f'{src}/cloud/cloud-store.js', f'{out}/js/cloud-store.js')
shutil.copy(f'{src}/cloud/cloud-shim.js', f'{out}/js/cloud-shim.js')
css = open(f'{src}/css/style.css', encoding='utf-8').read() + '\n' + open(f'{src}/cloud/cloud.css', encoding='utf-8').read()
open(f'{out}/css/style.css', 'w', encoding='utf-8').write(css)
for f in os.listdir(src + '/icons/pets'):
    shutil.copy(f'{src}/icons/pets/{f}', f'{out}/icons/pets/{f}')
shutil.copy(f'{src}/icons/icon-192.png', f'{out}/icons/icon-192.png')
for f in os.listdir(src + '/fonts'):
    if f.endswith(('.css', '.woff2', '.txt')):
        shutil.copy(f'{src}/fonts/{f}', f'{out}/fonts/{f}')


def sub(path, old, new, count=1):
    p = f'{out}/{path}'
    s = open(p, encoding='utf-8').read()
    assert s.count(old) == count, (path, old[:60], s.count(old))
    open(p, 'w', encoding='utf-8').write(s.replace(old, new))


H = 'index.html'
shutil.copy(f'{src}/index.html', f'{out}/index.html')
h = open(f'{out}/{H}', encoding='utf-8').read()
h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n', '', h)
h = h.replace('<link rel="manifest" href="manifest.webmanifest">\n', '').replace('<link rel="apple-touch-icon" href="icons/icon-180.png">\n', '')
h = h.replace(', viewport-fit=cover', '')
h = h.replace('<title>Casevora-Notes｜外匯交易學習筆記</title>', '<title>Casevora-Notes 雲端版</title>\n<meta name="claude:search" content="外匯與 SMC 交易學習筆記本：記直播重點、上課重點和每一筆交易，會自動算盈虧比。資料存在自己的 claude.ai 帳號，電腦和手機打開同一個網址就是同一份。可愛吉祥物、六種色調，像交易日誌、交易筆記本、學習筆記。">')
h = h.replace('<script src="js/look.js"></script>', '<script src="js/cloud-shim.js"></script>\n<script src="js/look.js"></script>')
h = h.replace('<script src="js/app.js"></script>', '<script src="js/cloud-store.js"></script>\n<script src="js/app.js"></script>')
h = h.replace('外匯交易學習筆記・資料只存在這台裝置', '外匯交易學習筆記・claude.ai 雲端版')
assert 'Content-Security-Policy' not in h and 'cloud-store.js' in h and 'cloud-shim.js' in h and 'claude:search' in h
open(f'{out}/{H}', 'w', encoding='utf-8').write(h)

sub('js/app.js', '>資料只存在這台裝置的這個瀏覽器<', '>資料存在你的 claude.ai 帳號<')
sub('js/app.js', "  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});\n", '')
sub('js/pages.js', '筆記和圖片只存在這台裝置的這個瀏覽器，清除瀏覽資料就會不見。', '筆記和圖片會自動存到你的 claude.ai 帳號，電腦和手機打開這個網址就是同一份。')
sub('js/pages.js', '筆記只存在這個瀏覽器，清除瀏覽資料就會消失。', '雲端版會自動存到 claude.ai 帳號，也可以下載一份備份放在電腦。')
sub('js/pages.js', '>色調和字體只存在這台裝置，換手機或電腦要再選一次。', '>色調、字體和背景圖只存在這台裝置，換手機或電腦要再選一次。')
sub('js/pages.js', "<h2>資料存在哪裡</h2><p>筆記、圖片和附件都存在<b>這台裝置的這個瀏覽器</b>裡（IndexedDB），不會上傳。GitHub Pages 只負責提供網頁，沒有雲端資料庫，所以換手機、換電腦或換瀏覽器，都看不到這裡的資料。</p>",
    "<h2>資料存在哪裡</h2><p>這是 claude.ai 雲端版：筆記、圖片和附件都存在<b>你自己的 claude.ai 帳號</b>裡，只有你看得到。電腦和手機登入同一個帳號、打開這個網址，就是同一份資料。GitHub 網址的版本是另外一份，兩邊不會互通，要搬資料請用下面的備份和還原。</p>")
sub('js/pages.js', "<section class=\"panel\"><h2>跨裝置同步</h2><p>尚未啟用。要在另一台裝置使用，請先下載備份，再到那台裝置還原。</p></section>",
    "<section class=\"panel\"><h2>跨裝置同步</h2><p>已經開啟。右下角會顯示「已存到 claude.ai 帳號」。</p></section>")
sub('js/pages.js', "'⚠️ 資料只在這台裝置的這個瀏覽器。請勿用無痕視窗，關掉資料就會消失。建議每週到「資料與備份」下載一次，並把檔案存到雲端硬碟或另一台電腦。'",
    "'這是 claude.ai 雲端版，資料會自動存到你的 claude.ai 帳號。想多留一份，可以到「資料與備份」下載備份檔。'")
# 雲端版不需要「請瀏覽器長期保留資料」
sub('js/pages.js', "${kept || !navigator.storage?.persist ? '' : '<button class=\"btn\" data-act=\"persist\">請瀏覽器長期保留資料</button>'}", '')
sub('js/pages.js', "${est ? `，這個網域約使用 ${showSize(est.usage || 0)}` : ''}。${kept ? '瀏覽器已答應長期保留資料。' : ''}", '。')
print('built')
