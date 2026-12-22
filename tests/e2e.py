"""驗收測試：python3 tests/e2e.py [網址]。需要 playwright 與 Pillow。全部使用假資料。"""
import sys, json, io, os, tempfile, threading, http.server, functools
from datetime import date, timedelta
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHOT=os.environ.get('SHOTS')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_POST(self):
        b=json.loads(self.rfile.read(int(self.headers['Content-Length']))); H.got=b
        self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(json.dumps({'text':'## 核心\n- **甲**重點\n- 乙<script>alert(1)</script>'}).encode())
if len(sys.argv)>1: URL=sys.argv[1]
else:
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=ROOT)); threading.Thread(target=s.serve_forever,daemon=True).start(); URL=f'http://localhost:{s.server_port}/'
T=tempfile.mkdtemp(); pics=[]
for n,(ext,c) in enumerate((('jpg','#2c6e8f'),('png','#8f6b2c'),('webp','#4b7d43'))):
    im=Image.new('RGB',(1200,800),c); ImageDraw.Draw(im).ellipse((300,150,900,650),fill='white'); p=f'{T}/p{n}.{ext}'; im.save(p); pics.append(p)
big=f'{T}/big.jpg'; Image.effect_noise((4000,3000),90).convert('RGB').save(big,quality=92)
bad=f'{T}/bad.jpg'; open(bad,'wb').write(b'nope'); pdf=f'{T}/handout.pdf'; open(pdf,'wb').write(b'%PDF-1.4 fake'); srt=f'{T}/a.srt'
open(srt,'w').write('1\n00:00:01,000 --> 00:00:03,000\n今天談停損\n\n2\n00:00:03,000 --> 00:00:05,000\n先看 2026 年走勢\n'); big5=f'{T}/b.txt'; open(big5,'wb').write('繁體舊檔'.encode('big5'))
N=[0,0]
def wf(p,expr): # 網站的安全政策禁止 eval，因此用輪詢等待條件成立
    for _ in range(100):
        if p.evaluate(expr): return
        p.wait_for_timeout(100)
    raise TimeoutError(expr+' | '+str(p.evaluate("document.querySelector('#saveState')?.textContent+' '+JSON.stringify([V?.dirty,V?.failed,V?.conflict,!!saving])")))

def ok(name,c,info=''):
    N[0 if c else 1]+=1; print(('✓ ' if c else '✗ ')+name, '' if c else info)
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':1366,'height':860},accept_downloads=True,locale='zh-TW'); g=ctx.new_page(); errs=[]
    ctx.on('weberror',lambda e:errs.append(str(e.error))); g.on('console',lambda m:m.type=='error' and errs.append(m.text))
    def go(h,p=None): p=p or g; p.goto(URL+'#/'+h); p.wait_for_timeout(250)
    def saved(p=None): wf(p or g,"document.querySelector('#saveState').textContent.startsWith('已自動保存')")
    def shot(n,p=None,full=False):
        if SHOT: (p or g).screenshot(path=f'{SHOT}/{n}.png',full_page=full)
    def pick(sel,files,p=None):
        q=p or g
        with q.expect_file_chooser() as fc: q.click(sel)
        fc.value.set_files(files)
    F=lambda k:f'[data-path="f.{k}"]'
    go('home'); ok('首頁顯示五項統計',g.locator('.stats a').count()==5); shot('home_empty')
    # 直播
    go('live/new'); ok('空白新增不會留下紀錄',g.evaluate('REC.size')==0)
    g.fill(F('title'),'測試直播：盤整區間怎麼看'); g.fill(F('url'),'https://youtube.com/live/pT-uKRbZuA4?feature=share'); g.fill(F('speaker'),'王小明'); g.select_option(F('cat'),'行情復盤')
    ok('辨識 YouTube 網址',g.locator('[data-act=ytPlay]').count()==1)
    ed=g.locator('.rich.main').first; ed.click(); g.keyboard.type('核心觀念'); g.click('[data-ed=block][data-v=h2]'); g.keyboard.press('End'); g.keyboard.press('Enter'); g.click('[data-ed=block][data-v=p]')
    g.keyboard.type('先看區間'); g.keyboard.press('Shift+Home'); g.click('[data-ed=bold]'); g.click('[data-ed=color] >> nth=0'); g.click('[data-ed=mark] >> nth=0'); g.keyboard.press('End'); g.keyboard.press('Enter'); g.click('[data-ed=clear]')
    g.click('[data-ed=ul]'); g.keyboard.type('重點一'); ok('清除格式後輸入一般文字',g.evaluate("!readRich(document.querySelector('.rich.main')).split('<li>')[1].includes('style')")); g.keyboard.press('Enter'); g.keyboard.type('重點二'); g.keyboard.press('Enter'); g.keyboard.press('Enter'); g.click('[data-ed=ol]'); g.keyboard.type('步驟一'); g.keyboard.press('Enter'); g.keyboard.press('Enter')
    pick('[data-ed=image]',pics[:2]); g.wait_for_selector('.rich figure img[src^=blob]'); ok('筆記可一次插入多張圖片',g.locator('.rich figure').count()==2)
    g.locator('.rich figcaption').first.click(); g.keyboard.type('區間示意圖')
    g.locator('.rich figure img').first.click(); g.click('[data-fg=w][data-v="50"]'); ok('調整圖片大小',g.locator('.rich figure').first.get_attribute('data-w')=='50'); shot('fig')
    f0=g.locator('.rich figure').first.get_attribute('data-fid'); g.click('[data-fg=down]'); ok('圖片可移動位置',g.locator('.rich figure').nth(1).get_attribute('data-fid')==f0)
    g.locator('.rich figure img').first.click(); pick('[data-fg=swap]',pics[2]); g.wait_for_timeout(300); ok('替換圖片後仍正常顯示',g.locator('.rich figure img[src^=blob]').count()==2)
    g.locator('.rich figure img').first.dblclick(); ok('點兩下放大圖片',g.locator('.lbx[open]').count()==1); g.click('.lbx [data-l="0"]')
    g.locator('.rich.main').first.locator('> p').last.click(); g.click('[data-ed=table]'); g.click('.dlg .pri'); g.wait_for_timeout(150); g.keyboard.type('項目'); ok('插入表格後可直接輸入',g.inner_text('.rich th >> nth=0')=='項目'); g.click('[data-ed="row+"]'); g.click('[data-ed="col+"]'); ok('表格可加列加欄',g.evaluate("[document.querySelector('.rich table').rows.length,document.querySelector('.rich table').rows[0].cells.length]")==[4,4])
    g.locator('.rich.main').first.locator('> p').last.click(); g.click('[data-ed=note]'); g.keyboard.type('我的補充'); 
    g.locator('.rich.main').first.locator('> p').last.click(); g.click('[data-ed=link]'); g.fill('.dlg [name=u]','example.com'); g.fill('.dlg [name=t]','參考'); g.click('.dlg .pri'); g.wait_for_timeout(150)
    ok('連結自動補 https',g.locator('.rich a[href="https://example.com"]').count()==1,g.locator('.rich.main').first.inner_html()[-700:])
    g.fill('#todoNew','複習停損'); g.keyboard.press('Enter'); g.fill('#tagIn','投資、區間'); g.keyboard.press('Enter')
    pick('[data-act=importText]',srt); wf(g,"document.querySelector('[data-path=\"f.transcript\"]').value"); g.click('[data-act=cleanText]'); ok('清除時間碼保留內文',g.input_value(F('transcript'))=='今天談停損\n先看 2026 年走勢',g.input_value(F('transcript')))
    pick('[data-act=importText]',big5); g.wait_for_timeout(200); ok('可讀 Big5 文字檔','繁體舊檔' in g.input_value(F('transcript')))
    pick('.fgroup[data-group="files.files"] [data-act=gAdd]',pics+[pdf,bad]); g.wait_for_selector('.fdoc'); g.wait_for_timeout(300)
    ok('JPG／PNG／WEBP 與附件都能上傳，壞檔被擋下',g.locator('.gpic').count()==3 and g.locator('.fdoc').count()==1); g.locator('.gpic .cap').first.fill('盤面截圖')
    saved(); rid=g.evaluate('V.rec.id'); ok('網址改成正式紀錄',rid in g.url); shot('live_edit'); shot('live_full',full=True)
    pick('.fgroup [data-act=gAdd]',big); wf(g,'V.rec.files.files.length==5'); ok('大照片自動縮小',g.evaluate("V.rec.files.files[4].size")<os.path.getsize(big)); 
    # 盈虧比
    C=lambda **k:g.evaluate('t=>calcTrade(t)',dict(dict(side='long',entry='100',stop='95',targets=['115'],fee='',loss=''),**k))
    c=C(); ok('盈虧比：做多 100／95／115 為 3：1，打平勝率 25%',abs(c['rows'][0]['rr']-3)<1e-9 and abs(c['rows'][0]['win']-25)<1e-9)
    c=C(side='short',entry='1,500',stop='１５２０',targets=['1450','1400'],fee='0.05',loss='50'); nr=20+.0005*3020; ok('盈虧比：做空、多止盈、手續費、倉位',abs(c['rows'][0]['rr']-2.5)<1e-9 and abs(c['rows'][1]['net']-(100-.0005*2900)/nr)<1e-9 and abs(c['size']-50/nr)<1e-9,str(c))
    ok('盈虧比：方向填錯會提醒','err' in C(stop='105') and C(targets=['90'])['bad'] and 'err' in C(side='short'))
    g.click('[data-act=tpAdd]'); g.fill('.trade [data-tf=name]','範例商品 1 小時'); pick('.trade [data-act=gAdd]',pics[0]); g.wait_for_selector('.trade .gpic'); g.fill('.trade [data-tf=entry]','100'); g.fill('.trade [data-tf=stop]','95'); g.fill('.trade [data-tg="0"]','115'); g.click('.trade [data-act=tgAdd]'); g.fill('.trade [data-tg="1"]','120'); g.fill('.trade [data-tf=fee]','0.05'); g.fill('.trade [data-tf=loss]','50')
    ok('填入價位即時顯示結果','3：1' in g.inner_text('.tr-out') and '4：1' in g.inner_text('.tr-out'),g.inner_text('.tr-out')); saved(); g.locator('#sec_trade').scroll_into_view_if_needed()
    if SHOT: g.locator('#sec_trade').screenshot(path=SHOT+'/trade.png')
    # 行情筆記
    P=g.evaluate('h=>parseLevels(h)','<h2>BTC</h2><h3>複盤</h3><ol><li>天圖 FVG 69300.5-69901.8(0.62-0.705)</li></ol><h3>做多</h3><ol><li>1H FVG 失衡區 67260-67370.3 (因 15m PO3)</li></ol><h3>-做空</h3><ol><li>跌破 67,829.5 或 5m 67370.3 看反應</li></ol><h2>ETH (早上偏空 1H)</h2><h3>做多</h3><p>流動性 2005.42，0.5 位置</p>')
    ok('正確讀出商品、方向與價位，略過週期和比例',[(l['asset'],l['side'],l['lo'],l['hi']) for l in P]==[('BTC',None,69300.5,69901.8),('BTC','long',67260,67370.3),('BTC','short',67829.5,67829.5),('BTC','short',67370.3,67370.3),('ETH','long',2005.42,2005.42)],str(P))
    keep=g.url; saved(); go('live/new'); g.click('[data-act=market]'); g.fill('.dlg [name=a]','BTC、ETH'); g.click('.dlg .pri'); g.wait_for_timeout(200); ok('範本建立各商品三段',g.locator('.rich.main h2').count()==2 and g.locator('.rich.main h3').count()==6)
    g.locator('.rich.main ol').nth(1).locator('li').click(); g.click('[data-act=terms]'); g.click('[data-ed=term][data-v="1H"]'); g.click('[data-ed=term][data-v="FVG 失衡區"]'); g.keyboard.type('100-110'); g.keyboard.press('Enter'); g.keyboard.type('昨日低點 90'); ok('術語一點就插入',g.locator('.rich.main ol').nth(1).inner_text().startswith('1H FVG 失衡區 100-110'),g.locator('.rich.main ol').nth(1).inner_text())
    g.locator('.rich.main ol').nth(1).locator('li').first.click(); g.keyboard.press('End'); pick('[data-ed=image]',pics[0]); g.wait_for_selector('.rich figure img[src^=blob]'); ok('清單中間插圖，編號接續',g.evaluate("(()=>{const f=document.querySelector('.rich.main figure');return f.previousElementSibling.tagName+f.nextElementSibling.start+f.nextElementSibling.textContent})()")=='OL2昨日低點 90')
    if SHOT: g.evaluate('scrollTo(0,0)'); shot('market')
    saved(); g.click('[data-act=levels]'); g.wait_for_timeout(100); shot('levels'); g.click('.dlg [data-p="110"]'); g.wait_for_timeout(200); ok('從筆記帶入進場價，停損留給使用者填',g.input_value('.trade [data-tf=entry]')=='110' and g.input_value('.trade [data-tf=stop]')=='' and g.evaluate("V.rec.trades[0].side")=='long'); ok('價格欄列出筆記裡的價位',g.locator('#dlLevels option').count()==3)
    saved(); mid=g.evaluate('V.rec.id'); g.reload(); g.wait_for_timeout(400); ok('重開後編號仍接續',g.locator('.rich.main ol[start="2"]').count()==1); g.evaluate(f"purge(['{mid}'])"); g.goto(keep); g.wait_for_timeout(300)
    # AI
    g.click('[data-act=ai]'); ok('沒有後端時提供複製提示詞',g.locator('#aiCopy').count()==1); g.fill('#aiOut','# 摘要\n- 只看**區間**'); g.click('.dlg .pri'); g.wait_for_timeout(200); ok('AI 結果加入筆記並標示草稿','AI 整理草稿' in g.inner_text('.rich.main >> nth=0')); saved()
    before=g.evaluate("JSON.stringify(REC.get(V.rec.id).f)")
    # 關閉再開
    g.close(); g=ctx.new_page(); g.on('console',lambda m:m.type=='error' and errs.append(m.text)); go('live/'+rid); g.wait_for_timeout(400)
    ok('關閉重開後內容完全相同',g.evaluate("JSON.stringify(REC.get(V.rec.id).f)")==before); ok('重開後圖片正常顯示',g.evaluate("[...document.querySelectorAll('.rich figure img')].every(i=>i.naturalWidth>0)"))
    g.fill(F('title'),'改過標題馬上關掉'); g.close(run_before_unload=False); g=ctx.new_page(); g.on('console',lambda m:m.type=='error' and errs.append(m.text)); go('live/'+rid); ok('輸入後立刻關閉也不遺失',g.input_value(F('title'))=='改過標題馬上關掉',g.input_value(F('title')))
    # 上課
    go('class/new'); g.fill(F('title'),'測試課程：SMC 訂單塊'); g.fill('[data-chtitle]','訂單塊'); g.locator('.chap .rich').first.click(); g.keyboard.type('最後一根反向K線'); g.click('.chap [data-act=openRich][data-label="進出場與停損規則"]'); g.keyboard.type('停損放在訂單塊外')
    g.click('[data-act=chAdd]'); g.locator('[data-chtitle]').nth(1).fill('第二章主題'); g.click('.chap >> nth=1 >> [data-act=chUp]'); ok('章節可新增與排序，內容不遺失',g.input_value('[data-chtitle] >> nth=1')=='訂單塊' and '反向K線' in g.inner_text('.chap >> nth=1'))
    pick('.fgroup[data-group="files.board"] [data-act=gAdd]',pics); g.wait_for_selector('.gpic >> nth=2'); g.fill('#tagIn','投資'); g.keyboard.press('Enter'); saved(); ok('相同標籤會互相連結',g.locator('.rel li').count()==1); shot('class_full',full=True)
    go('class/new'); g.locator('.chap .rich').first.click(); g.keyboard.type('先打字'); g.click('[data-ed=ul]'); g.keyboard.type('再變清單'); ok('打字後改成清單，游標位置不變',g.inner_text('.chap .rich >> nth=0').strip()=='先打字再變清單'); g.evaluate('V.dirty=false')
    # 開單
    today=date.today(); go('ticket/new'); no=g.input_value(F('no')); ok('自動產生開單編號',no.startswith('CN-') and no.endswith('-01'),no)
    g.fill(F('item'),'冷藏庫溫度偏高'); g.fill(F('unit'),'品保課'); g.fill(F('owner'),'李小華'); g.select_option(F('cat'),'設備異常'); g.fill(F('due'),str(today-timedelta(3))); g.click('.rich.main'); g.keyboard.type('早上量到 9 度'); saved(); ok('首次填寫不算修改歷史',g.evaluate('V.rec.log.length')==0); tid=g.evaluate('V.rec.id')
    g.fill('[data-draft=text]','調整溫控器'); pick('.fgroup[data-group=draft] [data-act=gAdd]',pics[0]); g.wait_for_selector('.trnew .gpic'); g.click('[data-act=trAdd]'); ok('追蹤後狀態自動改為處理中',g.input_value(F('status'))=='處理中')
    g.fill('[data-draft=text]','廠商到場檢修'); g.click('[data-act=trAdd]'); saved(); ok('可新增多筆追蹤',g.evaluate("V.rec.tracks.filter(t=>t.kind=='note').length")==2)
    g.click('.tl[data-id] [data-act=trEdit] >> nth=0'); g.fill('.dlg [name=text]','廠商到場更換風扇'); g.click('.dlg .pri'); g.wait_for_timeout(150); ok('修改追蹤保留原文',g.locator('.old').count()==1 and '廠商到場檢修' in g.text_content('.old'))
    g.click('.tl[data-id] [data-act=trVoid] >> nth=1'); g.fill('.dlg [name=r]','重複'); g.click('.dlg .danger'); g.wait_for_timeout(150); ok('作廢仍看得到原文','調整溫控器' in g.inner_text('.tl.void')); saved()
    go('ticket'); go('ticket/'+tid); g.fill(F('owner'),'陳大同'); saved(); L=g.evaluate('V.rec.log'); ok('修改欄位留下前後紀錄',L[-1]['changes'][0]['from']=='李小華' and L[-1]['changes'][0]['to']=='陳大同')
    g.click('#sec_b [data-act=openRich][data-label="異常改善措施"]'); g.keyboard.type('第一輪更換風扇'); g.click('#sec_d .seg label:has-text("無效")'); g.click('[data-act=newRound]'); g.click('.dlg .pri'); g.wait_for_timeout(400)
    ok('重新改善會封存上一輪',g.evaluate("V.rec.rounds[0].f.fix").find('第一輪更換風扇')>=0 and g.input_value(F('status'))=='改善無效／重新改善' and g.locator('.round').count()==1); shot('ticket_full',full=True)
    # 清單與篩選
    go('ticket/new'); g.fill(F('item'),'標籤貼錯'); g.fill(F('unit'),'生產課'); g.fill(F('date'),str(today-timedelta(40))); g.select_option(F('status'),'已結案'); saved(); ok('結案自動填日期',g.input_value(F('closeDate'))==str(today)); ok('編號遞增',g.input_value(F('no')).endswith('-02'))
    go('ticket'); cnt=lambda:g.locator('.row').count(); ok('開單清單',cnt()==2); shot('ticket_list')
    g.click('.chips [data-v="逾期"]'); ok('逾期篩選',cnt()==1); g.click('.chips [data-v="已結案"]'); ok('歷史案件篩選',cnt()==1 and '標籤貼錯' in g.inner_text('.row')); g.click('.chips [data-v=""]')
    for k,v in (('unit','品保課'),('owner','陳大同'),('cat','設備異常')): g.select_option(f'[data-f={k}]',v); ok(f'依{k}篩選',cnt()==1); g.click('[data-act=clearF]'); g.wait_for_timeout(150)
    g.fill('[data-f=q]',no); ok('依編號搜尋',cnt()==1); g.fill('[data-f=q]',''); g.fill('[data-f=to]',str(today-timedelta(10))); ok('依日期搜尋',cnt()==1); g.click('[data-act=clearF]'); g.wait_for_timeout(150)
    g.select_option('[data-f=dir]','asc'); ok('日期排序','標籤貼錯' in g.inner_text('.row >> nth=0'))
    for q,n in (('風扇',1),('投資',2),('反向K線 訂單塊',1),('盤面截圖',1),('範例商品 做多',1),('不存在的字',0)): g.fill('#q',q); g.keyboard.press('Enter'); g.wait_for_timeout(250); ok(f'全文搜尋「{q}」',cnt()==n,str(cnt()))
    go('home'); ok('首頁數字正確',[x for x in g.locator('.stats strong').all_inner_texts()]==['1','1','2','0','1'],str(g.locator('.stats strong').all_inner_texts())); shot('home')
    # 閱讀與 PDF
    go('live/'+rid); g.click('.seg label:has-text("閱讀")'); g.wait_for_timeout(300); shot('read',full=True); ok('閱讀畫面有盈虧比與圖片','3：1' in g.inner_text('.reader-doc') and g.locator('.reader-doc .gpic').count()==5); g.locator('.reader figure img').first.click(); ok('閱讀時點圖放大',g.locator('.lbx[open]').count()==1); g.click('.lbx [data-l="0"]')
    g.evaluate("window.print=()=>{window.__p=document.querySelector('#printRoot').innerHTML}"); go('ticket/'+tid); g.click('[data-act=more]'); g.click('.dlg [data-v=pdf]'); wf(g,'window.__p'); pd=g.pdf(prefer_css_page_size=True); ok('PDF 內容可產生',len(pd)>20000)
    if SHOT: open(SHOT+'/ticket.pdf','wb').write(pd)
    g.evaluate("dispatchEvent(new Event('afterprint'))")
    # 備份、刪除、還原
    with g.expect_download() as d: g.click('[data-act=more]'); g.click('.dlg [data-v=json]')
    ok('單筆 JSON 匯出',len(json.load(open(d.value.path()))['records'])==1)
    go('data')
    with g.expect_download() as d: g.click('[data-act=backup] >> nth=-1')
    bk=f'{T}/bk.json'; d.value.save_as(bk); J=json.load(open(bk)); ok('備份包含所有紀錄與檔案',len(J['records'])==4 and len(J['files'])>=8,str((len(J['records']),len(J['files'])))); ok('備份不含通行碼','aiToken' not in J['settings'])
    DUMP="""async()=>{const fs=await dbAll('files'),u=fidsIn([...REC.values()]),h=[];for(const f of fs.filter(f=>u.has(f.id)).sort((a,b)=>a.id<b.id?-1:1)){const x=await crypto.subtle.digest('SHA-256',await f.blob.arrayBuffer());h.push(f.id+f.name+[...new Uint8Array(x)].join())}const canon=o=>Array.isArray(o)?o.map(canon):o&&typeof o=='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,canon(o[k])])):o;return JSON.stringify([[...REC.values()].sort((a,b)=>a.id<b.id?-1:1).map(canon),h])}"""
    orig=g.evaluate(DUMP); shot('data')
    go('ticket'); g.click(f'.row [data-act=rowDel][data-id={tid}]'); g.click('.dlg .danger'); g.wait_for_timeout(300); ok('刪除後從清單消失',cnt()==1); go('trash'); g.click('[data-act=untrash]'); g.wait_for_timeout(300); go('ticket'); ok('可從回收桶還原',cnt()==2)
    go('ticket'); g.click(f'.row [data-act=rowDel][data-id={tid}]'); g.click('.dlg .danger'); g.wait_for_timeout(300); go('trash'); g.click('[data-act=kill]'); g.click('.dlg .danger'); g.wait_for_timeout(300); ok('永久刪除',g.evaluate('REC.size')==3)
    c2=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2,accept_downloads=True); m=c2.new_page(); m.on('console',lambda x:x.type=='error' and errs.append('M '+x.text)); go('data',m)
    pick('[data-act=restore]',bk,m); m.click('.dlg .pri'); wf(m,'REC.size==4'); now=m.evaluate(DUMP); ok('在全新裝置還原，文字、歷史、圖片逐位元相同',now==orig)
    if now!=orig: open('/tmp/a','w').write(orig); open('/tmp/b','w').write(now)
    go('data'); pick('[data-act=restore]',bk); g.click('.dlg .pri'); wf(g,'REC.size==4'); ok('合併還原補回已刪除的紀錄',True)
    go('data'); g.wait_for_timeout(200); pick('[data-act=restore]',bk); g.click('.dlg input[value=replace]')
    with g.expect_download() as d: g.click('.dlg .pri')
    g.click('.dlg .danger'); g.wait_for_timeout(600); ok('完全取代還原與備份一致',g.evaluate(DUMP)==orig)
    x=json.load(open(bk)); x['records'][0]['f']['points']='<p>ok</p><img src=x onerror="window.hacked=1"><script>window.hacked=1</script><a href="javascript:window.hacked=1">x</a>'; x['records'][0]['f']['title']='<img src=x onerror=window.hacked=1>'; x['records'][0]['updatedAt']+=10**9; evil=f'{T}/evil.json'; json.dump(x,open(evil,'w'))
    go('data',m); pick('[data-act=restore]',evil,m); m.click('.dlg .pri'); m.wait_for_timeout(500); go(x['records'][0]['type']+'/'+x['records'][0]['id'],m); m.wait_for_timeout(300); go('home',m); ok('惡意備份檔不會執行程式',m.evaluate('window.hacked')is None and m.evaluate("![...REC.values()].some(r=>/onerror|javascript:/.test(r.f.points||''))"))
    open(f'{T}/cut.json','w').write(open(bk).read()[:5000]); go('data',m); pick('[data-act=restore]',f'{T}/cut.json',m); ok('損壞的備份會被擋下且不動資料','無法還原' in m.inner_text('.dlg') and m.evaluate('REC.size')==4); m.click('.dlg .pri')
    # 兩個分頁
    a2=ctx.new_page(); go('live/'+rid); go('live/'+rid,a2); g.evaluate("chan.onmessage=null"); a2.fill(F('intro'),'分頁二'); saved(a2); g.fill(F('intro'),'分頁一'); g.wait_for_selector('#conflict .alert'); ok('兩個分頁同時改會提醒，不會互蓋',a2.evaluate(f"dbGet('records','{rid}').then(r=>r.f.intro)")=='分頁二'); g.click('[data-act=cfCopy]'); g.wait_for_timeout(500); ok('可另存成一筆',g.evaluate("V.rec.f.intro")=='分頁一'); a2.close()
    # AI 後端（模擬）
    if len(sys.argv)<2:
        go('settings'); g.fill('[data-cfg=aiUrl]',URL+'ai'); g.keyboard.press('Tab'); g.wait_for_timeout(200); go('live/'+rid); g.click('[data-act=ai]'); g.click('#aiSend'); wf(g,"document.querySelector('#aiOut').value"); ok('AI 後端串接流程','不可以補充或捏造' in H.got['prompt']); g.click('.dlg-f .pri'); g.wait_for_timeout(300); ok('AI 回傳內容經過過濾',g.locator('.rich script').count()==0); saved()
    # 手機
    for h in ('home','live','class','ticket','data','settings','help','live/'+rid,'ticket/'+tid,'class/new'):
        go(h,m); w=m.evaluate('document.documentElement.scrollWidth'); ok(f'手機 390 寬不會左右捲動：{h.split("/")[0]}',w<=390,str(w)); 
        if h in('home','ticket','live/'+rid,'ticket/'+tid): shot('m_'+h.split('/')[0]+('_r' if '/' in h else ''),m)
    go('live/'+rid,m); m.locator('.trade .tr-out').scroll_into_view_if_needed(); shot('m_trade',m)
    m.tap('#bottom button'); m.wait_for_timeout(300); shot('m_menu',m); m.tap('#side a[href="#/ticket"]'); m.wait_for_timeout(300); m.tap('.ph .btn'); m.fill(F('item'),'手機新增'); saved(m); ok('手機可新增開單',m.evaluate('REC.size')==5)
    m.locator('.rich.main').tap(); m.keyboard.type('手機輸入'); m.locator('[data-ed=bold]').scroll_into_view_if_needed(); m.tap('[data-ed=ul]'); saved(m); ok('手機可編輯格式','<ul>' in m.evaluate('V.rec.f.desc'))
    b.close()
real=[e for e in errs if 'youtube' not in e and 'ERR_' not in e and 'bad.jpg' not in e]; ok('瀏覽器沒有錯誤訊息',not real,str(real[:5])); print(f'\n通過 {N[0]} 項，失敗 {N[1]} 項'); sys.exit(N[1]>0)
