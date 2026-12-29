// Kota berkunci, tetamu, papan kekunci, tap berganda, seret, gagal muat: node tools/uji/peta-fungsi.cjs <port>
// Binaan: VITE_USE_EMULATORS=1 npx vite build --outDir <folder>, hidang folder itu pada <port>, NODE_PATH=$(npm root -g).
// Uji fungsi peta: berkunci, tap berganda, seret, dua jari, papan kekunci, gagal muat, kembali
const {chromium}=require('playwright');const [,,port]=process.argv;const U=`http://localhost:${port}/`
const ok=(n,v,x='')=>console.log(v?'LULUS':'GAGAL',n,x)
;(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const buka=async(q='',o={})=>{const c=await b.newContext({viewport:{width:1280,height:720},...o});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGE',e.message.slice(0,200)));await p.goto(U+q+'#peta');await p.waitForSelector('.peta__bandar[data-aktif="true"]');await p.waitForTimeout(500);return p}
const st=p=>p.evaluate(()=>({peta:!!document.querySelector('.peta'),dunia:!!document.querySelector('.world'),place:__rawiPlace.getState().place,visit:__rawiPlace.getState().visit,aktif:document.querySelector('.peta__bandar[data-aktif="true"]')?.dataset.bandar,pergi:document.querySelector('.peta')?.dataset.pergi,sebab:document.querySelector('.peta__sebab')?.innerText}))
await Promise.all([
(async()=>{const p=await buka()
 for(const k of ['kufah','makkah','basrah','damsyik','fustat','baghdad']){await p.click(`[data-bandar="${k}"] .peta__label`,{force:true});await p.waitForTimeout(150);const s=await st(p);ok('berkunci '+k,s.peta&&!s.dunia&&s.pergi==='false'&&s.aktif===k&&!!s.sebab,JSON.stringify(s.sebab))}
 await p.screenshot({path:'kunci-pilih.png'})
 // papan kekunci: anak panah + Enter pada kota berkunci
 await p.keyboard.press('ArrowRight');await p.waitForTimeout(80);let s=await st(p);ok('anak panah pusing ke Madinah',s.aktif==='madinah')
 await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter');await p.waitForTimeout(200);s=await st(p);ok('Enter pada kota berkunci tidak masuk',s.peta&&s.aktif==='baghdad'&&s.pergi==='false')
 await p.evaluate(()=>{const m=__rawiMisi.getState();__rawiMisi.setState({state:{...m.state,done:['MD-1','MD-2','MD-3']}})});await p.waitForTimeout(200)
 const k=await p.evaluate(()=>[...document.querySelectorAll('.peta__bandar')].map(e=>e.dataset.bandar+':'+e.dataset.kunci).join(' '));ok('3 misi Madinah siap: hanya Kufah terbuka',/kufah:false/.test(k)&&/makkah:true/.test(k),k)
 await p.click('[data-bandar="kufah"]');await p.waitForTimeout(200);s=await st(p);ok('tetamu: Kufah terbuka tetapi perlu akaun',s.peta&&/Tetamu/.test(s.sebab||''),s.sebab)
 await p.screenshot({path:'kunci-tetamu.png'});await p.keyboard.press('Escape');await p.waitForTimeout(300);ok('Esc kembali ke menu',await p.evaluate(()=>!!document.querySelector('.menu')))
 await p.close()})(),
(async()=>{const p=await buka('?buka=semua')
 const m=await p.locator('[data-bandar="makkah"]').boundingBox();const x=m.x+m.width/2,y=m.y+m.height/2
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+30,y+12,{steps:4});await p.mouse.up();await p.waitForTimeout(250);let s=await st(p);ok('seret bukan tap',s.peta&&s.pergi==='false')
 ok('hover hanya menonjolkan',s.aktif==='makkah')
 // gagal muat: data kota tidak dapat diambil
 await p.route('**/assets/basrah-*',r=>r.abort());await p.click('[data-titik="basrah"]');await p.waitForTimeout(1500);s=await st(p)
 ok('gagal muat: kekal di peta dengan mesej',s.peta&&!s.dunia&&s.pergi==='false'&&/tidak dapat dimuatkan/.test(s.sebab||''),s.sebab);await p.screenshot({path:'gagal.png'})
 await p.unroute('**/assets/basrah-*');await p.click('.peta__masuk');await p.waitForTimeout(2200);s=await st(p);ok('cuba semula berjaya',s.dunia&&s.place==='basrah',JSON.stringify(s));await p.close()})(),
(async()=>{const p=await buka('?buka=semua')
 const n=await p.locator('[data-bandar="kufah"] .peta__label').boundingBox();const v0=(await st(p)).visit
 for(let i=0;i<4;i++)await p.mouse.click(n.x+n.width/2,n.y+n.height/2,{delay:10});await p.waitForTimeout(60);let s=await st(p);ok('satu tekan terus pergi',s.pergi==='true')
 await p.waitForTimeout(350);await p.screenshot({path:'menuju.png'});await p.waitForTimeout(2200);s=await st(p);ok('tap berganda: satu perjalanan sahaja',s.dunia&&s.place==='kufah'&&s.visit===v0+1,JSON.stringify(s));await p.close()})(),
])
await b.close()})()
